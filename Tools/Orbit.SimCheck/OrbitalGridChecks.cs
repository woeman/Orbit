using System;
using System.Collections.Generic;
using Orbit.Sim;
using Orbit.Sim.Battle;

namespace Orbit.SimCheck
{
    internal static class OrbitalGridChecks
    {
        private static void Require(bool value, string message) { if (!value) throw new Exception(message); }

        public static void Run(Action<string, Action> check)
        {
            check("orbital cage: four stable decks, 168 unique stations, eight exact crowns", () =>
            {
                Require((byte)Deck.Sub == 0 && (byte)Deck.Ecliptic == 1 && (byte)Deck.High == 2 && (byte)Deck.Far == 3, "enum values changed");
                int[] expected = { 16, 24, 34, 48 };
                var all = new HashSet<long>();
                foreach (var deck in StagingGrid.Decks)
                {
                    Require(BattleTuning.DeckRadius(deck) == (Fix)expected[(int)deck], "wrong radius");
                    var points = new HashSet<FixVec3>(); int count = 0, poles = 0;
                    foreach (var station in StagingGrid.Stations(deck))
                    {
                        Require(StagingGrid.IsValid(station), "generated invalid station");
                        Require(all.Add(StagingGrid.Key(station)), "duplicate station identity");
                        Require(points.Add(station.Position), "duplicate position");
                        Require(Fix.Abs(station.Position.Length - BattleTuning.DeckRadius(deck)) < Fix.Ratio(1, 100000), "station off shell");
                        if (station.IsPole)
                        {
                            poles++;
                            Require(station.Lon == 0 && station.Position.X == Fix.Zero && station.Position.Z == Fix.Zero, "pole not exact/canonical");
                        }
                        count++;
                    }
                    Require(count == 42 && poles == 2, "not 40 ordinary plus two crowns");
                }
                Require(all.Count == 168, "wrong total");
            });

            check("staging validation rejects duplicate crowns, pole aliases and invalid decks", () =>
            {
                var setup = EnceladusScenario.DefaultSetup(19);
                setup.Ships[0] = new ShipEntry("A", HullClass.TapeHull, new Station(315, 90, Deck.Far, ShipOrder.Hold));
                Require(EnceladusScenario.Validate(setup).Count == 0, "canonical crown rejected");
                setup.Ships[1] = new ShipEntry("B", HullClass.TapeHull, new Station(45, 90, Deck.Far, ShipOrder.Hold));
                Require(EnceladusScenario.Validate(setup).Count > 0, "duplicate crown accepted");
                Station alias = new Station(0, -90, Deck.Sub, ShipOrder.Hold); alias.Lon = 45;
                Require(!StagingGrid.IsValid(alias), "malformed serialized pole accepted");
                Require(!StagingGrid.IsValid(new Station(0, 0, (Deck)255, ShipOrder.Hold)), "invalid deck accepted");
                bool threw = false;
                try { BattleTuning.DeckRadius((Deck)255); } catch (ArgumentOutOfRangeException) { threw = true; }
                Require(threw, "invalid deck silently mapped to High");
            });

            check("both polar flank paths clear the moon from every station and finish on Far", () =>
            {
                foreach (var deck in StagingGrid.Decks)
                    foreach (var station in StagingGrid.Stations(deck))
                        foreach (var order in new[] { ShipOrder.FlankNorth, ShipOrder.FlankSouth })
                            CheckRoute(station.Position, order);
                foreach (var start in new[] { FixMath.Sph(13, -81, 11), FixMath.Sph(-159, 12, 42), FixMath.Sph(67, 76, 53) })
                    foreach (var order in new[] { ShipOrder.FlankNorth, ShipOrder.FlankSouth }) CheckRoute(start, order);
            });

            check("moon occlusion is symmetric and independent of altitude labels", () =>
            {
                var a = new Station(0, 0, Deck.Far, ShipOrder.Hold).Position;
                var b = new Station(180, 0, Deck.Far, ShipOrder.Hold).Position;
                Require(!BattleSim.LinkClear(a, b) && !BattleSim.LinkClear(b, a), "diameter ray visible");
                var pole = new Station(0, 90, Deck.Far, ShipOrder.Hold).Position;
                Require(BattleSim.LinkClear(a, pole) && BattleSim.LinkClear(pole, b), "clear pole legs blocked");
                var low = new FixVec3(-24, 10, 0); var high = new FixVec3(24, 10, 0);
                Require(!BattleSim.LinkClear(low, high), "near limb ray bypassed LosR");
                Require(BattleSim.LinkClear(new FixVec3(-24, 11, 0), new FixVec3(24, 11, 0)), "above-limb ray blocked");
            });

            check("first resume locks staging even when paused before the first fixed tick", () =>
            {
                var clock = new SimClock(); clock.SetSpeed(0);
                Require(!clock.HasStarted, "new paused clock already locked");
                clock.SetSpeed(1); clock.SetSpeed(0);
                Require(clock.HasStarted && clock.Advance(.001) == 0, "rapid resume/pause reopened staging");
                var fresh = new SimClock(); fresh.SetSpeed(0);
                Require(!fresh.HasStarted, "new battle did not reset lifecycle");
            });

            check("paused optical-link preview reflects moon occlusion before tick zero", () =>
            {
                BattleSim At(int lon)
                {
                    var setup = EnceladusScenario.DefaultSetup(19);
                    int optical = setup.Ships.FindIndex(s => s.Class == HullClass.OpticalLink);
                    setup.Ships[optical] = new ShipEntry("OL-1", HullClass.OpticalLink, new Station(lon, 0, Deck.High, ShipOrder.Hold));
                    return new BattleSim(setup);
                }
                var blocked = At(180); var clear = At(0);
                int index = blocked.Ships.FindIndex(s => s.Class == HullClass.OpticalLink);
                Require(blocked.StepIndex == 0 && !blocked.IsOpticalLinkClear(index), "far-side staged ship claims clear link");
                Require(clear.StepIndex == 0 && clear.IsOpticalLinkClear(index), "same-side staged ship claims blocked link");
                Require(blocked.Events.Count == 0, "preview advanced simulation");
            });

            check("paused crown/Far formation orders resume and replay at the same tick", () =>
            {
                BattleSetup Setup()
                {
                    var s = EnceladusScenario.DefaultSetup(19);
                    s.Ships[1] = new ShipEntry("TH-2", HullClass.TapeHull, new Station(0, 90, Deck.High, ShipOrder.Hold));
                    s.Ships[2] = new ShipEntry("TH-3", HullClass.TapeHull, new Station(0, -90, Deck.Far, ShipOrder.Hold));
                    return s;
                }
                var live = new BattleSim(Setup()); var clock = new SimClock(); clock.SetSpeed(0);
                Require(live.Issue(1, ShipOrder.FlankSouth), "order refused");
                var before = live.Ships[1].Position;
                for (int f = 0; f < 600; f++) Require(clock.Advance(1.0 / 60) == 0, "paused advance");
                Require(live.StepIndex == 0 && live.Ships[1].Position.Equals(before) && live.AppliedCommands.Count == 0, "pause mutated sim");
                clock.TogglePause();
                while (!live.Finished)
                {
                    int ticks = clock.Advance(.05);
                    for (int t = 0; t < ticks && !live.Finished; t++) live.Step();
                }
                Require(live.AppliedCommands.Count == 1 && live.AppliedCommands[0].Step == 0, "paused order stamp drifted");
                var replay = new BattleSim(Setup());
                foreach (var command in live.AppliedCommands) replay.Enqueue(command);
                Require(replay.RunToEnd().Hash == live.Outcome.Hash, "replay differs");
            });
        }

        private static void CheckRoute(FixVec3 start, ShipOrder order)
        {
            var route = StagingGrid.Route(start, order);
            Require(route[0].Equals(start), "route moved starting point");
            bool crossed = false;
            for (int i = 0; i < route.Length; i++)
            {
                var p = route[i];
                if (p.X == Fix.Zero && p.Z == Fix.Zero && (order == ShipOrder.FlankNorth ? p.Y > Fix.Zero : p.Y < Fix.Zero)) crossed = true;
                if (i > 0) Require(!FixMath.SegHitsSphere(route[i - 1], p, FixVec3.Zero, BattleTuning.MoonR + 1 - Fix.Ratio(1, 100000)), "route cuts through moon keep-out");
            }
            Require(crossed, "route missed requested crown");
            Require(Fix.Abs(route[route.Length - 1].Length - 48) < Fix.Ratio(1, 100000), "route did not end on Far");
        }
    }
}
