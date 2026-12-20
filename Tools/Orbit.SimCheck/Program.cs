using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Reflection;
using Orbit.Sim;
using Orbit.Sim.Battle;

namespace Orbit.SimCheck
{
    /// <summary>
    /// Headless checks for Orbit.Sim. Mirrors prototypes/claude-two-cycle/test.mjs
    /// where the rules overlap, and adds the real-time-with-pause checks.
    /// Usage: dotnet run -c Release --project Tools/Orbit.SimCheck [-- --seeds 300]
    /// </summary>
    public static class Program
    {
        private static int _pass, _fail;

        private static void Check(string name, Action fn)
        {
            try { fn(); _pass++; Console.WriteLine($"ok   {name}"); }
            catch (Exception e) { _fail++; Console.WriteLine($"FAIL {name}: {e.Message}"); }
        }
        private static void Log(string s) => Console.WriteLine("     " + s);
        private static void Assert(bool c, string msg) { if (!c) throw new Exception(msg); }

        private const ulong Seed = 19;

        private static BattleSetup WithOl(ulong seed, ShipOrder order)
        {
            var s = EnceladusScenario.DefaultSetup(seed);
            int i = s.Ships.FindIndex(x => x.Id == "OL-1");
            s.Ships[i] = new ShipEntry("OL-1", HullClass.OpticalLink, new Station(90, 0, Deck.High, order));
            return s;
        }

        private static string Brief(BattleSim b)
        {
            var o = b.Outcome;
            return $"kills {o.Kills}, lost at edge {o.Escapes}, hulls lost {o.Losses}, link breaks {o.LinkBreaks}, " +
                   $"hive {string.Join(", ", o.TickRoutes)}, {(BattleTuning.Dt * o.Steps)}s, unlock {o.Research}, hash {o.Hash:x16}";
        }

