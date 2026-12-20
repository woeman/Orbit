using System;
using System.Collections.Generic;

namespace Orbit.Sim.Battle
{
    /// <summary>
    /// One orbital battle, stepped one 20 Hz tick at a time so it can run live
    /// under the real-time-with-pause clock. Ported from runBattle() in
    /// prototypes/claude-two-cycle/sim.js, with one change: orders are no
    /// longer locked at Engage. The player may pause and re-order any ship;
    /// each order is a <see cref="BattleCommand"/> stamped with its tick, so a
    /// battle is fully reproduced by (setup, commands).
    ///
    /// Step order, as in the prototype: sense, link, hive observation, then
    /// move, fire, bite and escape.
    /// </summary>
    public sealed class BattleSim
    {
        public sealed class Ship
        {
            public string Id;
            public HullClass Class;
            public ShipSpec Spec;
            public FixVec3 Position, PrevPosition, Velocity;
            public Fix Hp;
            public bool Dead, Linked = true;
            public ShipOrder Order;
            internal FixVec3[] Route;
            internal int Waypoint;
            internal FixVec3 Home, LastThrust;
            internal Fix Cooldown;
            internal int LinkLostStep = -1;

            /// <summary>Waypoints the ship is following (for drawing its planned path).</summary>
            public IReadOnlyList<FixVec3> PlannedRoute => Route;
        }

        private sealed class Tick
        {
            public FixVec3 Pos, PrevPos, Vel;
            public Fix Hp, Observed;
            public TickPhase Phase;
            public FixVec3[] Route; public int RouteAt;
            public bool Dead, Escaped, Contact;
            public int LastSeenStep = -1; public FixVec3 LastSeenPos;
            public int BuoyStep = -1; public FixVec3 BuoyFix;
            public string RouteName;
        }

        private static readonly string[] RouteNames = { "east swing", "west swing", "north pole", "south pole" };
        private static readonly Fix WaypointReach = 3, TickWaypointReach = 4, ArriveK = Fix.Ratio(8, 10), FleeArriveK = 5;
        private static readonly Fix ExposureFalloff = 45, NoiseWeight = Fix.Ratio(3, 10), CandidateR = 40;
        private static readonly Fix ShipVelCap = Fix.Ratio(14, 10), TickVelCap = Fix.Ratio(12, 10);
        private static readonly Fix HitBase = Fix.Ratio(75, 100), HitFalloff = Fix.Ratio(40, 100), ChaseStandoff = Fix.Ratio(6, 10);
        private const int BuoyFreshSteps = 4 * BattleTuning.Hz, MirrorGraceSteps = 5 * BattleTuning.Hz;

        public readonly BattleSetup Setup;
        public readonly List<Ship> Ships = new List<Ship>();
        private readonly Tick[] _ticks;
        private readonly SimRng _rng;
        private readonly Ship _relay;
        private readonly List<BattleCommand> _pending = new List<BattleCommand>();
        private readonly List<BattleCommand> _applied = new List<BattleCommand>();
        private readonly List<int> _liveTicks = new List<int>(4);
        private readonly List<Ship> _liveShips = new List<Ship>(8);

        public readonly List<BattleEvent> Events = new List<BattleEvent>();
        public int StepIndex { get; private set; }
        public bool Finished { get; private set; }
        public BattleOutcome Outcome { get; private set; }
        public int TickCount => _ticks.Length;
        public FixVec3 DeductionEchoCentre { get; }
        public Fix DeductionEchoRadius { get; }
        public IReadOnlyList<BattleCommand> AppliedCommands => _applied;

        private int _kills, _escapes, _losses, _linkBreaks, _firstContactStep = -1;

        /// <summary>Cosmic Attention raised by this battle. Simulation-only: never shown to the player.</summary>
        internal Fix HiddenAttention { get; private set; }

