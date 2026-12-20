using System.Collections.Generic;

namespace Orbit.Sim.Battle
{
    public enum HullClass : byte { TapeHull, OpticalLink }
    // Persisted numeric values are stable for existing formations and replays.
    public enum Deck : byte { Sub = 0, Ecliptic = 1, High = 2, Far = 3 }
    public enum ShipOrder : byte { Hold, FlankNorth, FlankSouth, Intercept }
    public enum TickPhase : byte { Approach, Flee }

    /// <summary>What the player may know about a Tick at this moment. Never its true position unless in contact.</summary>
    public enum TickVisibility : byte { Unknown, Echo, Contact, Destroyed, Gone }

    public enum BattleEventKind : byte { Info, Contact, Link, Warn, Kill, Escape, Loss, Order }

    public sealed class ShipSpec
    {
        public Fix Hp, Speed, Accel, Range, Damage, Cooldown, Sensor, Signature;
    }

    /// <summary>
    /// First-pass numbers ported from prototypes/claude-two-cycle/sim.js. They
    /// move to BalanceDef / JSON once Gemini's tables land.
    /// </summary>
    public static class BattleTuning
    {
        public const int Hz = 20;
        public const int CapSeconds = 90;
        public const int CapSteps = Hz * CapSeconds;
        public static readonly Fix Dt = Fix.Ratio(1, Hz);

        public static readonly Fix MoonR = 10;
        public static readonly Fix LosR = Fix.Ratio(21, 2);   // 10.5
        public static readonly Fix Gm = 600;
        public static readonly Fix EscapeR = 110;
        public static readonly Fix StartR = 90;
        public static readonly int[] Lons = { 0, 45, 90, 135, 180, 225, 270, 315 };
        public static readonly int[] Lats = { -60, -30, 0, 30, 60 };
        public static readonly FixVec3 Buoy = new FixVec3(260, 0, 0);
        public const int BuoyEvery = 40;
        public static readonly Fix BuoyNoise = 10;
        public static readonly FixVec3 Dock = new FixVec3(0, -Fix.Ratio(21, 2), 0);
        public static readonly FixVec3 Vantage = new FixVec3(0, -36, 0);
        public static readonly Fix EchoRadius = 22;
        public const int SalvagePerKill = 2;

        // Internal Cosmic Attention costs (never shown to the player).
        internal static readonly Fix AttOpticalDeployed = 1;
        internal static readonly Fix AttEscape = 3;

        public static Fix DeckRadius(Deck d)
        {
            switch (d)
            {
                case Deck.Sub: return 16;
                case Deck.Ecliptic: return 24;
                case Deck.High: return 34;
                case Deck.Far: return 48;
                default: throw new System.ArgumentOutOfRangeException(nameof(d));
            }
        }

        public static readonly ShipSpec TapeHull = new ShipSpec
        {
            Hp = 6, Speed = 4, Accel = 3, Range = 22, Damage = 1, Cooldown = 2,
            Sensor = 30, Signature = Fix.Ratio(6, 10),
        };
        public static readonly ShipSpec OpticalLink = new ShipSpec
        {
            Hp = 4, Speed = 9, Accel = 8, Range = 20, Damage = 1, Cooldown = Fix.Ratio(12, 10),
            Sensor = 34, Signature = 1,
        };
        public static ShipSpec Spec(HullClass c) => c == HullClass.TapeHull ? TapeHull : OpticalLink;

        // Tick (scout parasite)
        public static readonly Fix TickHp = 2, TickSpeed = 10, TickFleeSpeed = 11, TickAccel = 9, TickSensor = 30;
        public static readonly Fix TickBiteRange = 5, TickBiteDps = Fix.Half, TickObserveNeed = 12;
    }

    /// <summary>Where a ship starts: a point on the staging lattice around the moon.</summary>
    public struct Station
    {
        public int Lon, Lat;
        public Deck Deck;
        public ShipOrder Order;

        public Station(int lon, int lat, Deck deck, ShipOrder order)
        {
            Lon = lat == 90 || lat == -90 ? 0 : lon;
            Lat = lat; Deck = deck; Order = order;
        }

        public bool IsPole => Lat == 90 || Lat == -90;
        public FixVec3 Position
        {
            get
            {
                Fix r = BattleTuning.DeckRadius(Deck);
                // One exact crown per pole, without fixed-trig residues or eight longitude aliases.
                return IsPole ? new FixVec3(0, Lat > 0 ? r : -r, 0) : FixMath.Sph(Lon, Lat, r);
            }
        }
    }

    public struct ShipEntry
    {
        public string Id;
        public HullClass Class;
        public Station Station;
        public ShipEntry(string id, HullClass c, Station s) { Id = id; Class = c; Station = s; }
    }

    /// <summary>Everything fixed before Engage. Hidden truth (Tick positions) stays inside the sim.</summary>
    public sealed class BattleSetup
    {
        public ulong Seed;
        public List<ShipEntry> Ships = new List<ShipEntry>();
        public int RelayIndex;                // a TapeHull that the OpticalLink beams to
        public bool RelayMirrors;             // research: OpticalLinks keep thrust 5 s after a break
        public bool TickGaitModel;            // research: tighter echo cloud
        public List<int> PingedTicks = new List<int>();
    }

    public struct BattleEvent
    {
        public int Step;
        public BattleEventKind Kind;
        public string Text;
        public Fix Seconds => BattleTuning.Dt * Step;
    }

    /// <summary>A player command, stamped with the tick it applies at. Saves and replays are lists of these.</summary>
    public struct BattleCommand
    {
        public int Step;
        public int ShipIndex;
        public ShipOrder Order;
        public BattleCommand(int step, int shipIndex, ShipOrder order) { Step = step; ShipIndex = shipIndex; Order = order; }
    }

    /// <summary>Public read model of one Tick for the view: an echo or a contact, never hidden truth.</summary>
    public struct TickView
    {
        public TickVisibility Visibility;
        public FixVec3 Position;     // contact: exact; echo: the echo centre
        public Fix Radius;           // echo radius
        public bool Fleeing;
    }

    public sealed class BattleOutcome
    {
        public int Steps;
        public int Kills, Escapes, Losses, LinkBreaks, Salvage;
        public bool ZeroTrace;
        public string Research;
        public ulong Hash;
        public string[] TickRoutes;
    }
}
