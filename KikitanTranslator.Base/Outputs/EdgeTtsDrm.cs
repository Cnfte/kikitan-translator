using System.Buffers.Binary;
using System.Numerics;
using System.Text;
using KikitanTranslator.Utility;

namespace KikitanTranslator.Base.Outputs;

/// <summary>
/// Generates Microsoft Edge Read Aloud v2 Sec-MS-GEC tokens (&lt;16-hex CS64&gt;-&lt;64-hex SHA256&gt;)
/// required by the Edge-TTS WebSocket endpoint.
/// </summary>
internal static class EdgeTtsDrm
{
    public const string ChromiumFullVersion = "143.0.3650.75";
    public const string ChromiumMajorVersion = "143";
    public const string SecMsGecVersion = "2-" + ChromiumFullVersion;

    private static readonly uint[] Sha256Initial =
    [
        0x6A09E667u, 0xBB67AE85u, 0x3C6EF372u, 0xA54FF53Au,
        0x510E527Fu, 0x9B05688Cu, 0x1F83D9ABu, 0x5BE0CD19u
    ];

    private static readonly uint[] Sha256State =
    [
        0xFD9FBEA2u, 0x91243CE7u, 0xBE499094u, 0xCD2E1E0Au,
        0x6C006F49u, 0x04BD35ABu, 0xFEB0A7E4u, 0x03EFFBD2u
    ];

    private static readonly uint[] Sha256Schedule =
    [
        0xEB24BF9Eu, 0x1558691Fu, 0xA0C09EE2u, 0x0CFA32BAu,
        0xA622EE8Cu, 0xD1DD9491u, 0xC0DD25A0u, 0xF9E70AB6u,
        0xF0C31573u, 0x7058CE4Eu, 0x7188E606u, 0x00E5AB33u,
        0xD258B060u, 0x72766564u
    ];

    private static readonly uint[] Sha256RoundConstants =
    [
        0x428A2F98u, 0x71374491u, 0xB5C0FBCFu, 0xE9B5DBA5u, 0x3956C25Bu, 0x59F111F1u, 0x923F82A4u, 0xAB1C5ED5u,
        0xD807AA98u, 0x12835B01u, 0x243185BEu, 0x550C7DC3u, 0x72BE5D74u, 0x80DEB1FEu, 0x9BDC06A7u, 0xC19BF174u,
        0xE49B69C1u, 0xEFBE4786u, 0x0FC19DC6u, 0x240CA1CCu, 0x2DE92C6Fu, 0x4A7484AAu, 0x5CB0A9DCu, 0x76F988DAu,
        0x983E5152u, 0xA831C66Du, 0xB00327C8u, 0xBF597FC7u, 0xC6E00BF3u, 0xD5A79147u, 0x06CA6351u, 0x14292967u,
        0x27B70A85u, 0x2E1B2138u, 0x4D2C6DFCu, 0x53380D13u, 0x650A7354u, 0x766A0ABBu, 0x81C2C92Eu, 0x92722C85u,
        0xA2BFE8A1u, 0xA81A664Bu, 0xC24B8B70u, 0xC76C51A3u, 0xD192E819u, 0xD6990624u, 0xF40E3585u, 0x106AA070u,
        0x19A4C116u, 0x1E376C08u, 0x2748774Cu, 0x34B0BCB5u, 0x391C0CB3u, 0x4ED8AA4Au, 0x5B9CCA4Fu, 0x682E6FF3u,
        0x748F82EEu, 0x78A5636Fu, 0x84C87814u, 0x8CC70208u, 0x90BEFFFAu, 0xA4506CEBu, 0xBEF9A3F7u, 0xC67178F2u
    ];

    private const uint Sha256Adjustment = 0xC9DC06A7u;
    private const uint Sha256Sigma0Adjustment = 0x059C0B80u;
    private const uint Sha256Sigma1Adjustment = 0x000B92C0u;

    private static readonly uint[] Sha256BlockConstants = BuildBlockConstants();

    private static readonly (uint Coeff, uint Offset)[] Cs64Coefficients =
    [
        (0xE82E91B1u, 0xB32700D0u),
        (0x44DE24C6u, 0x88DFF51Du),
        (0x3BEB65BCu, 0x29514038u),
        (0xC89C5933u, 0xB328CBDFu),
        (0x8D1EC211u, 0xD405B4D5u),
        (0x314EF5D5u, 0x26E55F3Cu),
        (0xE92491B1u, 0x607801C6u),
        (0xF0A5B9D5u, 0x82B2C1FBu),
        (0x06064CF3u, 0xFA51A3DAu),
        (0xDA79FA60u, 0x207CC464u),
        (0xBED20560u, 0x3C3C74F3u),
        (0x89F9C9F8u, 0xD2D14B61u),
        (0x35FA38C6u, 0xBB04A2C1u),
        (0xCB49E3C6u, 0xC5626167u)
    ];