        public BattleSim(BattleSetup setup)
        {
            var errs = EnceladusScenario.Validate(setup);
            if (errs.Count > 0) throw new ArgumentException(string.Join(" ", errs));
            Setup = setup;
            _rng = new SimRng(setup.Seed, "battle-c2");

            var hidden = EnceladusScenario.HiddenTicks(setup.Seed, out var echoCentre);
            DeductionEchoCentre = echoCentre;
            DeductionEchoRadius = setup.TickGaitModel ? BattleTuning.EchoRadius * Fix.Ratio(7, 10) : BattleTuning.EchoRadius;

            foreach (var e in setup.Ships)
            {
                var spec = BattleTuning.Spec(e.Class);
                var route = RouteFor(e.Station.Position, e.Station.Order);
                Ships.Add(new Ship
                {
                    Id = e.Id, Class = e.Class, Spec = spec, Hp = spec.Hp,
                    Position = route[0], PrevPosition = route[0], Order = e.Station.Order,
                    Route = route, Waypoint = 1, Home = route[route.Length - 1],
                });
            }
            _relay = Ships[setup.RelayIndex];

            _ticks = new Tick[hidden.Length];
            for (int i = 0; i < hidden.Length; i++)
            {
                bool pinged = setup.PingedTicks.Contains(i);
                _ticks[i] = new Tick
                {
                    Pos = hidden[i].Position, PrevPos = hidden[i].Position, Hp = BattleTuning.TickHp,
                    LastSeenStep = pinged ? 0 : -1, LastSeenPos = hidden[i].Position,
                };
                ChooseTickRoute(_ticks[i], hidden[i]);
            }
        }

        // Both sides flank: each Tick takes the approach least exposed to the hulls
        // it can read at the start, plus a fixed per-seed tie-break.
        private void ChooseTickRoute(Tick t, EnceladusScenario.HiddenTick h)
        {
            int lon = FixMath.LongitudeOf(t.Pos).RoundToInt();
            var cands = new[]
            {
                FixMath.Sph(lon + 70, 0, CandidateR), FixMath.Sph(lon - 70, 0, CandidateR),
                FixMath.Sph(lon, 65, CandidateR), FixMath.Sph(lon, -65, CandidateR),
            };
            int best = 0; Fix bestScore = Fix.FromRaw(long.MaxValue);
            for (int i = 0; i < 4; i++)
            {
                Fix exp = Fix.Zero;
                foreach (var sh in Ships)
                {
                    Fix d = Fix.Min(FixVec3.Distance(sh.Position, cands[i]), FixVec3.Distance(sh.Position, BattleTuning.Vantage));
                    exp += sh.Spec.Signature * Fix.Max(Fix.Zero, Fix.One - d / ExposureFalloff);
                }
                Fix score = exp + NoiseWeight * h.Noise(i);
                if (score < bestScore) { bestScore = score; best = i; }
            }
            t.Route = new[] { cands[best], BattleTuning.Vantage };
            t.RouteName = RouteNames[best];
        }

        private static FixVec3[] RouteFor(FixVec3 start, ShipOrder order) => StagingGrid.Route(start, order);

        public static bool LinkClear(FixVec3 a, FixVec3 b) => !FixMath.SegHitsSphere(a, b, FixVec3.Zero, BattleTuning.LosR);

        /// <summary>Current public link geometry, also truthful in paused staging before the first tick.</summary>
        public bool IsOpticalLinkClear(int shipIndex)
        {
            if (shipIndex < 0 || shipIndex >= Ships.Count) return false;
            var ship = Ships[shipIndex];
            return ship.Class == HullClass.OpticalLink && !ship.Dead && !_relay.Dead && LinkClear(ship.Position, _relay.Position);
        }

        // ------------------------------------------------------------ commands

        /// <summary>Queue an order. It applies at the start of the next tick that runs (or a later stamped tick).</summary>
        public bool Issue(int shipIndex, ShipOrder order)
        {
            if (Finished || shipIndex < 0 || shipIndex >= Ships.Count) return false;
            var sh = Ships[shipIndex];
            if (sh.Dead) return false;
            if (order == ShipOrder.Intercept && sh.Class != HullClass.OpticalLink) return false;
            _pending.Add(new BattleCommand(StepIndex, shipIndex, order));
            return true;
        }

        /// <summary>For replays: queue a recorded command at its original tick.</summary>
        public void Enqueue(BattleCommand c) => _pending.Add(c);

        private void ApplyCommands(int step)
        {
            for (int i = 0; i < _pending.Count; i++)
            {
                var c = _pending[i];
                if (c.Step > step) continue;
                _pending.RemoveAt(i--);
                var sh = Ships[c.ShipIndex];
                if (sh.Dead) continue;
                c.Step = step;
                _applied.Add(c);
                sh.Order = c.Order;
                sh.Route = RouteFor(sh.Position, c.Order);
                sh.Waypoint = 1;
                sh.Home = sh.Route[sh.Route.Length - 1];
                Log(step, BattleEventKind.Order, $"{sh.Id}: new order, {OrderName(c.Order)}.");
            }
        }

        public static string OrderName(ShipOrder o) =>
            o == ShipOrder.Hold ? "hold" : o == ShipOrder.FlankNorth ? "flank over the north pole"
            : o == ShipOrder.FlankSouth ? "flank under the south pole" : "intercept";

