using System.Collections.Generic;
using NUnit.Framework;
using Orbit.Sim;
using Orbit.Sim.Battle;

namespace Orbit.Tests
{
    public class OrbitalStagingTests
    {
        [Test]
        public void CageHas168UniqueStationsAndExactCrowns()
        {
            var ids = new HashSet<long>();
            foreach (Deck deck in StagingGrid.Decks)
            {
                int count = 0, crowns = 0;
                foreach (Station station in StagingGrid.Stations(deck))
                {
                    Assert.IsTrue(StagingGrid.IsValid(station));
                    Assert.IsTrue(ids.Add(StagingGrid.Key(station)));
                    if (station.IsPole)
                    {
                        crowns++;
                        Assert.AreEqual(Fix.Zero, station.Position.X);
                        Assert.AreEqual(Fix.Zero, station.Position.Z);
                    }
                    count++;
                }
                Assert.AreEqual(42, count);
                Assert.AreEqual(2, crowns);
            }
            Assert.AreEqual(168, ids.Count);
            Assert.AreEqual(3, (int)Deck.Far);
            Assert.AreEqual((Fix)48, BattleTuning.DeckRadius(Deck.Far));
        }

        [Test]
        public void PolarFlanksHaveSafeChordsAndEndOnFar()
        {
            foreach (Deck deck in StagingGrid.Decks)
                foreach (Station station in StagingGrid.Stations(deck))
                    foreach (ShipOrder order in new[] { ShipOrder.FlankNorth, ShipOrder.FlankSouth })
                    {
                        var path = StagingGrid.Route(station.Position, order);
                        bool crown = false;
                        for (int i = 0; i < path.Length; i++)
                        {
                            var p = path[i];
                            if (p.X == Fix.Zero && p.Z == Fix.Zero && (order == ShipOrder.FlankNorth ? p.Y > Fix.Zero : p.Y < Fix.Zero)) crown = true;
                            if (i > 0) Assert.IsFalse(FixMath.SegHitsSphere(path[i - 1], p, FixVec3.Zero, BattleTuning.MoonR + 1));
                        }
                        Assert.IsTrue(crown, "Must pass the actual pole, not ±80 degrees");
                        Assert.AreEqual(48.0, path[path.Length - 1].Length.ToDouble(), 1e-5);
                    }
        }

        [Test]
        public void DuplicateCrownAndInvalidDeckAreRejected()
        {
            var setup = EnceladusScenario.DefaultSetup(19);
            setup.Ships[0] = new ShipEntry("A", HullClass.TapeHull, new Station(0, 90, Deck.Far, ShipOrder.Hold));
            Assert.IsEmpty(EnceladusScenario.Validate(setup));
            setup.Ships[1] = new ShipEntry("B", HullClass.TapeHull, new Station(315, 90, Deck.Far, ShipOrder.Hold));
            Assert.IsNotEmpty(EnceladusScenario.Validate(setup));
            Assert.IsFalse(StagingGrid.IsValid(new Station(0, 0, (Deck)255, ShipOrder.Hold)));
            Assert.Throws<System.ArgumentOutOfRangeException>(() => BattleTuning.DeckRadius((Deck)255));
        }

        [Test]
        public void ResumeThenImmediatePauseKeepsFormationLocked()
        {
            var clock = new SimClock(); clock.SetSpeed(0);
            Assert.IsFalse(clock.HasStarted);
            clock.SetSpeed(1); clock.SetSpeed(0);
            Assert.IsTrue(clock.HasStarted);
            Assert.AreEqual(0, clock.Advance(.001));
            var next = new SimClock(); next.SetSpeed(0);
            Assert.IsFalse(next.HasStarted);
        }

        [Test]
        public void LinkPreviewIsTruthfulBeforeFirstTick()
        {
            var setup = EnceladusScenario.DefaultSetup(19);
            int i = setup.Ships.FindIndex(s => s.Class == HullClass.OpticalLink);
            setup.Ships[i] = new ShipEntry("OL-1", HullClass.OpticalLink, new Station(180, 0, Deck.High, ShipOrder.Hold));
            var battle = new BattleSim(setup);
            Assert.IsFalse(battle.IsOpticalLinkClear(i));
            Assert.AreEqual(0, battle.StepIndex);
            Assert.IsEmpty(battle.Events);
        }

        [Test]
        public void MoonBlocksFarSideButCrownLegsAreClear()
        {
            var near = new Station(0, 0, Deck.Far, ShipOrder.Hold).Position;
            var far = new Station(180, 0, Deck.Far, ShipOrder.Hold).Position;
            var crown = new Station(0, 90, Deck.Far, ShipOrder.Hold).Position;
            Assert.IsFalse(BattleSim.LinkClear(near, far));
            Assert.IsTrue(BattleSim.LinkClear(near, crown));
            Assert.IsTrue(BattleSim.LinkClear(crown, far));
        }
    }
}
