using System.IO;
using System.Net.Sockets;
using System.Text;
using KikitanTranslator.Utility;
using Serilog;

namespace KikitanTranslator.Base.Outputs;

public class Chatbox : IOutput
{
    private static void SendOscPacket(byte[] packet, string address, int port)
    {
        if (port <= 0 || port > 65535) return;
        try
        {
            using var client = new UdpClient();
            client.Send(packet, packet.Length, address, port);
        }
        catch (Exception ex)
        {
            Log.Warning($"[OSC] Failed to send UDP packet to {address}:{port}: {ex.Message}");
        }
    }

    private static byte[] BuildChatboxInputPacket(string message, bool direct = true, bool complete = true)
    {
        using var ms = new MemoryStream();

        // 1. Address: "/chatbox/input"
        byte[] addrBytes = Encoding.ASCII.GetBytes("/chatbox/input");
        ms.Write(addrBytes, 0, addrBytes.Length);
        ms.WriteByte(0);
        while (ms.Position % 4 != 0) ms.WriteByte(0);

        // 2. Type tags: ",sTT" (string, direct=T, complete=T)
        string tags = ",s" + (direct ? "T" : "F") + (complete ? "T" : "F");
        byte[] tagBytes = Encoding.ASCII.GetBytes(tags);
        ms.Write(tagBytes, 0, tagBytes.Length);
        ms.WriteByte(0);
        while (ms.Position % 4 != 0) ms.WriteByte(0);

        // 3. Message data: UTF-8 string null-terminated and 4-byte aligned
        byte[] msgBytes = Encoding.UTF8.GetBytes(message);
        ms.Write(msgBytes, 0, msgBytes.Length);
        ms.WriteByte(0);
        while (ms.Position % 4 != 0) ms.WriteByte(0);

        return ms.ToArray();
    }

    private static byte[] BuildTypingPacket(bool isTyping)
    {
        using var ms = new MemoryStream();

        // 1. Address: "/chatbox/typing"
        byte[] addrBytes = Encoding.ASCII.GetBytes("/chatbox/typing");
        ms.Write(addrBytes, 0, addrBytes.Length);
        ms.WriteByte(0);
        while (ms.Position % 4 != 0) ms.WriteByte(0);

        // 2. Type tag: ",T" or ",F"
        string tags = isTyping ? ",T" : ",F";
        byte[] tagBytes = Encoding.ASCII.GetBytes(tags);
        ms.Write(tagBytes, 0, tagBytes.Length);
        ms.WriteByte(0);
        while (ms.Position % 4 != 0) ms.WriteByte(0);

        return ms.ToArray();
    }

    private readonly object _chunkLock = new();
    private CancellationTokenSource? _chunkCts;

    public void CancelPending()
    {
        lock (_chunkLock)
        {
            try { _chunkCts?.Cancel(); } catch { }
            _chunkCts?.Dispose();
            _chunkCts = null;
        }
    }

    private static void DispatchPacket(byte[] packet, string targetHost, int primaryPort, int secondaryPort, bool dualDispatch)
    {
        SendOscPacket(packet, targetHost, primaryPort);
        if (dualDispatch && secondaryPort > 0)
        {
            SendOscPacket(packet, targetHost, secondaryPort);
        }
    }

