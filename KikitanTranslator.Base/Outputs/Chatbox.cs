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

            // Multi-chunk sequential dispatch respecting VRChat OSC rate limits (~2.0s cooldown)
            CancellationToken token;
            lock (_chunkLock)
            {
                _chunkCts = new CancellationTokenSource();
                token = _chunkCts.Token;
            }

            int waitPerCharMs = Math.Max(15, AppConfig.ConfigObject.ChatboxWaitPerCharMs);
            Log.Information($"[OSC] Chatbox auto-split triggered: {chunks.Count} chunks (origLen={recognized?.Length ?? 0}, transLen={translated?.Length ?? 0})");

            // Send chunk 0 immediately so the first bubble appears with zero task-scheduling delay
            DispatchPacket(BuildChatboxInputPacket(chunks[0], true, true), targetHost, primaryPort, secondaryPort, dualDispatch);
            Log.Information($"[OSC] Chatbox chunk 1/{chunks.Count} sent to {targetHost}:{primaryPort} (len={chunks[0].Length}): {chunks[0]}");

            _ = Task.Run(async () =>
            {
                try
                {
                    for (int i = 0; i < chunks.Count - 1; i++)
                    {
                        if (token.IsCancellationRequested) break;

                        int delayMs = ComputeChunkDelayMs(chunks[i].Length, waitPerCharMs);
                        // Show typing indicator AFTER chunk i is displayed so VRChat doesn't clear it
                        await Task.Delay(150, token).ConfigureAwait(false);
                        if (token.IsCancellationRequested) break;
                        DispatchPacket(BuildTypingPacket(true), targetHost, primaryPort, secondaryPort, dualDispatch);

                        await Task.Delay(Math.Max(100, delayMs - 150), token).ConfigureAwait(false);
                        if (token.IsCancellationRequested) break;

                        int nextIdx = i + 1;
                        DispatchPacket(BuildChatboxInputPacket(chunks[nextIdx], true, true), targetHost, primaryPort, secondaryPort, dualDispatch);
                        Log.Information($"[OSC] Chatbox chunk {nextIdx + 1}/{chunks.Count} sent to {targetHost}:{primaryPort} (len={chunks[nextIdx].Length}): {chunks[nextIdx]}");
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
    private const int MaxSplitChunks = 8;
    public const int MinChunkIntervalMs = 2200;

    public static int ComputeChunkDelayMs(int chunkLen, int waitPerCharMs) =>
        Math.Clamp(chunkLen * Math.Max(15, waitPerCharMs), MinChunkIntervalMs, 6500);

    public static int EstimateDispatchDurationMs(string recognized, string translated)
    {
        var cfg = AppConfig.ConfigObject;
        int waitPerCharMs = Math.Max(15, cfg?.ChatboxWaitPerCharMs ?? 30);
        var chunks = BuildChatboxChunks(recognized, translated, cfg?.ChatboxAutoSplit ?? true);
        if (chunks.Count <= 1)
        {
            return (translated?.Length ?? 0) * waitPerCharMs;
        }

        int total = 0;
        for (int i = 0; i < chunks.Count; i++)
        {
            total += ComputeChunkDelayMs(chunks[i].Length, waitPerCharMs);
        }
        return total;
    }

    /// <summary>
    /// Enforces VRChat's 144-character /chatbox/input limit across the FULL combined message
    /// (translation + original when bilingual). When autoSplit is enabled and total length exceeds
    /// 144 chars, intelligently splits on natural sentence/clause boundaries into (i/N) chunks so
    /// both translation and original are preserved without silent truncation.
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

        // Reserve 6 chars for "(1/8) " pagination prefix
        const int prefixOverhead = 6;
        int bodyBudget = MaxChatboxLength - prefixOverhead;

        if (!includeOrig)
        {
            var singleParts = SplitTextNaturally(primary, bodyBudget, MaxSplitChunks);
            return FormatPaginatedChunks(singleParts);
        }

        // Bilingual mode: total "trans (orig)" > 144 -> split BOTH translation and original intelligently
        // 1) Try exact sentence-level alignment when both sides have matching sentence counts
        var transSentences = SplitIntoSentences(trans);
        var origSentences = SplitIntoSentences(orig);
        if (transSentences.Count >= 2 && transSentences.Count == origSentences.Count)
        {
            var alignedPairs = new List<(string T, string O)>(transSentences.Count);
            bool allFit = true;
            for (int i = 0; i < transSentences.Count; i++)
            {
                string t = transSentences[i];
                string o = origSentences[i];
                if (t.Length + o.Length + 3 > bodyBudget)
                {
                    allFit = false;
                    break;
                }
                alignedPairs.Add((t, o));
            }

            if (allFit)
            {
                // Greedily merge consecutive sentence pairs while still fitting in one chunk
                var mergedBodies = new List<string>();
                string curT = "";
                string curO = "";
                foreach (var (t, o) in alignedPairs)
                {
                    string nextT = string.IsNullOrEmpty(curT) ? t : $"{curT} {t}";
                    string nextO = string.IsNullOrEmpty(curO) ? o : $"{curO}{JoinSeparator(curO, o)}{o}";
                    if (!string.IsNullOrEmpty(curT) && nextT.Length + nextO.Length + 3 > bodyBudget)
                    {
                        mergedBodies.Add($"{curT} ({curO})");
                        curT = t;
                        curO = o;
                    }
                    else
                    {
                        curT = nextT;
                        curO = nextO;
                    }
                }
                if (!string.IsNullOrEmpty(curT))
                {
                    mergedBodies.Add($"{curT} ({curO})");
                }

                if (mergedBodies.Count >= 2 && mergedBodies.Count <= MaxSplitChunks)
                {
                    return FormatPaginatedChunks(mergedBodies);
                }
            }
        }

        // 2) Proportional dual-cursor natural boundary splitting across both translation and original
        var dualBodies = SplitBilingualProportionally(trans, orig, bodyBudget, MaxSplitChunks);
        return FormatPaginatedChunks(dualBodies);
    }

    private static string JoinSeparator(string left, string right)
    {
        if (string.IsNullOrEmpty(left) || string.IsNullOrEmpty(right)) return "";
        char last = left[^1];
        char first = right[0];
        bool asciiBoundary = last < 128 && first < 128 && !char.IsWhiteSpace(last) && !char.IsWhiteSpace(first);
        return asciiBoundary ? " " : "";
    }

    private static List<string> FormatPaginatedChunks(List<string> bodies)
    {
        if (bodies.Count == 0) return [];
        if (bodies.Count == 1) return [TrimToLimit(bodies[0], MaxChatboxLength)];

        var result = new List<string>(bodies.Count);
        for (int i = 0; i < bodies.Count; i++)
        {
            string prefix = $"({i + 1}/{bodies.Count}) ";
            result.Add(TrimToLimit(prefix + bodies[i], MaxChatboxLength));
        }
        return result;
    }

    private static List<string> SplitIntoSentences(string text)
    {
        var list = new List<string>();
        int start = 0;
        for (int i = 0; i < text.Length; i++)
        {
            char c = text[i];
            if (c is '。' or '！' or '？' or '.' or '!' or '?')
            {
                // Avoid splitting decimal numbers like 2.5 or abbreviations when followed immediately by letter/digit
                if (c == '.' && i + 1 < text.Length && char.IsLetterOrDigit(text[i + 1])) continue;
                string seg = text.Substring(start, i - start + 1).Trim();
                if (!string.IsNullOrEmpty(seg)) list.Add(seg);
                start = i + 1;
            }
        }
        if (start < text.Length)
        {
            string tail = text[start..].Trim();
            if (!string.IsNullOrEmpty(tail)) list.Add(tail);
        }
        return list;
    }

    private static List<string> SplitBilingualProportionally(string trans, string orig, int bodyBudget, int maxChunks)
    {
        var bodies = new List<string>();
        int tPos = 0;
        int oPos = 0;

        while ((tPos < trans.Length || oPos < orig.Length) && bodies.Count < maxChunks)
        {
            while (tPos < trans.Length && char.IsWhiteSpace(trans[tPos])) tPos++;
            while (oPos < orig.Length && char.IsWhiteSpace(orig[oPos])) oPos++;
            if (tPos >= trans.Length && oPos >= orig.Length) break;

            int remT = trans.Length - tPos;
            int remO = orig.Length - oPos;
            int overhead = (remT > 0 && remO > 0) ? 3 : 0; // " (" + ")"

            if (remT + remO + overhead <= bodyBudget)
            {
                string tPart = remT > 0 ? trans[tPos..].Trim() : "";
                string oPart = remO > 0 ? orig[oPos..].Trim() : "";
                bodies.Add(CombinePair(tPart, oPart));
                break;
            }

            // Last allowed chunk: fit both remaining parts proportionally with ellipsis
            if (bodies.Count == maxChunks - 1)
            {
                int avail = bodyBudget - overhead;
                int tMax = remO == 0 ? avail : (remT == 0 ? 0 : Math.Clamp((int)Math.Round(avail * (remT / (double)(remT + remO))), 16, avail - 12));
                int oMax = avail - tMax;
                string tPart = remT > 0 ? TrimToLimit(trans[tPos..].Trim(), tMax) : "";
                string oPart = remO > 0 ? TrimToLimit(orig[oPos..].Trim(), oMax) : "";
                bodies.Add(CombinePair(tPart, oPart));
                break;
            }

            int pairBudget = bodyBudget - overhead;
            int tBudget;
            int oBudget;
            if (remO == 0)
            {
                tBudget = pairBudget;
                oBudget = 0;
            }
            else if (remT == 0)
            {
                tBudget = 0;
                oBudget = pairBudget;
            }
            else
            {
                double ratio = remT / (double)(remT + remO);
                tBudget = Math.Clamp((int)Math.Round(pairBudget * ratio), 18, pairBudget - 14);
                oBudget = pairBudget - tBudget;
            }

            string tSlice = "";
            if (remT > 0 && tBudget > 0)
            {
                int tCut = remT <= tBudget ? trans.Length : FindBestBreakIndex(trans, tPos, tBudget);
                tSlice = trans.Substring(tPos, tCut - tPos).Trim();
                tPos = tCut;
                // Reclaim unused characters from trans slice for original slice
                int leftover = Math.Max(0, tBudget - tSlice.Length);
                oBudget += leftover;
            }

            string oSlice = "";
            if (remO > 0 && oBudget > 0)
            {
                int oCut = remO <= oBudget ? orig.Length : FindBestBreakIndex(orig, oPos, oBudget);
                oSlice = orig.Substring(oPos, oCut - oPos).Trim();
                oPos = oCut;
            }

            string combined = CombinePair(tSlice, oSlice);
            if (!string.IsNullOrEmpty(combined))
            {
                bodies.Add(combined);
            }
        }

        return bodies;
    }

    private static string CombinePair(string transPart, string origPart)
    {
        if (string.IsNullOrEmpty(transPart)) return origPart;
        if (string.IsNullOrEmpty(origPart)) return transPart;
        return $"{transPart} ({origPart})";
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
        int minPreferred = start + (int)(maxLen * 0.35);

        // 1. Sentence-ending punctuation
        for (int i = end - 1; i >= minPreferred; i--)
        {
            char c = text[i];
            if (c is '。' or '！' or '？' or '.' or '!' or '?')
            {
                if (c == '.' && i + 1 < text.Length && char.IsLetterOrDigit(text[i + 1])) continue;
                return i + 1;
            }
        }

        // 2. Clause punctuation
        for (int i = end - 1; i >= minPreferred; i--)
        {
            char c = text[i];
            if (c is '，' or '、' or '；' or '：' or ',' or ';' or ':')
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