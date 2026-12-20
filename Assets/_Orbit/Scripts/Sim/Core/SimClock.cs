namespace Orbit.Sim
{
    /// <summary>
    /// Real time with pause. The sim advances in fixed ticks (20 a second at 1x);
    /// the player's speed setting only changes how many ticks run per real
    /// second, never the size of a tick, so 4x gives the same result as 1x.
    /// The view interpolates between the last two ticks with <see cref="Alpha"/>,
    /// so ships move smoothly at 60 or 120 fps while the sim stays at 20 Hz.
    ///
    /// Plain C#: the Unity GameLoop feeds it real elapsed time each frame.
    /// </summary>
    public sealed class SimClock
    {
        /// <summary>Speed multipliers. Index 0 is paused.</summary>
        public static readonly int[] Speeds = { 0, 1, 2, 4 };

        public readonly int TicksPerSecond;
        public readonly int MaxTicksPerFrame;
        private readonly long _tickMicros;
        private long _accMicros;

        public int SpeedIndex { get; private set; } = 1;
        public int LastSpeedIndex { get; private set; } = 1;
        public bool Paused => SpeedIndex == 0;
        /// <summary>Sticky until a new clock: resuming locks formation even before the first fixed tick.</summary>
        public bool HasStarted { get; private set; }
        public int Speed => Speeds[SpeedIndex];

        /// <summary>Fraction (0..1) of the way from the previous tick to the next, for the view.</summary>
        public float Alpha => Paused ? 1f : (float)_accMicros / _tickMicros;

        public SimClock(int ticksPerSecond = 20, int maxTicksPerFrame = 8)
        {
            TicksPerSecond = ticksPerSecond;
            MaxTicksPerFrame = maxTicksPerFrame;
            _tickMicros = 1000000L / ticksPerSecond;
        }

        public void SetSpeed(int index)
        {
            if (index < 0) index = 0;
            if (index >= Speeds.Length) index = Speeds.Length - 1;
            if (index != 0) { LastSpeedIndex = index; HasStarted = true; }
            SpeedIndex = index;
        }

        public void TogglePause() => SetSpeed(Paused ? LastSpeedIndex : 0);

        /// <summary>
        /// Add real elapsed seconds; returns how many sim ticks to run now.
        /// Caps the catch-up after a hitch (phone call, app switch) instead of
        /// spiralling, and drops the backlog it could not run.
        /// </summary>
        public int Advance(double realSeconds)
        {
            if (Paused || realSeconds <= 0) return 0;
            HasStarted = true;
            if (realSeconds > 0.25) realSeconds = 0.25;
            _accMicros += (long)(realSeconds * 1000000.0) * Speed;
            int n = (int)(_accMicros / _tickMicros);
            if (n > MaxTicksPerFrame) { n = MaxTicksPerFrame; _accMicros = 0; }
            else _accMicros -= n * _tickMicros;
            return n;
        }
    }
}
