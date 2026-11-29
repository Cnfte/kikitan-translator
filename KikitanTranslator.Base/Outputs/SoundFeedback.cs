using KikitanTranslator.Utility;
using NAudio.CoreAudioApi;
using NAudio.Wave;
using Serilog;

namespace KikitanTranslator.Base.Outputs;

/// <summary>
/// Plays lightweight, gentle in-memory sine chimes exclusively to the user's local headphones
/// (never to virtual microphone cables) so VR headset users get instant auditory confirmation
/// when toggling translation or switching room presets without looking at the desktop.
/// </summary>
public static class SoundFeedback
{
    private const int SampleRate = 44100;

    public static void PlayOn()
    {
        if (!(AppConfig.ConfigObject?.VrFeedbackChimeEnabled ?? true)) return;
        _ = Task.Run(() => PlayToneSequence([(660f, 75), (880f, 115)], 0.16f));
    }

    public static void PlayOff()
    {
        if (!(AppConfig.ConfigObject?.VrFeedbackChimeEnabled ?? true)) return;
        _ = Task.Run(() => PlayToneSequence([(660f, 75), (440f, 120)], 0.16f));
    }

    public static void PlaySwitch()
    {
        if (!(AppConfig.ConfigObject?.VrFeedbackChimeEnabled ?? true)) return;
        _ = Task.Run(() => PlayToneSequence([(784f, 95)], 0.15f));
    }

    public static byte[] GenerateTonePcm((float FreqHz, int DurationMs)[] notes, float amplitude)
    {
        const int gapMs = 22;
        var samples = new List<short>();

        for (int n = 0; n < notes.Length; n++)
        {
            var (freq, durMs) = notes[n];
            int count = SampleRate * durMs / 1000;
            int fade = Math.Min(count / 4, SampleRate * 12 / 1000);

            for (int i = 0; i < count; i++)
            {
                double env = 1.0;
                if (i < fade) env = 0.5 * (1.0 - Math.Cos(Math.PI * i / fade));
                else if (i > count - fade) env = 0.5 * (1.0 - Math.Cos(Math.PI * (count - i) / fade));

                double val = Math.Sin(2.0 * Math.PI * freq * i / SampleRate) * amplitude * env;
                samples.Add((short)Math.Clamp(val * short.MaxValue, short.MinValue, short.MaxValue));
            }

            if (n < notes.Length - 1)
            {
                int gapSamples = SampleRate * gapMs / 1000;
                for (int g = 0; g < gapSamples; g++) samples.Add(0);
            }
        }

        var bytes = new byte[samples.Count * 2];
        Buffer.BlockCopy(samples.ToArray(), 0, bytes, 0, bytes.Length);
        return bytes;
    }

    private static void PlayToneSequence((float FreqHz, int DurationMs)[] notes, float amplitude)
    {
        if (!OperatingSystem.IsWindows()) return;

        try
        {
            using var enumerator = new MMDeviceEnumerator();
            using var target = ResolveHeadphoneDevice(enumerator);
            if (target == null) return;

            byte[] pcm = GenerateTonePcm(notes, amplitude);
            using var ms = new MemoryStream(pcm);
            using var raw = new RawSourceWaveStream(ms, new WaveFormat(SampleRate, 16, 1));
            using var output = new WasapiOut(target, AudioClientShareMode.Shared, true, 50);

            using var done = new ManualResetEventSlim(false);
            output.PlaybackStopped += (_, _) => done.Set();
            output.Init(raw);
            output.Play();
            done.Wait(1500);
        }
        catch (Exception ex)
        {
            Log.Debug($"[CHIME] Feedback chime skipped: {ex.Message}");
        }
    }

    private static MMDevice? ResolveHeadphoneDevice(MMDeviceEnumerator enumerator)
    {
        var cfg = AppConfig.ConfigObject;
        string monitorName = cfg?.TtsMonitorDevice ?? "";
        string ttsOutputName = cfg?.TtsOutputDevice ?? "";

        // 1. Prefer explicitly configured local monitor device if not a virtual cable
        if (!string.IsNullOrWhiteSpace(monitorName) && !IsVirtualCable(monitorName))
        {
            foreach (var dev in enumerator.EnumerateAudioEndPoints(DataFlow.Render, DeviceState.Active))
            {
                if (string.Equals(dev.FriendlyName, monitorName, StringComparison.OrdinalIgnoreCase))
                    return dev;
                dev.Dispose();
            }
        }

        // 2. Fall back to Windows default multimedia device, unless it is the virtual mic cable
        try
        {
            var def = enumerator.GetDefaultAudioEndpoint(DataFlow.Render, Role.Multimedia);
            if (!IsVirtualCable(def.FriendlyName) &&
                !string.Equals(def.FriendlyName, ttsOutputName, StringComparison.OrdinalIgnoreCase))
            {
                return def;
            }
            def.Dispose();
        }
        catch { }

        return null;
    }

    private static bool IsVirtualCable(string? name)
    {
        if (string.IsNullOrWhiteSpace(name)) return false;
        return name.Contains("cable in", StringComparison.OrdinalIgnoreCase) ||
               name.Contains("vb-audio", StringComparison.OrdinalIgnoreCase);
    }
}
