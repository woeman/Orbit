namespace Orbit.Sim
{
    /// <summary>Deterministic trigonometry and geometry in fixed point. Angles are degrees.</summary>
    public static class FixMath
    {
        private static readonly long FullTurnRaw = 360L * Fix.OneRaw;

        /// <summary>Sine of degrees: fold to [0, 90], then Taylor series to x^19.</summary>
        public static Fix SinDeg(Fix deg)
        {
            long d = deg.Raw % FullTurnRaw;
            if (d < 0) d += FullTurnRaw;
            Fix a = Fix.FromRaw(d);
            bool negate = false;
            Fix f180 = 180, f90 = 90;
            if (a > f180) { a -= f180; negate = true; }
            if (a > f90) a = f180 - a;
            Fix x = a * Fix.Deg2Rad, x2 = x * x, t = x, s = x;
            for (int n = 1; n <= 9; n++)
            {
                t = -(t * x2) / ((2 * n) * (2 * n + 1));
                s += t;
            }
            return negate ? -s : s;
        }

        public static Fix CosDeg(Fix deg) => SinDeg(deg + 90);

        /// <summary>atan2 in degrees, in (-180, 180].</summary>
        public static Fix Atan2Deg(Fix y, Fix x)
        {
            if (x == Fix.Zero && y == Fix.Zero) return Fix.Zero;
            Fix ay = Fix.Abs(y), ax = Fix.Abs(x);
            bool swap = ay > ax;
            Fix z = swap ? ax / ay : ay / ax;                 // 0..1
            // Halve the angle twice: atan(z) = 2 atan(z / (1 + sqrt(1 + z^2))).
            for (int i = 0; i < 2; i++) z = z / (Fix.One + Fix.Sqrt(Fix.One + z * z));
            Fix z2 = z * z, term = z, sum = z;                // |z| <= tan(pi/16) ~ 0.199
            for (int n = 1; n <= 8; n++)
            {
                term = -(term * z2);
                sum += term / (2 * n + 1);
            }
            Fix ang = sum * 4;
            if (swap) ang = Fix.HalfPi - ang;
            if (x < Fix.Zero) ang = Fix.Pi - ang;
            if (y < Fix.Zero) ang = -ang;
            return ang * Fix.Rad2Deg;
        }

        /// <summary>Point at longitude, latitude (degrees) and radius around the origin.</summary>
        public static FixVec3 Sph(Fix lonDeg, Fix latDeg, Fix r)
        {
            Fix cl = CosDeg(latDeg);
            return new FixVec3(r * cl * CosDeg(lonDeg), r * SinDeg(latDeg), r * cl * SinDeg(lonDeg));
        }

        /// <summary>Longitude of a point in degrees, (-180, 180].</summary>
        public static Fix LongitudeOf(FixVec3 p) => Atan2Deg(p.Z, p.X);

        /// <summary>Latitude of a point in degrees, [-90, 90].</summary>
        public static Fix LatitudeOf(FixVec3 p) => Atan2Deg(p.Y, Fix.Sqrt(p.X * p.X + p.Z * p.Z));

        /// <summary>Does the segment a-b pass through the sphere at c with radius rad?</summary>
        public static bool SegHitsSphere(FixVec3 a, FixVec3 b, FixVec3 c, Fix rad)
        {
            FixVec3 d = b - a, f = a - c;
            Fix dd = FixVec3.Dot(d, d);
            Fix r2 = rad * rad;
            if (dd.Raw < 1024) return FixVec3.Dot(f, f) < r2;
            Fix t = -FixVec3.Dot(f, d) / dd;
            t = Fix.Clamp(t, Fix.Zero, Fix.One);
            FixVec3 p = f + d * t;
            return FixVec3.Dot(p, p) < r2;
        }
    }
}