        public static int Main(string[] args)
        {
            int seeds = 300;
            for (int i = 0; i < args.Length - 1; i++) if (args[i] == "--seeds") seeds = int.Parse(args[i + 1]);

            Check("fixed-point maths matches double maths", () =>
            {
                double worstSin = 0, worstAtan = 0, worstSqrt = 0;
                for (int d = -720; d <= 720; d++)
                {
                    Fix deg = Fix.FromInt(d) + Fix.Ratio(1, 3);
                    double e = Math.Abs(FixMath.SinDeg(deg).ToDouble() - Math.Sin(deg.ToDouble() * Math.PI / 180));
                    worstSin = Math.Max(worstSin, e);
                }
                var r = new SimRng(1, "maths");
                for (int i = 0; i < 20000; i++)
                {
                    Fix y = r.Range(-300, 300), x = r.Range(-300, 300);
                    double a = Math.Atan2(y.ToDouble(), x.ToDouble()) * 180 / Math.PI;
                    double e = Math.Abs(FixMath.Atan2Deg(y, x).ToDouble() - a);
                    worstAtan = Math.Max(worstAtan, Math.Min(e, 360 - e));
                    Fix q = r.Range(0, 200000);
                    worstSqrt = Math.Max(worstSqrt, Math.Abs(Fix.Sqrt(q).ToDouble() - Math.Sqrt(q.ToDouble())));
                }
                Fix p = Fix.Ratio(3, 4) * Fix.FromInt(-7) / Fix.Ratio(1, 8);
                Assert(p == Fix.FromInt(-42), "mul/div");
                Log($"worst error: sin {worstSin:e1}, atan2 {worstAtan:e1} deg, sqrt {worstSqrt:e1}");
                Assert(worstSin < 1e-8 && worstAtan < 1e-6 && worstSqrt < 1e-8, "error too large");
            });

            Check("default formation, seed 19 (JS prototype: 1 kill, 1 lost at the edge)", () =>
            {
                var b = new BattleSim(EnceladusScenario.DefaultSetup(Seed));
                b.RunToEnd();
                Log(Brief(b));
            });

            Check("same setup twice gives the same hash", () =>
            {
                var a = new BattleSim(WithOl(Seed, ShipOrder.FlankNorth)).RunToEnd();
                var b = new BattleSim(WithOl(Seed, ShipOrder.FlankNorth)).RunToEnd();
                Assert(a.Hash == b.Hash, "hash differs");
                Log($"hash {a.Hash:x16}");
            });

            Check("flank north vs south on one seed (JS: north catches both, south lets B go)", () =>
            {
                var n = new BattleSim(WithOl(Seed, ShipOrder.FlankNorth)); n.RunToEnd();
                var s = new BattleSim(WithOl(Seed, ShipOrder.FlankSouth)); s.RunToEnd();
                Log("north: " + Brief(n));
                Log("south: " + Brief(s));
            });

            Check("real time with pause: a mid-battle order changes the fight and replays exactly", () =>
            {
                // Live: run 3 s, "pause", order OL-1 to flank north, resume.
                var live = new BattleSim(EnceladusScenario.DefaultSetup(Seed));
                for (int i = 0; i < 60 && live.Step(); i++) { }
                Assert(live.Issue(live.Ships.FindIndex(x => x.Id == "OL-1"), ShipOrder.FlankNorth), "order refused");
                Assert(!live.Issue(0, ShipOrder.Intercept), "a TapeHull must refuse Intercept");
                live.RunToEnd();
                var untouched = new BattleSim(EnceladusScenario.DefaultSetup(Seed)).RunToEnd();
                // Replay: same setup plus the recorded command list.
                var replay = new BattleSim(EnceladusScenario.DefaultSetup(Seed));
                foreach (var c in live.AppliedCommands) replay.Enqueue(c);
                replay.RunToEnd();
                Log($"no order {untouched.Hash:x16} | order at 3 s {live.Outcome.Hash:x16} | replay {replay.Outcome.Hash:x16}");
                Log("with order: " + Brief(live));
                Assert(replay.Outcome.Hash == live.Outcome.Hash, "replay diverged");
                Assert(untouched.Hash != live.Outcome.Hash, "order had no effect");
            });

            Check("game speed does not change the result (1x at 60 fps vs 4x at 30 fps)", () =>
            {
                ulong Run(int speedIndex, double frameSeconds)
                {
                    var clock = new SimClock(BattleTuning.Hz);
                    clock.SetSpeed(speedIndex);
                    var b = new BattleSim(EnceladusScenario.DefaultSetup(Seed));
                    bool ordered = false;
                    while (!b.Finished)
                    {
                        int n = clock.Advance(frameSeconds);
                        for (int i = 0; i < n && !b.Finished; i++)
                        {
                            if (!ordered && b.StepIndex == 100) { b.Issue(1, ShipOrder.FlankSouth); ordered = true; }
                            b.Step();
                        }
                    }
                    return b.Outcome.Hash;
                }
                ulong a = Run(1, 1.0 / 60), c = Run(3, 1.0 / 30);
                Assert(a == c, "speed changed the outcome");
                var pc = new SimClock(); pc.SetSpeed(0);
                Assert(pc.Advance(1.0) == 0, "paused clock advanced");
                pc.TogglePause();
                Assert(pc.Advance(0.25) + pc.Advance(0.25) + pc.Advance(0.25) + pc.Advance(0.25) == 20, "1 s at 1x is not 20 ticks");
                Log($"both {a:x16}");
            });

            Check("the hive flanks: rotating one formation changes its routes", () =>
            {
                var seen = new HashSet<string>();
                foreach (int rot in new[] { 0, 90, 180, 270 })
                {
                    var s = EnceladusScenario.DefaultSetup(Seed);
                    for (int i = 0; i < s.Ships.Count; i++)
                    {
                        var e = s.Ships[i]; var st = e.Station; st.Lon = (st.Lon + rot) % 360; e.Station = st; s.Ships[i] = e;
                    }
                    var b = new BattleSim(s); b.RunToEnd();
                    seen.Add(string.Join(",", b.Outcome.TickRoutes));
                }
                Log($"{seen.Count} distinct route pairs from 4 rotations");
                Assert(seen.Count >= 2, "hive ignores the formation");
            });

            Check("the moon breaks optical links", () =>
            {
                var s = EnceladusScenario.DefaultSetup(Seed);
                int i = s.Ships.FindIndex(x => x.Id == "OL-1");
                s.Ships[i] = new ShipEntry("OL-1", HullClass.OpticalLink, new Station(180, 0, Deck.Sub, ShipOrder.Hold));
                var b = new BattleSim(s); b.RunToEnd();
                Assert(b.Outcome.LinkBreaks > 0, "no break logged");
            });

            Check("pole cells and the Far deck: valid stations, and a fight from them replays exactly", () =>
            {
                Assert(new Station(0, 90, Deck.Far, ShipOrder.Hold).IsValidCell, "north pole cell on Far rejected");
                Assert(new Station(0, -90, Deck.Sub, ShipOrder.Hold).IsValidCell, "south pole cell rejected");
                Assert(!new Station(45, 90, Deck.High, ShipOrder.Hold).IsValidCell, "a pole has one cell, at lon 0");
                Assert(!new Station(10, 0, Deck.High, ShipOrder.Hold).IsValidCell, "lon 10 accepted");
                Assert(BattleTuning.DeckRadius(Deck.Far) == 48, "Far deck is not 48 out");
                BattleSetup Pole()
                {
                    var s = EnceladusScenario.DefaultSetup(Seed);
                    int i = s.Ships.FindIndex(x => x.Id == "OL-1");
                    s.Ships[i] = new ShipEntry("OL-1", HullClass.OpticalLink, new Station(0, 90, Deck.Far, ShipOrder.FlankNorth));
                    int t = s.Ships.FindIndex(x => x.Id == "TH-2");
                    s.Ships[t] = new ShipEntry("TH-2", HullClass.TapeHull, new Station(0, -90, Deck.Far, ShipOrder.Hold));
                    return s;
                }
                var errs = EnceladusScenario.Validate(Pole());
                Assert(errs.Count == 0, string.Join("; ", errs));
                var a = new BattleSim(Pole()); a.RunToEnd();
                var b = new BattleSim(Pole()); b.RunToEnd();
                Assert(a.Outcome.Hash == b.Outcome.Hash, "pole setup is not deterministic");
                Log(Brief(a));
            });

            Check("hidden state stays hidden", () =>
            {
                // Words from docs/design/deduction-screen-spec.md §9 plus the prototype's list.
                var banned = new[] { "att", "attention", "awareness", "threatlevel", "danger", "risk", "discovery", "pressure", "hidden" };
                foreach (var t in typeof(BattleSim).Assembly.GetTypes().Where(t => t.IsPublic && t.Namespace != null && t.Namespace.StartsWith("Orbit.Sim")))
                    foreach (var m in t.GetMembers(BindingFlags.Public | BindingFlags.Instance | BindingFlags.Static))
                        Assert(!banned.Any(w => m.Name.ToLowerInvariant().Contains(w)), $"{t.Name}.{m.Name} is public");
                var b = new BattleSim(EnceladusScenario.DefaultSetup(Seed));
                int echoes = 0, contacts = 0;
                while (b.Step())
                    for (int k = 0; k < b.TickCount; k++)
                    {
                        var v = b.GetTickView(k, out _);
                        if (v.Visibility == TickVisibility.Echo) echoes++;
                        if (v.Visibility == TickVisibility.Contact) contacts++;
                    }
                Assert(b.HiddenAttention > Fix.Zero, "the sim still tracks attention internally");
                Log($"tick views over the fight: {contacts} contact, {echoes} echo; internal attention tracked");
            });

            Check($"aggregates over {seeds} seeds, OL-1 at 90°/Eq/High (JS yard: Hold 20%, Flank N 79%, Flank S 74%, Intercept 86%)", () =>
            {
                var orders = new[] { ShipOrder.Hold, ShipOrder.FlankNorth, ShipOrder.FlankSouth, ShipOrder.Intercept };
                int maxSteps = 0; long totalSteps = 0;
                var sw = Stopwatch.StartNew();
                var line = new List<string>();
                foreach (var o in orders)
                {
                    int zero = 0;
                    for (ulong sd = 1; sd <= (ulong)seeds; sd++)
                    {
                        var r = new BattleSim(WithOl(sd, o)).RunToEnd();
                        if (r.ZeroTrace) zero++;
                        maxSteps = Math.Max(maxSteps, r.Steps); totalSteps += r.Steps;
                    }
                    line.Add($"{BattleSim.OrderName(o)} {100 * zero / seeds}%");
                }
                sw.Stop();
                Log("zero trace: " + string.Join(" | ", line));
                Log($"longest battle {maxSteps} of {BattleTuning.CapSteps} steps; {sw.Elapsed.TotalMilliseconds * 1000 / totalSteps:0.0} µs per step on this machine");
                Assert(maxSteps <= BattleTuning.CapSteps, "cap exceeded");
            });

            Console.WriteLine($"\n{_pass} passed, {_fail} failed");
            return _fail == 0 ? 0 : 1;
        }
    }
}
