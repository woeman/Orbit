using System;

namespace Orbit.Sim
{
    /// <summary>
    /// 3D vector in fixed point. Axes match the prototype and Unity: y is the
    /// polar axis, longitude 0 points to +x (Neptune-ward), longitude 180 to Saturn.
    /// </summary>
    [Serializable]
    public readonly struct FixVec3 : IEquatable<FixVec3>
    {
        public readonly Fix X, Y, Z;

        public FixVec3(Fix x, Fix y, Fix z) { X = x; Y = y; Z = z; }

        public static readonly FixVec3 Zero = new FixVec3(Fix.Zero, Fix.Zero, Fix.Zero);

        public static FixVec3 operator +(FixVec3 a, FixVec3 b) => new FixVec3(a.X + b.X, a.Y + b.Y, a.Z + b.Z);
        public static FixVec3 operator -(FixVec3 a, FixVec3 b) => new FixVec3(a.X - b.X, a.Y - b.Y, a.Z - b.Z);
        public static FixVec3 operator -(FixVec3 a) => new FixVec3(-a.X, -a.Y, -a.Z);
        public static FixVec3 operator *(FixVec3 a, Fix k) => new FixVec3(a.X * k, a.Y * k, a.Z * k);

        public static Fix Dot(FixVec3 a, FixVec3 b) => a.X * b.X + a.Y * b.Y + a.Z * b.Z;
        public Fix SqrLength => Dot(this, this);
        public Fix Length => Fix.Sqrt(SqrLength);
        public static Fix Distance(FixVec3 a, FixVec3 b) => (a - b).Length;

        private static readonly Fix NormEps = Fix.Ratio(1, 1000000);

        public FixVec3 Normalized
        {
            get
            {
                Fix l = Length;
                return l > NormEps ? new FixVec3(X / l, Y / l, Z / l) : Zero;
            }
        }

        public FixVec3 ClampLength(Fix max)
        {
            Fix l = Length;
            return l > max ? this * (max / l) : this;
        }

        public bool Equals(FixVec3 o) => X == o.X && Y == o.Y && Z == o.Z;
        public override bool Equals(object obj) => obj is FixVec3 v && Equals(v);
        public override int GetHashCode() => X.GetHashCode() ^ (Y.GetHashCode() * 397) ^ (Z.GetHashCode() * 7919);
        public override string ToString() => $"({X}, {Y}, {Z})";
    }
}
