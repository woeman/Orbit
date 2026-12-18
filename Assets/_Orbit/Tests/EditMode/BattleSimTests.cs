using NUnit.Framework;
using Orbit.Sim;
using Orbit.Sim.Battle;

namespace Orbit.Tests
{
    /// <summary>
    /// Edit-mode copies of the core checks in Tools/Orbit.SimCheck, so the
    /// Unity Test Runner guards determinism too.
    /// </summary>
    public class BattleSimTests
    {
        private const ulong Seed = 19;

        [Test]
        public void SameSetupGivesSameHash()
        {
            var a = new BattleSim(EnceladusScenario.DefaultSetup(Seed)).RunToEnd();
            var b = new BattleSim(EnceladusScenario.DefaultSetup(Seed)).RunToEnd();
            Assert.AreEqual(a.Hash, b.Hash);
        }

        [Test]
        public void MidBattleOrderReplaysExactly()
        {
            var live = new BattleSim(EnceladusScenario.DefaultSetup(Seed));
            for (int i = 0; i < 60 && live.Step(); i++) { }
            Assert.IsTrue(live.Issue(live.Ships.FindIndex(x => x.Id == "OL-1"), ShipOrder.FlankNorth));
            live.RunToEnd();

            var replay = new BattleSim(EnceladusScenario.DefaultSetup(Seed));
            foreach (var c in live.AppliedCommands) replay.Enqueue(c);
            replay.RunToEnd();
            Assert.AreEqual(live.Outcome.Hash, replay.Outcome.Hash);
        }

        [Test]
        public void GameSpeedDoesNotChangeTheResult()
        {
            ulong Run(int speed, double frame)
            {
                var clock = new SimClock(BattleTuning.Hz);
                clock.SetSpeed(speed);
                var b = new BattleSim(EnceladusScenario.DefaultSetup(Seed));
                while (!b.Finished)
                {
                    int n = clock.Advance(frame);
                    for (int i = 0; i < n && !b.Finished; i++) b.Step();
                }
                return b.Outcome.Hash;
            }
            Assert.AreEqual(Run(1, 1.0 / 60), Run(3, 1.0 / 30));
        }

        [Test]
        public void PausedClockDoesNotAdvance()
        {
            var c = new SimClock();
            c.SetSpeed(0);
            Assert.AreEqual(0, c.Advance(1.0));
            c.TogglePause();
            Assert.AreEqual(20, c.Advance(0.25) + c.Advance(0.25) + c.Advance(0.25) + c.Advance(0.25));
        }

        [Test]
        public void FixedPointTrigIsAccurate()
        {
            for (int d = -720; d <= 720; d += 7)
                Assert.AreEqual(System.Math.Sin(d * System.Math.PI / 180), FixMath.SinDeg(d).ToDouble(), 1e-8);
            Assert.AreEqual(45.0, FixMath.Atan2Deg(1, 1).ToDouble(), 1e-6);
            Assert.AreEqual(-135.0, FixMath.Atan2Deg(-1, -1).ToDouble(), 1e-6);
        }
    }
}
