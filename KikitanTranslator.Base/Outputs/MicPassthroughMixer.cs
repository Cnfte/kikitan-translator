using KikitanTranslator.Utility;
using NAudio.CoreAudioApi;
using NAudio.Wave;
using NAudio.Wave.SampleProviders;
using Serilog;

namespace KikitanTranslator.Base.Outputs;

/// <summary>
/// Built-in low-latency microphone passthrough mixer (replaces VoiceMeeter).
/// Captures the user's physical microphone and streams it to the selected virtual audio cable
/// (e.g. CABLE Input) via WASAPI Shared Mode so VRChat receives both normal voice and TTS output
/// on a single virtual microphone device, with automatic mute/ducking during TTS playback and
/// feedback-loop protection.
/// </summary>
public sealed class MicPassthroughMixer : IDisposable
{
    private readonly object _lock = new();
    private WasapiCapture? _capture;
    private WasapiOut? _output;
    private BufferedWaveProvider? _buffer;
    private VolumeSampleProvider? _volumeProvider;
    private MMDevice? _captureDevice;
    private MMDevice? _renderDevice;

    private string _activeMicName = "";
    private string _activeOutputName = "";
    private volatile bool _ttsPlaying;
    private volatile bool _disposed;

    public event Action<string>? OnWarning;

    public bool IsRunning
    {
        get { lock (_lock) return _capture != null && _output != null; }
    }

    public void SetTtsPlaying(bool playing)
    {
        _ttsPlaying = playing;
        UpdateVolume();
    }

    public void UpdateVolume()
    {
        lock (_lock)
        {
            if (_volumeProvider == null) return;
            var cfg = AppConfig.ConfigObject;
            int mode = cfg?.TtsPassthroughMode ?? 0;
            float baseGain = Math.Clamp((cfg?.TtsPassthroughVolume ?? 100) / 100f, 0f, 1.5f);

            // mode 1 = duck/mute physical mic during TTS to avoid bilingual overlap
            // mode 2 = always mix physical mic with TTS
            _volumeProvider.Volume = (mode == 1 && _ttsPlaying) ? 0f : baseGain;
        }
    }

    /// <summary>
    /// Synchronizes passthrough state with current AppConfig (starts, restarts on device change,
    /// or stops when disabled).
    /// </summary>
    public void SyncWithConfig()
    {
        if (_disposed || !OperatingSystem.IsWindows()) return;

        var cfg = AppConfig.ConfigObject;
        int mode = cfg?.TtsPassthroughMode ?? 0;
        string targetOutput = cfg?.TtsOutputDevice ?? "";
        string targetMic = cfg?.Microphone ?? "";

        if (mode <= 0 || string.IsNullOrWhiteSpace(targetOutput))
        {
            Stop();
            return;
        }

        if (IsPotentialFeedbackLoop(targetMic, targetOutput))
        {
            Stop();
            Log.Warning($"[MIX] Blocked potential feedback loop: mic='{targetMic}' -> output='{targetOutput}'");
            OnWarning?.Invoke("已阻止麦克风透传回环：请勿将物理麦克风与 TTS 输出设备设为同一个虚拟声卡（如 CABLE Output -> CABLE Input）。");
            return;
        }

        lock (_lock)
        {
            if (_capture != null && _output != null &&
                string.Equals(_activeMicName, targetMic, StringComparison.OrdinalIgnoreCase) &&
                string.Equals(_activeOutputName, targetOutput, StringComparison.OrdinalIgnoreCase))
            {
                UpdateVolume();
                return;
            }
        }

        Stop();
        StartInternal(targetMic, targetOutput);
    }

    public static bool IsPotentialFeedbackLoop(string micName, string outputName)
    {
        if (string.IsNullOrWhiteSpace(micName) || string.IsNullOrWhiteSpace(outputName)) return false;

        string m = micName.ToLowerInvariant();
        string o = outputName.ToLowerInvariant();

        if (m.Contains("cable output") && o.Contains("cable in")) return true;
        if (m.Contains("vb-audio") && o.Contains("vb-audio")) return true;
        if (m.Contains("voicemeeter") && o.Contains("voicemeeter")) return true;
        return false;
    }