    private const uint Cs64Factor = 0x82893933u;
    private const uint Cs64Adjustment0 = 0xF2F90B1Au;
    private const uint Cs64Adjustment1 = 0x0B1A0000u;

    private static uint[] BuildBlockConstants()
    {
        var copy = (uint[])Sha256RoundConstants.Clone();
        copy[14] = Sha256Adjustment;
        return copy;
    }

    public static string GenerateSecMsGecV2(DateTime adjustedUtc)
    {
        long ticks = adjustedUtc.ToFileTimeUtc();
        long rounded = ticks - (ticks % 3_000_000_000L);
        byte[] data = Encoding.ASCII.GetBytes($"{rounded}{Constants.BING_TRUSTED_TOKEN}");

        byte[] sha256 = ComputeSha256Digest(data);
        var (cs0, cs1) = ComputeCs64Digest(data, sha256);

        Span<byte> csBytes = stackalloc byte[8];
        BinaryPrimitives.WriteUInt32LittleEndian(csBytes[..4], cs0);
        BinaryPrimitives.WriteUInt32LittleEndian(csBytes[4..], cs1);

        return $"{Convert.ToHexString(csBytes)}-{Convert.ToHexString(sha256)}";
    }

    private static uint Sigma0(uint v) => BitOperations.RotateRight(v, 7) ^ BitOperations.RotateRight(v, 18) ^ (v >> 3);
    private static uint Sigma1(uint v) => BitOperations.RotateRight(v, 17) ^ BitOperations.RotateRight(v, 19) ^ (v >> 10);
    private static uint Rol16(uint v) => BitOperations.RotateLeft(v, 16);

    private static void ExpandSchedule(uint[] words, int firstWord)
    {
        unchecked
        {
            for (int i = firstWord; i < 64; i++)
            {
                words[i] = Sigma1(words[i - 2]) + words[i - 7] + Sigma0(words[i - 15]) + words[i - 16];
            }
        }
    }

    private static uint[] RunSha256Rounds(uint[] state, uint[] words, int firstRound)
    {
        unchecked
        {
            uint a = state[0], b = state[1], c = state[2], d = state[3];
            uint e = state[4], f = state[5], g = state[6], h = state[7];
            uint[] k = firstRound == 14 ? Sha256BlockConstants : Sha256RoundConstants;

            for (int i = firstRound; i < 64; i++)
            {
                uint s1 = BitOperations.RotateRight(e, 6) ^ BitOperations.RotateRight(e, 11) ^ BitOperations.RotateRight(e, 25);
                uint ch = g ^ (e & (f ^ g));
                uint t1 = h + s1 + ch + k[i] + words[i];
                uint s0 = BitOperations.RotateRight(a, 2) ^ BitOperations.RotateRight(a, 13) ^ BitOperations.RotateRight(a, 22);
                uint maj = (a & b) | (c & (a | b));
                uint t2 = s0 + maj;

                h = g;
                g = f;
                f = e;
                e = d + t1;
                d = c;
                c = b;
                b = a;
                a = t1 + t2;
            }

            return [a, b, c, d, e, f, g, h];
        }
    }

    private static uint[] ComputeSha256Init(ReadOnlySpan<byte> first7)
    {
        unchecked
        {
            var words = new uint[64];
            words[14] = ((uint)first7[0] << 16) | ((uint)first7[1] << 8) | first7[2];
            words[15] = BinaryPrimitives.ReadUInt32BigEndian(first7[3..7]);

            for (int i = 16; i < 30; i++)
            {
                uint val = Sha256Schedule[i - 16];
                if (i - 2 >= 14)
                {
                    uint s1 = Sigma1(words[i - 2]);
                    val += i == 16 ? (s1 ^ Sha256Sigma1Adjustment) : s1;
                }
                if (i - 7 >= 14)
                {
                    val += words[i - 7];
                }
                if (i - 15 >= 14)
                {
                    uint s0 = Sigma0(words[i - 15]);
                    val += i == 29 ? (s0 ^ Sha256Sigma0Adjustment) : s0;
                }
                words[i] = val;
            }

            words[30] = Sigma1(words[28]) + words[23] + Sigma0(words[15]) + words[14] + Sha256Adjustment - Sha256RoundConstants[14];
            ExpandSchedule(words, 31);

            uint[] working = RunSha256Rounds(Sha256State, words, 14);
            var res = new uint[8];
            for (int i = 0; i < 8; i++) res[i] = Sha256Initial[i] + working[i];
            return res;
        }
    }

