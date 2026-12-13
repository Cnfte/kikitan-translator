using KikitanTranslator.Utility;
using Serilog;
using SoundFlow.Abstracts.Devices;
using SoundFlow.Backends.MiniAudio;
using SoundFlow.Backends.MiniAudio.Enums;
using SoundFlow.Enums;
using SoundFlow.Extensions.WebRtc.Apm;
using SoundFlow.Extensions.WebRtc.Apm.Modifiers;
using SoundFlow.Structs;

namespace KikitanTranslator.Capture;

public class Microphone : ICapture
{
    public event OnData? OnDataReceived;
    public event Action<int>? OnAudioLevelChanged;
    private long _lastLevelReportTick;
    private long _gateOpenUntilMs;
    private volatile bool _paused;
    private volatile bool _pttEnabled;
    private volatile bool _pttActive;
    private long _pttHoldUntilMs;
    private int _pttSilenceFlushFrames;
    
    private MiniAudioEngine _engine;
    private WebRtcApmModifier? _apmModifier;
    private AudioCaptureDevice? _captureDevice;
    private IErrorHandler _errorHandler;
    private SileroVad _vad;
    
    public uint GetSampleRate() => 16000;

    public Microphone(string sileroModelPath, IErrorHandler errorHandler)
    {
        _engine = new MiniAudioEngine(backendPriority:[MiniAudioBackend.Wasapi, MiniAudioBackend.Oss]);
        _vad = new(sileroModelPath) { Threshold = 0.62f };
        _errorHandler = errorHandler;
    }

    public DeviceInfo[] GetCaptureDevices()
    {
        _engine.UpdateAudioDevicesInfo();

        return _engine.CaptureDevices;
    }

    public bool Start()
    {
        _engine.UpdateAudioDevicesInfo();
        if (_captureDevice != null) Stop();

        DeviceInfo? device;
        
        var audioFormat = new AudioFormat
        {
            SampleRate = 16000,
            Channels = 1,
            Format = SampleFormat.S16,
            Layout = ChannelLayout.Mono 
        };

        if (AppConfig.ConfigObject.Microphone.Length == 0)
        {
            device = _engine.CaptureDevices.First(d => d.IsDefault);
            AppConfig.ConfigObject.Microphone = device.Value.Name;
                
            Log.Warning($"[MIC]  No microphone was selected, using the default device ({device.Value.Name}) for capture");
        }
        else if (_engine.CaptureDevices.Any(d => d.Name == AppConfig.ConfigObject.Microphone))
        {
            device = _engine.CaptureDevices.First(d => d.Name == AppConfig.ConfigObject.Microphone);
        }
        else
        {
            device = _engine.CaptureDevices.FirstOrDefault(d => d.IsDefault);
            if (device == null) device = _engine.CaptureDevices[0];
                    
            Log.Warning($"[MIC]  The selected mic ({AppConfig.ConfigObject.Microphone}) is not available. Switching to the system default ({device.Value.Name})");
            
            AppConfig.ConfigObject.Microphone = device.Value.Name;
        }
        
        Log.Information($"[MIC]  Starting capture using {device.Value.Name}");
        
        try
        {
            _captureDevice = _engine.InitializeCaptureDevice(device, audioFormat);
            _captureDevice.OnAudioProcessed += AudioProcessCallback;
            _captureDevice.Start();
            _apmModifier = new WebRtcApmModifier(
                device: _captureDevice,
                aecEnabled: true,
                nsEnabled: true,
                nsLevel: NoiseSuppressionLevel.High,
                agc1Enabled: false,
                hpfEnabled: true
            );
        } catch (Exception e)
        {
            _errorHandler.OnError($"[MIC]  Error initializing capture: {e}");
            AppConfig.ConfigObject.Microphone = "";
            
            if (!device.Value.IsDefault)
            {
                Log.Error($"[MIC]  Error initializing capture: {e}. Restarting with default mic");
                
                Start();
            }
            else
            {
                Log.Error($"[MIC]  Unable to start capture: {e.Message}");
                
                Stop();

                return false;
            }
        }
        
        Log.Information("[MIC]  Capture has started");
        
        return true;
    }

    public void Stop()
    {
        if (_captureDevice == null) return;
        
        _captureDevice.Stop();
        _apmModifier?.Dispose();
        _apmModifier = null;
        _captureDevice = null;
        
        Log.Information("[MIC]  Capture has stopped");
    }

    public void SetPushToTalkMode(bool enabled)
    {
        _pttEnabled = enabled;
        if (!enabled)
        {
            _pttActive = false;
            _pttHoldUntilMs = 0;
            _pttSilenceFlushFrames = 0;
        }
    }

    public void SetPushToTalkActive(bool active, int releaseDelayMs = 350)
    {
        if (active)
        {
            _pttActive = true;
            _pttHoldUntilMs = 0;
            _pttSilenceFlushFrames = 0;
        }
        else if (_pttActive)
        {
            _pttActive = false;
            int tail = Math.Clamp(releaseDelayMs, 0, 1500);
            _pttHoldUntilMs = Environment.TickCount64 + tail;
            // ~12 frames (~720ms at 960 samples / 16kHz) of trailing silence to cleanly flush VAD/STT
            _pttSilenceFlushFrames = 12;
        }
    }

    public void Pause()
    {
        Log.Verbose("[MIC]  Capture paused");
        
        _paused = true;
    }

    public void Resume()
    {
        Log.Verbose("[MIC]  Capture resumed");
        
        _paused = false;
    }

    private void AudioProcessCallback(Span<float> samples, Capability capability)
    {
        if (_paused) return;

        if (_pttEnabled)
        {
            long now = Environment.TickCount64;
            bool inActiveOrTail = _pttActive || (now < _pttHoldUntilMs);
            if (!inActiveOrTail)
            {
                if (_pttSilenceFlushFrames > 0)
                {
                    _pttSilenceFlushFrames--;
                    OnDataReceived?.Invoke(new float[samples.Length], false);
                }
                return;
            }
        }

        _apmModifier?.Process(samples, samples.Length);

        // Compute RMS energy & perceptual normalized level (0..100) matching UI VU meter 1:1
        double sumSq = 0;
        for (int i = 0; i < samples.Length; i++)
        {
            float s = samples[i];
            sumSq += s * s;
        }
        float rms = samples.Length > 0 ? (float)Math.Sqrt(sumSq / samples.Length) : 0f;
        int level = (int)Math.Clamp(Math.Round(Math.Pow(Math.Min(1.0, rms * 4.5), 0.65) * 100.0), 0, 100);

        // Emit live VU meter level throttled to ~12 Hz
        long nowTick = Environment.TickCount64;
        if (nowTick - _lastLevelReportTick >= 80)
        {
            _lastLevelReportTick = nowTick;
            OnAudioLevelChanged?.Invoke(level);
        }

        // Noise gate with 260ms hangover: matches UI VU threshold tick 1:1 and preserves natural word endings
        int gateSetting = AppConfig.ConfigObject.MicNoiseGate;
        if (gateSetting > 0)
        {
            if (level >= gateSetting)
            {
                _gateOpenUntilMs = nowTick + 260;
            }
            else if (nowTick > _gateOpenUntilMs)
            {
                OnDataReceived?.Invoke(new float[samples.Length], false);
                return;
            }
        }

        bool part1 = _vad.SpeechDetection(samples.Slice(0, 480));
        bool part2 = _vad.SpeechDetection(samples.Slice(480, 480));

        OnDataReceived?.Invoke(samples.ToArray(), part1 || part2);
    }
}