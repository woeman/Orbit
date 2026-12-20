using System;
using System.Collections.Generic;

namespace Orbit.Sim.Battle
{
    /// <summary>
    /// Orbital latitude/longitude staging cage: 40 stations plus two unique
    /// crowns on each of four decks. It is not a movement or range grid.
    /// </summary>
    public static class StagingGrid
    {
        public const int StationsPerDeck = 42;
        public static readonly Deck[] Decks = { Deck.Sub, Deck.Ecliptic, Deck.High, Deck.Far };

        public static bool IsValid(Station s) =>
            (byte)s.Deck <= (byte)Deck.Far &&
            (s.IsPole ? s.Lon == 0 : Array.IndexOf(BattleTuning.Lons, s.Lon) >= 0 && Array.IndexOf(BattleTuning.Lats, s.Lat) >= 0);

        // Canonical identity deliberately excludes order. Malformed pole aliases still collide.
        public static long Key(Station s) => ((long)(s.IsPole ? 0 : s.Lon) << 20) ^ ((long)(s.Lat + 90) << 4) ^ (long)s.Deck;

        public static IEnumerable<Station> Stations(Deck deck)
        {
            if ((byte)deck > (byte)Deck.Far) throw new ArgumentOutOfRangeException(nameof(deck));
            foreach (int lat in BattleTuning.Lats)
                foreach (int lon in BattleTuning.Lons)
                    yield return new Station(lon, lat, deck, ShipOrder.Hold);
            yield return new Station(0, 90, deck, ShipOrder.Hold);
            yield return new Station(0, -90, deck, ShipOrder.Hold);
        }

        /// <summary>Shared fixed-point path for preview and simulation. Every chord clears the moon.</summary>
        public static FixVec3[] Route(FixVec3 start, ShipOrder order)
        {
            if (order != ShipOrder.FlankNorth && order != ShipOrder.FlankSouth) return new[] { start };
            var points = new List<FixVec3> { start };
            Fix lon = FixMath.LongitudeOf(start), lat = FixMath.LatitudeOf(start);
            Fix r = Fix.Max(start.Length, BattleTuning.DeckRadius(Deck.Sub));
            int pole = order == ShipOrder.FlankNorth ? 90 : -90;
            if (start.Length < r) points.Add(FixMath.Sph(lon, lat, r));
            Arc(points, lon, lat, pole, r);
            // Stage on the actual crown, then rise outward before crossing to the far side.
            Fix outer = Fix.Max(r, BattleTuning.DeckRadius(Deck.Far));
            if (outer > r) points.Add(new FixVec3(0, pole > 0 ? outer : -outer, 0));
            Arc(points, lon + 180, pole, lat, outer);
            FixVec3 destination = FixMath.Sph(lon + 180, lat, BattleTuning.DeckRadius(Deck.Far));
            if (!points[points.Count - 1].Equals(destination)) points.Add(destination);
            return points.ToArray();
        }

        private static void Arc(List<FixVec3> points, Fix lon, Fix fromLat, Fix toLat, Fix radius)
        {
            // <= 30-degree chords at r >= 16 stay well outside MoonR+1 (11).
            int steps = Math.Max(1, (Fix.Abs(toLat - fromLat) / 30).RoundToInt() + 1);
            for (int i = 1; i <= steps; i++)
            {
                Fix lat = fromLat + (toLat - fromLat) * Fix.Ratio(i, steps);
                FixVec3 p = lat == (Fix)90 || lat == (Fix)(-90)
                    ? new FixVec3(0, lat > Fix.Zero ? radius : -radius, 0)
                    : FixMath.Sph(lon, lat, radius);
                if (!points[points.Count - 1].Equals(p)) points.Add(p);
            }
        }
    }
}