    public void Send(string recognized, string translated, bool final)
    {
        try
        {
            var targetHost = AppConfig.ConfigObject.OscAddress;
            var primaryPort = AppConfig.ConfigObject.OscPort;
            var secondaryPort = AppConfig.ConfigObject.OscSecondaryPort;
            var dualDispatch = AppConfig.ConfigObject.OscEnableDualDispatch || (secondaryPort > 0 && secondaryPort != primaryPort);

            if (!final)
            {
                DispatchPacket(BuildTypingPacket(true), targetHost, primaryPort, secondaryPort, dualDispatch);
                if (!AppConfig.ConfigObject.SendWithoutWaitingForFinish) return;

                string interimMsg = FormatChatboxMessage(recognized, translated);
                if (string.IsNullOrWhiteSpace(interimMsg)) return;
                DispatchPacket(BuildChatboxInputPacket(interimMsg, true, true), targetHost, primaryPort, secondaryPort, dualDispatch);
                return;
            }

            // Cancel any unfinished multi-chunk sequence from an earlier utterance
            CancelPending();

            var chunks = BuildChatboxChunks(recognized, translated, AppConfig.ConfigObject.ChatboxAutoSplit);
            if (chunks.Count == 0)
            {
                DispatchPacket(BuildTypingPacket(false), targetHost, primaryPort, secondaryPort, dualDispatch);
                return;
            }

            if (chunks.Count == 1)
            {
                DispatchPacket(BuildTypingPacket(false), targetHost, primaryPort, secondaryPort, dualDispatch);
                DispatchPacket(BuildChatboxInputPacket(chunks[0], true, true), targetHost, primaryPort, secondaryPort, dualDispatch);
                Log.Debug($"[OSC] Chatbox send completed: host={targetHost}, port={primaryPort}, final=true, len={chunks[0].Length}");
                return;
            }

            // Multi-chunk sequential dispatch respecting VRChat OSC rate limits (~1.5s)
            CancellationToken token;
            lock (_chunkLock)
            {
                _chunkCts = new CancellationTokenSource();
                token = _chunkCts.Token;
            }

            int waitPerCharMs = Math.Max(15, AppConfig.ConfigObject.ChatboxWaitPerCharMs);
            _ = Task.Run(async () =>
            {
                try
                {
                    for (int i = 0; i < chunks.Count; i++)
                    {
                        if (token.IsCancellationRequested) break;

                        bool isLast = i == chunks.Count - 1;
                        DispatchPacket(BuildTypingPacket(!isLast), targetHost, primaryPort, secondaryPort, dualDispatch);
                        DispatchPacket(BuildChatboxInputPacket(chunks[i], true, true), targetHost, primaryPort, secondaryPort, dualDispatch);
                        Log.Debug($"[OSC] Chatbox chunk {i + 1}/{chunks.Count} sent: len={chunks[i].Length}");

                        if (!isLast)
                        {
                            int delayMs = Math.Clamp(chunks[i].Length * waitPerCharMs, 1800, 6500);
                            await Task.Delay(delayMs, token).ConfigureAwait(false);
                        }
                    }
                }
                catch (OperationCanceledException)
                {
                    Log.Debug("[OSC] Previous multi-chunk chatbox sequence cancelled by newer message or stop");
                }
                catch (Exception ex)
                {
                    Log.Error($"[OSC] Multi-chunk chatbox dispatch error: {ex.Message}");
                }
                finally
                {
                    if (!token.IsCancellationRequested)
                    {
                        DispatchPacket(BuildTypingPacket(false), targetHost, primaryPort, secondaryPort, dualDispatch);
                    }
                }
            }, token);
        }
        catch (Exception e)
        {
            Log.Error($"[OSC] Error sending OSC message! Reason: {e}");
        }
    }

    public const int MaxChatboxLength = 144;
    private const int MaxSplitChunks = 6;

    /// <summary>
    /// Splits long messages into VRChat-safe &lt;=144-character chunks on natural sentence/clause
    /// boundaries with (i/N) indicators when autoSplit is enabled.
    /// </summary>
    public static List<string> BuildChatboxChunks(string recognized, string translated, bool autoSplit)
    {
        string orig = (recognized ?? string.Empty).Replace("\r", "").Replace("\n", " ").Trim();
        string trans = (translated ?? string.Empty).Replace("\r", "").Replace("\n", " ").Trim();

        bool sttOnly = AppConfig.ConfigObject?.SpeechToTextOnly ?? false;
        bool transOnly = AppConfig.ConfigObject?.TranslationOnly ?? false;

        string primary = sttOnly ? orig : (string.IsNullOrEmpty(trans) ? orig : trans);
        if (string.IsNullOrWhiteSpace(primary)) return [];

        bool includeOrig = !sttOnly && !transOnly && !string.IsNullOrEmpty(orig) && !string.IsNullOrEmpty(trans);
        string fullSingle = includeOrig ? $"{trans} ({orig})" : primary;

        if (fullSingle.Length <= MaxChatboxLength)
        {
            return [fullSingle];
        }

        if (!autoSplit)
        {
            return [FormatChatboxMessage(recognized, translated)];
        }

        // If the primary text itself fits within 144 chars, keep existing single-bubble compact layout
        // unless the combined bilingual string is significantly longer and splitting translation is unnecessary.
        if (primary.Length <= MaxChatboxLength)
        {
            return [FormatChatboxMessage(recognized, translated)];
        }

        // Reserve 6 chars for "(1/6) " pagination prefix
        const int prefixOverhead = 6;
        int chunkBudget = MaxChatboxLength - prefixOverhead;
        var rawParts = SplitTextNaturally(primary, chunkBudget, MaxSplitChunks);
        if (rawParts.Count <= 1)
        {
            return [TrimToLimit(primary, MaxChatboxLength)];
        }

        var result = new List<string>(rawParts.Count);
        for (int i = 0; i < rawParts.Count; i++)
        {
            string prefix = $"({i + 1}/{rawParts.Count}) ";
            string body = rawParts[i];

            // On the final chunk, append original text in parentheses if room permits
            if (includeOrig && i == rawParts.Count - 1)
            {
                int remaining = MaxChatboxLength - prefix.Length - body.Length - 3;
                if (remaining >= 8)
                {
                    body = $"{body} ({TrimToLimit(orig, remaining)})";
                }
            }

            result.Add(TrimToLimit(prefix + body, MaxChatboxLength));
        }

        return result;
    }