        private void Log(int step, BattleEventKind kind, string text) =>
            Events.Add(new BattleEvent { Step = step, Kind = kind, Text = text });

        // ----------------------------------------------------------- the tick

        private static FixVec3 Gravity(FixVec3 p)
        {
            Fix r = p.Length;
            if (r == Fix.Zero) return FixVec3.Zero;
            Fix rr = Fix.Max(r, BattleTuning.MoonR);
            return p * (-(BattleTuning.Gm / rr) / (rr * rr));
        }

        private static FixVec3 Steer(FixVec3 pos, FixVec3 vel, FixVec3 target, Fix maxSpeed, Fix accel, Fix arriveK)
        {
            FixVec3 to = target - pos;
            Fix d = to.Length;
            FixVec3 desired = to.Normalized * Fix.Min(maxSpeed, d * arriveK);
            FixVec3 a = (desired - vel) * 2 - Gravity(pos);   // cancel gravity so station-keeping holds
            return a.ClampLength(accel);
        }

        private static void KeepOut(ref FixVec3 pos, ref FixVec3 vel)
        {
            Fix minR = BattleTuning.MoonR + 1;
            if (pos.Length >= minR) return;
            FixVec3 n = pos.Normalized;
            pos = n * minR;
            Fix vn = FixVec3.Dot(vel, n);
            if (vn < Fix.Zero) vel -= n * vn;
        }

        private static bool Sees(FixVec3 a, FixVec3 b, Fix range) => FixVec3.Distance(a, b) <= range && LinkClear(a, b);

