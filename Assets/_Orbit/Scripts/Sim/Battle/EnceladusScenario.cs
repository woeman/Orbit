using System.Collections.Generic;

namespace Orbit.Sim.Battle
{
    /// <summary>
    /// The prototype's Cycle 2 fight: two Ticks inbound toward the Enceladus
    /// dock. Ported from makeSetup() and defaultOrders() in sim.js.
    /// </summary>
    public static class EnceladusScenario
    {
        internal struct HiddenTick
        {
            public FixVec3 Position;
            public Fix Noise0, Noise1, Noise2, Noise3;
            public Fix Noise(int i) => i == 0 ? Noise0 : i == 1 ? Noise1 : i == 2 ? Noise2 : Noise3;
        }

        internal static HiddenTick[] HiddenTicks(ulong seed, out FixVec3 echoCentre)
        {
            var r = new SimRng(seed, "setup-c2");
            Fix lonC = r.Range(-60, 60), latC = r.Range(-35, 35);
            FixVec3 centre = FixMath.Sph(lonC, latC, BattleTuning.StartR);
            var ticks = new HiddenTick[2];
            for (int i = 0; i < 2; i++)
            {
                FixVec3 off = r.Direction() * r.Range(4, 14);
                ticks[i] = new HiddenTick
                {
                    Position = centre + off,
                    Noise0 = r.Next(), Noise1 = r.Next(), Noise2 = r.Next(), Noise3 = r.Next(),
                };
            }
            echoCentre = centre + r.Direction() * r.Range(0, 8);
            return ticks;
        }

        public static string TickName(int i) => i == 0 ? "A" : "B";

        /// <summary>The prototype's default formation for the five-hull roster (yard opening).</summary>
        public static BattleSetup DefaultSetup(ulong seed, bool includeTh4 = true)
        {
            var s = new BattleSetup { Seed = seed, RelayIndex = 0 };
            s.Ships.Add(new ShipEntry("TH-1", HullClass.TapeHull, new Station(0, 0, Deck.Ecliptic, ShipOrder.Hold)));
            s.Ships.Add(new ShipEntry("TH-2", HullClass.TapeHull, new Station(45, -30, Deck.Sub, ShipOrder.Hold)));
            s.Ships.Add(new ShipEntry("TH-3", HullClass.TapeHull, new Station(315, -30, Deck.Sub, ShipOrder.Hold)));
            if (includeTh4)
                s.Ships.Add(new ShipEntry("TH-4", HullClass.TapeHull, new Station(0, -60, Deck.Sub, ShipOrder.Hold)));
            s.Ships.Add(new ShipEntry("OL-1", HullClass.OpticalLink, new Station(0, 30, Deck.High, ShipOrder.Intercept)));
            return s;
        }

        public static List<string> Validate(BattleSetup s)
        {
            var errs = new List<string>();
            if (s.RelayIndex < 0 || s.RelayIndex >= s.Ships.Count || s.Ships[s.RelayIndex].Class != HullClass.TapeHull)
                errs.Add("Pick a TapeHull as the optical relay.");
            var seen = new HashSet<long>();
            foreach (var sh in s.Ships)
            {
                var st = sh.Station;
                if (System.Array.IndexOf(BattleTuning.Lons, st.Lon) < 0 || System.Array.IndexOf(BattleTuning.Lats, st.Lat) < 0)
                    errs.Add($"{sh.Id} is off the staging lattice.");
                long key = ((long)st.Lon << 20) ^ ((long)(st.Lat + 90) << 4) ^ (long)st.Deck;
                if (!seen.Add(key)) errs.Add($"Two ships share the station of {sh.Id}.");
                if (st.Order == ShipOrder.Intercept && sh.Class != HullClass.OpticalLink)
                    errs.Add($"{sh.Id} cannot take order Intercept.");
            }
            return errs;
        }
    }
}