    private static List<string> SplitTextNaturally(string text, int maxChunkLen, int maxChunks)
    {
        var chunks = new List<string>();
        int pos = 0;

        while (pos < text.Length && chunks.Count < maxChunks)
        {
            while (pos < text.Length && char.IsWhiteSpace(text[pos])) pos++;
            if (pos >= text.Length) break;

            int remaining = text.Length - pos;
            if (remaining <= maxChunkLen)
            {
                chunks.Add(text[pos..].Trim());
                pos = text.Length;
                break;
            }

            // Last allowed chunk: trim cleanly with ellipsis
            if (chunks.Count == maxChunks - 1)
            {
                chunks.Add(TrimToLimit(text[pos..].Trim(), maxChunkLen));
                break;
            }

            int cut = FindBestBreakIndex(text, pos, maxChunkLen);
            chunks.Add(text.Substring(pos, cut - pos).Trim());
            pos = cut;
        }

        return chunks;
    }

    private static int FindBestBreakIndex(string text, int start, int maxLen)
    {
        int end = Math.Min(start + maxLen, text.Length);
        int minPreferred = start + (int)(maxLen * 0.45);

        // 1. Sentence-ending punctuation
        for (int i = end - 1; i >= minPreferred; i--)
        {
            char c = text[i];
            if (c is '。' or '！' or '？' or '.' or '!' or '?')
            {
                return i + 1;
            }
        }

        // 2. Clause punctuation
        for (int i = end - 1; i >= minPreferred; i--)
        {
            char c = text[i];
            if (c is '，' or '、' or '；' or ',' or ';')
            {
                return i + 1;
            }
        }

        // 3. Whitespace word boundary
        for (int i = end - 1; i >= minPreferred; i--)
        {
            if (char.IsWhiteSpace(text[i]))
            {
                return i + 1;
            }
        }

        // 4. Hard cut for unbroken CJK or long token
        return end;
    }

    /// <summary>
    /// Enforces VRChat's 144-character /chatbox/input limit while prioritizing the full translation
    /// so long bilingual sentences are never silently rejected or truncated mid-translation.
    /// </summary>
    public static string FormatChatboxMessage(string recognized, string translated)
    {
        string orig = (recognized ?? string.Empty).Replace("\r", "").Replace("\n", " ").Trim();
        string trans = (translated ?? string.Empty).Replace("\r", "").Replace("\n", " ").Trim();

        if (AppConfig.ConfigObject?.SpeechToTextOnly == true) return TrimToLimit(orig, MaxChatboxLength);
        if ((AppConfig.ConfigObject?.TranslationOnly == true) || string.IsNullOrEmpty(orig)) return TrimToLimit(trans, MaxChatboxLength);
        if (string.IsNullOrEmpty(trans)) return TrimToLimit(orig, MaxChatboxLength);

        string combined = $"{trans} ({orig})";
        if (combined.Length <= MaxChatboxLength) return combined;

        // Preserve full translation first; trim original parenthetical to fit within 144 chars
        int overhead = 3; // " (" + ")"
        int remainingForOrig = MaxChatboxLength - trans.Length - overhead;
        if (remainingForOrig >= 6)
        {
            return $"{trans} ({TrimToLimit(orig, remainingForOrig)})";
        }

        return TrimToLimit(trans, MaxChatboxLength);
    }

    private static string TrimToLimit(string text, int maxLen)
    {
        if (string.IsNullOrEmpty(text) || text.Length <= maxLen) return text;
        if (maxLen <= 1) return text[..Math.Max(0, maxLen)];
        return text[..(maxLen - 1)].TrimEnd() + "…";
    }

    public bool IsDelayed() => true;
}