        /// <summary>Run one tick. Returns false once the battle is over.</summary>
        public bool Step()
        {
            if (Finished) return false;
            int step = StepIndex;
            Fix dt = BattleTuning.Dt;
            ApplyCommands(step);

            foreach (var sh in Ships) sh.PrevPosition = sh.Position;
            foreach (var k in _ticks) k.PrevPos = k.Pos;

            _liveTicks.Clear();
            for (int i = 0; i < _ticks.Length; i++) if (!_ticks[i].Dead && !_ticks[i].Escaped) _liveTicks.Add(i);
            _liveShips.Clear();
            foreach (var sh in Ships) if (!sh.Dead) _liveShips.Add(sh);

            // 1 Sense
            foreach (int i in _liveTicks)
            {
                var k = _ticks[i];
                bool contact = false;
                foreach (var sh in _liveShips) if (Sees(sh.Position, k.Pos, sh.Spec.Sensor)) { contact = true; break; }
                if (contact)
                {
                    if (k.LastSeenStep < 0 && _firstContactStep < 0)
                    {
                        _firstContactStep = step;
                        Log(step, BattleEventKind.Contact, $"Contact: Tick {EnceladusScenario.TickName(i)} on the {k.RouteName}.");
                    }
                    k.LastSeenStep = step; k.LastSeenPos = k.Pos; k.Contact = true;
                }
                else k.Contact = false;
                if (step % BattleTuning.BuoyEvery == 0 && LinkClear(BattleTuning.Buoy, k.Pos))
                {
                    FixVec3 dir = _rng.Direction();
                    k.BuoyFix = k.Pos + dir * _rng.Range(0, BattleTuning.BuoyNoise);
                    k.BuoyStep = step;
                }
            }

            // 2 Link
            foreach (var sh in _liveShips)
            {
                if (sh.Class != HullClass.OpticalLink) continue;
                bool ok = !_relay.Dead && LinkClear(sh.Position, _relay.Position);
                if (sh.Linked && !ok)
                {
                    _linkBreaks++; sh.LinkLostStep = step;
                    Log(step, BattleEventKind.Link, $"{sh.Id}: optical link to {_relay.Id} broken{(_relay.Dead ? " (relay lost)" : " behind Enceladus")}. Holding last heading.");
                }
                if (!sh.Linked && ok) Log(step, BattleEventKind.Link, $"{sh.Id}: optical link restored.");
                sh.Linked = ok;
            }

            // Hive observation
            foreach (int i in _liveTicks)
            {
                var k = _ticks[i];
                bool watching = FixVec3.Distance(k.Pos, BattleTuning.Dock) <= BattleTuning.TickSensor && LinkClear(k.Pos, BattleTuning.Dock);
                if (!watching)
                    foreach (var sh in _liveShips)
                        if (Sees(k.Pos, sh.Position, BattleTuning.TickSensor * sh.Spec.Signature)) { watching = true; break; }
                if (watching && k.Phase != TickPhase.Flee)
                {
                    k.Observed += dt;
                    if (k.Observed >= BattleTuning.TickObserveNeed)
                    {
                        k.Phase = TickPhase.Flee;
                        Log(step, BattleEventKind.Warn, $"Tick {EnceladusScenario.TickName(i)} has seen enough. It is running for the edge.");
                    }
                }
            }

            if (step >= BattleTuning.CapSteps || _liveTicks.Count == 0) { Finish(step); return false; }

            // 3 Decide + 4 Move
            foreach (var sh in _liveShips)
            {
                FixVec3 acc;
                if (sh.Class == HullClass.OpticalLink && !sh.Linked)
                {
                    bool grace = Setup.RelayMirrors && step - sh.LinkLostStep <= MirrorGraceSteps;
                    acc = grace ? sh.LastThrust : FixVec3.Zero;   // drift on last heading
                }
                else
                {
                    FixVec3 target;
                    if (sh.Waypoint < sh.Route.Length)
                    {
                        target = sh.Route[sh.Waypoint];
                        if (FixVec3.Distance(sh.Position, target) < WaypointReach) sh.Waypoint++;
                    }
                    else if (sh.Order == ShipOrder.Intercept
                             || ((sh.Order == ShipOrder.FlankNorth || sh.Order == ShipOrder.FlankSouth) && sh.Class == HullClass.OpticalLink))
                    {
                        // The OpticalLink improvises: chase what it, or the buoy through the link, can see.
                        bool found = false; FixVec3 best = FixVec3.Zero; Fix bd = Fix.FromRaw(long.MaxValue);
                        foreach (int i in _liveTicks)
                        {
                            var k = _ticks[i];
                            FixVec3 p;
                            if (k.Contact) p = k.Pos;
                            else if (k.BuoyStep >= 0 && step - k.BuoyStep < BuoyFreshSteps) p = k.BuoyFix;
                            else continue;
                            Fix d = FixVec3.Distance(sh.Position, p);
                            if (d < bd) { bd = d; best = p; found = true; }
                        }
                        target = found ? best + (sh.Position - best).Normalized * (sh.Spec.Range * ChaseStandoff) : sh.Home;
                    }
                    else target = sh.Home;
                    acc = Steer(sh.Position, sh.Velocity, target, sh.Spec.Speed, sh.Spec.Accel, ArriveK);
                    sh.LastThrust = acc;
                }
                sh.Velocity = (sh.Velocity + (acc + Gravity(sh.Position)) * dt).ClampLength(sh.Spec.Speed * ShipVelCap);
                sh.Position = sh.Position + sh.Velocity * dt;
                KeepOut(ref sh.Position, ref sh.Velocity);
            }
            foreach (int i in _liveTicks)
            {
                var k = _ticks[i];
                FixVec3 acc;
                if (k.Phase == TickPhase.Flee)
                {
                    FixVec3 outward = k.Pos.Normalized * (BattleTuning.EscapeR + 20);
                    acc = Steer(k.Pos, k.Vel, outward, BattleTuning.TickFleeSpeed, BattleTuning.TickAccel, FleeArriveK);
                }
                else
                {
                    if (k.RouteAt < k.Route.Length - 1 && FixVec3.Distance(k.Pos, k.Route[k.RouteAt]) < TickWaypointReach) k.RouteAt++;
                    acc = Steer(k.Pos, k.Vel, k.Route[k.RouteAt], BattleTuning.TickSpeed, BattleTuning.TickAccel, ArriveK);
                }
                k.Vel = (k.Vel + (acc + Gravity(k.Pos)) * dt).ClampLength(BattleTuning.TickFleeSpeed * TickVelCap);
                k.Pos = k.Pos + k.Vel * dt;
                KeepOut(ref k.Pos, ref k.Vel);
                if (k.Pos.Length > BattleTuning.EscapeR)
                {
                    k.Escaped = true; _escapes++;
                    Log(step, BattleEventKind.Escape, $"Tick {EnceladusScenario.TickName(i)} crossed the edge. Contact lost.");
                }
            }

            // 5 Fire: each hull only on what it sees itself; TapeHulls share nothing.
            foreach (var sh in _liveShips)
            {
                if (sh.Cooldown > Fix.Zero) { sh.Cooldown -= dt; continue; }
                int tgt = -1; Fix bd = Fix.FromRaw(long.MaxValue);
                for (int i = 0; i < _ticks.Length; i++)
                {
                    var k = _ticks[i];
                    if (k.Dead || k.Escaped) continue;
                    Fix d = FixVec3.Distance(sh.Position, k.Pos);
                    if (d <= sh.Spec.Range && LinkClear(sh.Position, k.Pos) && d < bd) { bd = d; tgt = i; }
                }
                if (tgt < 0) continue;
                sh.Cooldown = sh.Spec.Cooldown;
                Fix p = HitBase - HitFalloff * (bd / sh.Spec.Range);
                if (_rng.Next() < p)
                {
                    var k = _ticks[tgt];
                    k.Hp -= sh.Spec.Damage;
                    if (k.Hp <= Fix.Zero)
                    {
                        k.Dead = true; _kills++;
                        Log(step, BattleEventKind.Kill, $"Tick {EnceladusScenario.TickName(tgt)} destroyed by {sh.Id}. Husk recovered.");
                    }
                }
            }

            // Tick bite
            foreach (int i in _liveTicks)
            {
                var k = _ticks[i];
                if (k.Dead || k.Escaped) continue;
                foreach (var sh in _liveShips)
                {
                    if (sh.Dead) continue;
                    if (FixVec3.Distance(k.Pos, sh.Position) <= BattleTuning.TickBiteRange)
                    {
                        sh.Hp -= BattleTuning.TickBiteDps * dt;
                        if (sh.Hp <= Fix.Zero) { sh.Dead = true; _losses++; Log(step, BattleEventKind.Loss, $"{sh.Id} lost."); }
                    }
                }
            }

            StepIndex++;
            return true;
        }