    private void StartInternal(string micName, string outputName)
    {
        lock (_lock)
        {
            try
            {
                using var enumerator = new MMDeviceEnumerator();
                _captureDevice = FindDevice(enumerator, DataFlow.Capture, micName);
                _renderDevice = FindDevice(enumerator, DataFlow.Render, outputName);

                if (_captureDevice == null || _renderDevice == null)
                {
                    Log.Warning($"[MIX] Passthrough skipped: captureFound={_captureDevice != null}, renderFound={_renderDevice != null}");
                    CleanupLocked();
                    return;
                }

                if (IsPotentialFeedbackLoop(_captureDevice.FriendlyName, _renderDevice.FriendlyName))
                {
                    Log.Warning($"[MIX] Resolved devices form feedback loop: '{_captureDevice.FriendlyName}' -> '{_renderDevice.FriendlyName}'");
                    CleanupLocked();
                    OnWarning?.Invoke("已阻止麦克风透传回环：当前物理麦克风与输出设备指向同一虚拟声卡。");
                    return;
                }

                _capture = new WasapiCapture(_captureDevice, useEventSync: true, audioBufferMillisecondsLength: 25);
                var capFmt = _capture.WaveFormat;

                _buffer = new BufferedWaveProvider(capFmt)
                {
                    DiscardOnBufferOverflow = true,
                    BufferDuration = TimeSpan.FromMilliseconds(150),
                    ReadFully = true
                };

                _capture.DataAvailable += (_, e) =>
                {
                    if (e.BytesRecorded > 0)
                    {
                        _buffer?.AddSamples(e.Buffer, 0, e.BytesRecorded);
                    }
                };

                // Build sample pipeline normalizing sample rate & channel count to target render mix format
                ISampleProvider pipeline = _buffer.ToSampleProvider();
                var targetFmt = _renderDevice.AudioClient.MixFormat;

                if (pipeline.WaveFormat.SampleRate != targetFmt.SampleRate)
                {
                    pipeline = new WdlResamplingSampleProvider(pipeline, targetFmt.SampleRate);
                }

                if (pipeline.WaveFormat.Channels == 1 && targetFmt.Channels >= 2)
                {
                    pipeline = new MonoToStereoSampleProvider(pipeline);
                }
                else if (pipeline.WaveFormat.Channels == 2 && targetFmt.Channels == 1)
                {
                    pipeline = new StereoToMonoSampleProvider(pipeline);
                }

                _volumeProvider = new VolumeSampleProvider(pipeline);
                UpdateVolume();

                _output = new WasapiOut(_renderDevice, AudioClientShareMode.Shared, useEventSync: true, latency: 35);
                _output.Init(_volumeProvider);
                _output.Play();
                _capture.StartRecording();

                _activeMicName = micName;
                _activeOutputName = outputName;
                Log.Information($"[MIX] Mic passthrough started: '{_captureDevice.FriendlyName}' ({capFmt.SampleRate}Hz/{capFmt.Channels}ch) -> '{_renderDevice.FriendlyName}' ({targetFmt.SampleRate}Hz/{targetFmt.Channels}ch)");
            }
            catch (Exception ex)
            {
                Log.Warning($"[MIX] Failed to start mic passthrough: {ex.Message}");
                CleanupLocked();
                OnWarning?.Invoke($"物理麦克风透传启动失败：{ex.Message}");
            }
        }
    }

    private static MMDevice? FindDevice(MMDeviceEnumerator enumerator, DataFlow flow, string friendlyName)
    {
        if (!string.IsNullOrWhiteSpace(friendlyName))
        {
            foreach (var dev in enumerator.EnumerateAudioEndPoints(flow, DeviceState.Active))
            {
                if (string.Equals(dev.FriendlyName, friendlyName, StringComparison.OrdinalIgnoreCase) ||
                    dev.FriendlyName.Contains(friendlyName, StringComparison.OrdinalIgnoreCase))
                {
                    return dev;
                }
                dev.Dispose();
            }
        }

        if (flow == DataFlow.Capture)
        {
            try { return enumerator.GetDefaultAudioEndpoint(DataFlow.Capture, Role.Communications); }
            catch { return null; }
        }

        return null;
    }

    public void Stop()
    {
        lock (_lock)
        {
            if (_capture != null || _output != null)
            {
                Log.Information("[MIX] Stopping mic passthrough");
            }
            CleanupLocked();
        }
    }

    private void CleanupLocked()
    {
        try { _capture?.StopRecording(); } catch { }
        try { _capture?.Dispose(); } catch { }
        _capture = null;

        try { _output?.Stop(); } catch { }
        try { _output?.Dispose(); } catch { }
        _output = null;

        _buffer = null;
        _volumeProvider = null;

        try { _captureDevice?.Dispose(); } catch { }
        _captureDevice = null;

        try { _renderDevice?.Dispose(); } catch { }
        _renderDevice = null;

        _activeMicName = "";
        _activeOutputName = "";
    }

    public void Dispose()
    {
        _disposed = true;
        Stop();
    }
}
