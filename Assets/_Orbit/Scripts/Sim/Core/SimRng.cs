namespace Orbit.Sim
{
    /// <summary>
    /// Counter-based random stream: SplitMix64 over (seed, stream name, counter).
    /// Same inputs give the same draws on every platform. Never use
    /// UnityEngine.Random or System.Random inside the sim.
    /// </summary>
    public sealed class SimRng
    {
        private readonly ulong _key;
        private ulong _n;

        public SimRng(ulong seed, string stream)
        {
            _key = Mix(seed ^ Mix(StableHash.Of(stream)));
        }

        public static ulong Mix(ulong z)
        {
            z += 0x9E3779B97F4A7C15UL;
            z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9UL;
            z = (z ^ (z >> 27)) * 0x94D049BB133111EBUL;
            return z ^ (z >> 31);
        }

        public ulong NextULong() { _n++; return Mix(_key ^ Mix(_n)); }

        /// <summary>Uniform in [0, 1).</summary>
        public Fix Next() => Fix.FromRaw((long)(NextULong() >> 32));

        public Fix Range(Fix a, Fix b) => a + (b - a) * Next();

        public int RangeInt(int minInclusive, int maxExclusive) =>
            minInclusive + (int)(NextULong() % (ulong)(maxExclusive - minInclusive));

        /// <summary>Random unit-ish direction (uniform in the cube, then normalised), as the prototype does.</summary>
        public FixVec3 Direction()
        {
            Fix x = Range(-1, 1), y = Range(-1, 1), z = Range(-1, 1);
            return new FixVec3(x, y, z).Normalized;
        }
    }

    /// <summary>FNV-1a 64-bit hash for stream names and result fingerprints.</summary>
    public struct StableHash
    {
        private ulong _h;
        public static StableHash Start() => new StableHash { _h = 0xCBF29CE484222325UL };
        public ulong Value => _h;

        public void AddInt(long v)
        {
            for (int i = 0; i < 8; i++) { _h ^= (byte)(v >> (i * 8)); _h *= 0x100000001B3UL; }
        }
        public void Add(Fix v) => AddInt(v.Raw);
        public void Add(FixVec3 v) { Add(v.X); Add(v.Y); Add(v.Z); }
        public void Add(bool b) => AddInt(b ? 1L : 0L);

        public static ulong Of(string s)
        {
            var h = Start();
            for (int i = 0; i < s.Length; i++) { h._h ^= s[i]; h._h *= 0x100000001B3UL; }
            return h._h;
        }
    }
}