        private void Finish(int step)
        {
            for (int i = 0; i < _ticks.Length; i++)
            {
                var k = _ticks[i];
                if (k.Dead || k.Escaped) continue;
                k.Escaped = true; _escapes++;
                Log(step, BattleEventKind.Escape, $"Battle cap reached. Tick {EnceladusScenario.TickName(i)} slipped away.");
            }
            Finished = true;

            string research = _kills > 0 ? "Xenobiology · Tick Gait Model"
                : _linkBreaks > 0 ? "Concealment · Relay Mirrors"
                : "Xenobiology · Echo Calibration";

            bool anyOptical = false;
            foreach (var sh in Ships) if (sh.Class == HullClass.OpticalLink) anyOptical = true;
            HiddenAttention = (anyOptical ? BattleTuning.AttOpticalDeployed : Fix.Zero) + BattleTuning.AttEscape * _escapes;

            var h = StableHash.Start();
            h.AddInt(step); h.AddInt(_kills); h.AddInt(_escapes); h.AddInt(_losses); h.AddInt(_linkBreaks);
            foreach (var sh in Ships) { h.Add(sh.Position); h.Add(sh.Hp); h.Add(sh.Dead); }
            foreach (var k in _ticks) { h.Add(k.Pos); h.Add(k.Dead); }

            var routes = new string[_ticks.Length];
            for (int i = 0; i < routes.Length; i++) routes[i] = $"{EnceladusScenario.TickName(i)} {_ticks[i].RouteName}";

            Outcome = new BattleOutcome
            {
                Steps = step, Kills = _kills, Escapes = _escapes, Losses = _losses, LinkBreaks = _linkBreaks,
                Salvage = _kills * BattleTuning.SalvagePerKill, ZeroTrace = _escapes == 0,
                Research = research, Hash = h.Value, TickRoutes = routes,
            };
        }

        // ------------------------------------------------------------ read model

        /// <summary>
        /// What the player may know about Tick i right now. The true position is
        /// given only while some hull holds contact; otherwise an echo or nothing.
        /// </summary>
        public TickView GetTickView(int i, out FixVec3 previousPosition)
        {
            var k = _ticks[i];
            previousPosition = k.PrevPos;
            int step = StepIndex;
            if (k.Dead) return new TickView { Visibility = TickVisibility.Destroyed };
            if (k.Escaped) return new TickView { Visibility = TickVisibility.Gone };
            if (k.Contact) return new TickView { Visibility = TickVisibility.Contact, Position = k.Pos, Fleeing = k.Phase == TickPhase.Flee };
            previousPosition = FixVec3.Zero;
            if (k.BuoyStep >= 0 && step - k.BuoyStep < BuoyFreshSteps)
                return new TickView { Visibility = TickVisibility.Echo, Position = k.BuoyFix, Radius = BattleTuning.BuoyNoise + 2 };
            if (k.LastSeenStep >= 0)
                return new TickView { Visibility = TickVisibility.Echo, Position = k.LastSeenPos, Radius = 8 + BattleTuning.Dt * (step - k.LastSeenStep) * 10 };
            return new TickView { Visibility = TickVisibility.Unknown };
        }

        /// <summary>Run to the end with no further input (headless checks, balance runs).</summary>
        public BattleOutcome RunToEnd()
        {
            while (Step()) { }
            return Outcome;
        }
    }
}