    private static byte[] ComputeSha256Digest(ReadOnlySpan<byte> data)
    {
        unchecked
        {
            int length = 57 + data.Length;
            int tailLen = data.Length - 7;
            int zeroPad = ((55 - length) % 64 + 64) % 64;
            var padded = new byte[tailLen + 1 + zeroPad + 8];
            data[7..].CopyTo(padded);
            padded[tailLen] = 0x80;
            BinaryPrimitives.WriteUInt64BigEndian(padded.AsSpan(padded.Length - 8), (ulong)length * 8UL);

            uint[] state = ComputeSha256Init(data[..7]);
            var words = new uint[64];

            for (int offset = 0; offset < padded.Length; offset += 64)
            {
                for (int i = 0; i < 16; i++)
                {
                    words[i] = BinaryPrimitives.ReadUInt32BigEndian(padded.AsSpan(offset + i * 4, 4));
                }
                ExpandSchedule(words, 16);
                uint[] working = RunSha256Rounds(state, words, 0);
                for (int i = 0; i < 8; i++) state[i] += working[i];
            }

            var output = new byte[32];
            for (int i = 0; i < 8; i++)
            {
                BinaryPrimitives.WriteUInt32BigEndian(output.AsSpan(i * 4, 4), state[i]);
            }
            return output;
        }
    }

    private static (uint, uint) ComputeCs64Digest(ReadOnlySpan<byte> data, ReadOnlySpan<byte> digest)
    {
        unchecked
        {
            uint keyA = BinaryPrimitives.ReadUInt32LittleEndian(digest[..4]) | 1u;
            uint keyB = BinaryPrimitives.ReadUInt32LittleEndian(digest[4..8]) | 1u;
            uint factorA = keyA * Cs64Factor;
            uint factorB = keyB * Cs64Factor;

            var terms = new List<uint>(32);
            var offsets = new List<uint>(32);

            for (int i = 0; i < Cs64Coefficients.Length; i++)
            {
                terms.Add(Cs64Coefficients[i].Coeff * ((i & 1) == 0 ? factorA : factorB));
                offsets.Add(Cs64Coefficients[i].Offset);
            }

            // Prepend 0x00 byte, pad to 4-byte LE words, and ensure even word count
            int rawLen = 1 + data.Length;
            int paddedLen = (rawLen + 3) & ~3;
            int wordCount = paddedLen / 4;
            if ((wordCount & 1) != 0) wordCount++;

            var buf = new byte[wordCount * 4];
            buf[0] = 0;
            data.CopyTo(buf.AsSpan(1));

            for (int i = 0; i < wordCount; i++)
            {
                uint word = BinaryPrimitives.ReadUInt32LittleEndian(buf.AsSpan(i * 4, 4));
                uint term = word * ((i & 1) == 0 ? keyA : keyB);
                uint off = Rol16(word) * ((i & 1) == 0 ? 0xEF0569FBu : 0xC31713DBu);
                if (i == 0)
                {
                    term += Cs64Adjustment0 * factorA;
                    off += Cs64Adjustment1;
                }
                terms.Add(term);
                offsets.Add(off);
            }

            uint swapAcc = 0, swapLast = 0, state = 0, acc = 0;
            for (int i = 0; i < terms.Count; i += 2)
            {
                uint x = terms[i];
                uint y = terms[i + 1];

                uint t = Rol16(offsets[i] + x);
                uint q = t * 0x76F50F34u;
                swapAcc += Rol16(q) * 0xC3EFEA97u + q;

                t = Rol16(offsets[i + 1] + y);
                q = t * 0x1881CE3Cu;
                swapLast = Rol16(q) * 0x35BD1EC9u + q;
                swapAcc += swapLast;

                state = state * keyA + x;
                state = Rol16(state) * 0xCF98B111u;
                state = Rol16(state) * 0x87085B9Fu;
                state = Rol16(state) * 0x12CEB96Du;
                state = Rol16(state) * 0x257E1D83u;
                acc += state;

                t = state * keyB + y;
                t = Rol16(t) * 0xA27416F5u;
                t = Rol16(t) * 0xD38396FFu;
                state = Rol16(Rol16(t) * 0x7C932B89u) * 0xBFA49F69u;
                acc += state;
            }

            return (swapLast ^ state, swapAcc ^ acc);
        }
    }
}
