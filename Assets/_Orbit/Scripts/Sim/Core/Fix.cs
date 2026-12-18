using System;

namespace Orbit.Sim
{
    /// <summary>
    /// Signed 32.32 fixed-point number. Every number that decides the game goes
    /// through this type, so the same seed and the same commands give the same
    /// result on every phone, whatever its CPU or compiler does with floats.
    /// Floats are for the view only (<see cref="ToFloat"/>).
    /// </summary>
    [Serializable]
    public readonly struct Fix : IEquatable<Fix>, IComparable<Fix>
    {
        public const int FracBits = 32;
        public const long OneRaw = 1L << FracBits;

        public readonly long Raw;

        private Fix(long raw) { Raw = raw; }

        public static Fix FromRaw(long raw) => new Fix(raw);
        public static Fix FromInt(int v) => new Fix((long)v << FracBits);

        /// <summary>Exact rational constant, e.g. Ratio(3, 4) for 0.75.</summary>
        public static Fix Ratio(long num, long den) => FromInt(1).Mul(num).DivInt(den);

        /// <summary>
        /// For data loading only (balance tables). Scaling by 2^32 and truncating
        /// is exact, so this is deterministic, but never feed it a value that was
        /// itself computed in floating point inside the sim.
        /// </summary>
        public static Fix FromDouble(double v) => new Fix((long)Math.Round(v * OneRaw));

        public static readonly Fix Zero = new Fix(0);
        public static readonly Fix One = new Fix(OneRaw);
        public static readonly Fix Half = new Fix(OneRaw >> 1);
        public static readonly Fix Pi = new Fix(0x3243F6A88L);          // 3.14159265358979...
        public static readonly Fix HalfPi = new Fix(0x1921FB544L);
        public static readonly Fix Deg2Rad = new Fix(0x477D1A8L);       // pi / 180
        public static readonly Fix Rad2Deg = new Fix(0x394BB834C7L);    // 180 / pi
        public static readonly Fix Epsilon = new Fix(1);

        public float ToFloat() => (float)((double)Raw / OneRaw);
        public double ToDouble() => (double)Raw / OneRaw;
        public int FloorToInt() => (int)(Raw >> FracBits);
        public int RoundToInt() => (int)((Raw + (OneRaw >> 1)) >> FracBits);
        public override string ToString() => ToDouble().ToString("0.###", System.Globalization.CultureInfo.InvariantCulture);

        public static Fix operator +(Fix a, Fix b) => new Fix(a.Raw + b.Raw);
        public static Fix operator -(Fix a, Fix b) => new Fix(a.Raw - b.Raw);
        public static Fix operator -(Fix a) => new Fix(-a.Raw);
        public static Fix operator *(Fix a, Fix b) => new Fix(MulRaw(a.Raw, b.Raw));
        public static Fix operator /(Fix a, Fix b) => new Fix(DivRaw(a.Raw, b.Raw));
        public static Fix operator *(Fix a, int k) => new Fix(a.Raw * k);
        public static Fix operator *(int k, Fix a) => new Fix(a.Raw * k);
        public static Fix operator /(Fix a, int k) => new Fix(a.Raw / k);

        public Fix Mul(long k) => new Fix(Raw * k);
        public Fix DivInt(long k) => new Fix(Raw / k);

        public static bool operator ==(Fix a, Fix b) => a.Raw == b.Raw;
        public static bool operator !=(Fix a, Fix b) => a.Raw != b.Raw;
        public static bool operator <(Fix a, Fix b) => a.Raw < b.Raw;
        public static bool operator >(Fix a, Fix b) => a.Raw > b.Raw;
        public static bool operator <=(Fix a, Fix b) => a.Raw <= b.Raw;
        public static bool operator >=(Fix a, Fix b) => a.Raw >= b.Raw;

        public static implicit operator Fix(int v) => FromInt(v);

        public bool Equals(Fix other) => Raw == other.Raw;
        public override bool Equals(object obj) => obj is Fix f && f.Raw == Raw;
        public override int GetHashCode() => Raw.GetHashCode();
        public int CompareTo(Fix other) => Raw.CompareTo(other.Raw);

        public static Fix Abs(Fix a) => a.Raw < 0 ? new Fix(-a.Raw) : a;
        public static Fix Min(Fix a, Fix b) => a.Raw < b.Raw ? a : b;
        public static Fix Max(Fix a, Fix b) => a.Raw > b.Raw ? a : b;
        public static Fix Clamp(Fix v, Fix lo, Fix hi) => v.Raw < lo.Raw ? lo : (v.Raw > hi.Raw ? hi : v);

        // (a * b) >> 32 without a 128-bit type: split each side into 32-bit halves.
        private static long MulRaw(long a, long b)
        {
            ulong alo = (ulong)(a & 0xFFFFFFFFL), blo = (ulong)(b & 0xFFFFFFFFL);
            long ahi = a >> 32, bhi = b >> 32;
            ulong lolo = alo * blo;
            long lohi = (long)alo * bhi;
            long hilo = ahi * (long)blo;
            long hihi = ahi * bhi;
            return (long)(lolo >> 32) + lohi + hilo + (hihi << 32);
        }

        // (a << 32) / b by long division: integer part, then 32 fraction bits.
        private static long DivRaw(long a, long b)
        {
            if (b == 0) throw new DivideByZeroException();
            bool neg = (a < 0) ^ (b < 0);
            ulong ua = a < 0 ? (ulong)(-a) : (ulong)a;
            ulong ub = b < 0 ? (ulong)(-b) : (ulong)b;
            ulong q = ua / ub, r = ua % ub;
            if (q > 0x7FFFFFFFUL) return neg ? long.MinValue : long.MaxValue; // saturate
            ulong res = q << 32;
            for (int i = 31; i >= 0; i--)
            {
                r <<= 1;
                if (r >= ub) { r -= ub; res |= 1UL << i; }
            }
            return neg ? -(long)res : (long)res;
        }

        /// <summary>Square root, exact to the last fraction bit (bitwise method).</summary>
        public static Fix Sqrt(Fix x)
        {
            if (x.Raw <= 0) return Zero;
            ulong num = (ulong)x.Raw, result = 0, bit = 1UL << 62;
            while (bit > num) bit >>= 2;
            // Two passes: integer bits, then the 32 fraction bits (as num << 32).
            for (int pass = 0; pass < 2; pass++)
            {
                while (bit != 0)
                {
                    if (num >= result + bit) { num -= result + bit; result = (result >> 1) + bit; }
                    else result >>= 1;
                    bit >>= 2;
                }
                if (pass == 0)
                {
                    if (num > (1UL << 32) - 1)
                    {
                        num -= result;
                        num = (num << 32) - 0x80000000UL;
                        result = (result << 32) + 0x80000000UL;
                    }
                    else { num <<= 32; result <<= 32; }
                    bit = 1UL << 30;
                }
            }
            if (num > result) result++;
            return new Fix((long)result);
        }
    }
}
