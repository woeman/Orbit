#!/usr/bin/env python3
"""The hunter's fleet as cold iron machines: nine GLB hulls, modelled and baked in Blender.

Will's ruling, 25 Dec 2026: the hunter is separate from the hive. Nothing here may
look alive: no bone, horns, ribs, sinew, eyes or skin. Cathedral, bell, foundry and
battleship; near-black riveted plate, cold steel edges, crimson light in the seams.

  pip install bpy
  python3 build_hunter.py [name ...]        writes ../<name>-hunter.glb

Game axes throughout: +Z bow, +Y top, +X starboard, origin at the hull centre.
Mounting points come from HULL_SPECS in build_hulls.py. One mesh, one material and
one draw call per ship; colour and glow are baked to JPEG so the page stays small.
"""
import math
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
OUT = HERE.parent
sys.path.insert(0, str(HERE))
from build_hulls import HULL_SPECS  # noqa: E402

PLATE, DARK, GLOW, STEEL = 0, 1, 2, 3
TAU = math.tau


class Yard:
    """Collects convex-ish solids that overlap. Faces keep a material index."""

    def __init__(self):
        self.v, self.f, self.m, self.smooth, self.jets = [], [], [], [], []
        self.xf = Matrix.Identity(4)

    def add(self, verts, faces, mat, smooth=False):
        b = len(self.v)
        self.v += [self.xf @ Vector(p) for p in verts]
        flip = self.xf.determinant() < 0
        for f in faces:
            f = [b + i for i in f]
            self.f.append(f[::-1] if flip else f)
            self.m.append(mat)
            self.smooth.append(smooth)

    # Run a drawing twice, the second time mirrored across the keel line.
    def both(self, fn):
        keep = self.xf.copy()
        fn()
        self.xf = keep @ Matrix.Diagonal((-1, 1, 1, 1))
        fn()
        self.xf = keep

    def at(self, m, fn):
        keep = self.xf.copy()
        self.xf = keep @ m
        fn()
        self.xf = keep

    def loft(self, rings, mat=PLATE, caps=(True, True), smooth=False):
        n = len(rings[0])
        verts = [p for r in rings for p in r]
        faces = []
        for k in range(len(rings) - 1):
            for i in range(n):
                j = (i + 1) % n
                faces.append([k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i])
        if caps[0]:
            faces.append(list(range(n))[::-1])
        if caps[1]:
            faces.append([(len(rings) - 1) * n + i for i in range(n)])
        self.add(verts, faces, mat, smooth)

    # Hull body along Z. Each station: (z, half width, top, bottom, chamfer 0..1).
    def hull(self, st, mat=PLATE, x=0):
        rings = []
        for z, w, t, b, c in st:
            cx, ct, cb = w * c, (t - b) * 0.5 * c, (t - b) * 0.5 * c
            rings.append([(x + w, b + cb, z), (x + w, t - ct, z), (x + w - cx, t, z), (x - w + cx, t, z),
                          (x - w, t - ct, z), (x - w, b + cb, z), (x - w + cx, b, z), (x + w - cx, b, z)])
        self.loft(rings, mat)

    # Upright block with a smaller top. Centre of the base is (x, y, z).
    def block(self, x, y, z, w, h, d, top=1.0, mat=PLATE, topd=None):
        td = top if topd is None else topd
        r = lambda yy, a, b: [(x - a, yy, z + b), (x + a, yy, z + b), (x + a, yy, z - b), (x - a, yy, z - b)]
        self.loft([r(y, w / 2, d / 2), r(y + h, w / 2 * top, d / 2 * td)], mat)

    # Stepped iron spire.
    def spire(self, x, y, z, h, r, n=4, mat=PLATE, steps=True):
        def ring(yy, rr):
            return [(x + rr * math.cos(TAU * (i + 0.5) / n), yy, z - rr * math.sin(TAU * (i + 0.5) / n)) for i in range(n)]
        prof = [(0, 1), (0.34, 0.92), (0.36, 1.22), (0.42, 1.22), (0.44, 0.7), (1, 0.03)] if steps else [(0, 1), (1, 0.03)]
        self.loft([ring(y + h * a, r * b) for a, b in prof], mat)

    def tube(self, p0, p1, r0, r1=None, n=8, mat=PLATE, caps=(True, True), smooth=True):
        p0, p1 = Vector(p0), Vector(p1)
        r1 = r0 if r1 is None else r1
        d = (p1 - p0).normalized()
        u = d.cross(Vector((0, 1, 0)) if abs(d.y) < 0.9 else Vector((1, 0, 0))).normalized()
        w = d.cross(u)
        ring = lambda p, r: [p + (u * math.cos(TAU * (i + .5) / n) + w * math.sin(TAU * (i + .5) / n)) * r for i in range(n)]
        self.loft([ring(p0, r0), ring(p1, r1)], mat, caps, smooth and n > 5)

    # Turned shape round an upright axis: profile of (radius, y).
    def lathe(self, prof, x=0, z=0, n=20, mat=PLATE, caps=(False, False), smooth=True):
        self.loft([[(x + r * math.cos(TAU * i / n), y, z - r * math.sin(TAU * i / n)) for i in range(n)] for r, y in prof], mat, caps, smooth)

    # Flat plate cut to an outline, thickness across X (axis 'x') or Y (axis 'y').
    def cut(self, pts, at, thick, axis='x', mat=PLATE):
        a = sum(pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1] for i in range(len(pts)))
        if axis == 'x':   # pts are (z, y)
            pts = pts if a < 0 else pts[::-1]
            mk = lambda o: [(o, y, z) for z, y in pts]
        else:             # pts are (x, z)
            pts = pts if a < 0 else pts[::-1]
            mk = lambda o: [(x, o, z) for x, z in pts]
        self.loft([mk(at - thick / 2), mk(at + thick / 2)], mat)

    # A thin line of light, or a rail.
    def bar(self, p0, p1, r, mat=GLOW):
        self.tube(p0, p1, r, r, 4, mat, smooth=False)

    # Square engine bell with a hot throat.
    def engine(self, x, y, z, r, l, n=8):
        self.jets.append((self.xf @ Vector((x, y, z)), r))
        self.tube((x, y, z + l), (x, y, z), r * 0.72, r, n, DARK, (True, False))
        self.tube((x, y, z), (x, y, z + l * 0.5), r * 0.86, r * 0.6, n, DARK, (False, False))
        self.tube((x, y, z + l * 0.45), (x, y, z + l * 0.4), r * 0.66, r * 0.66, n, GLOW)


def T(x=0, y=0, z=0):
    return Matrix.Translation((x, y, z))


def S(k):
    return Matrix.Diagonal((k, k, k, 1))


def R(deg, axis):
    return Matrix.Rotation(math.radians(deg), 4, axis)


# ------------------------------------------------------------------ the fleet

def corvette(y, detail=True):
    """A crossbow bolt: barbed head, thin shaft, square fletching."""
    y.hull([(-.40, .050, .055, -.050, .3), (-.10, .062, .068, -.055, .3), (.14, .058, .060, -.050, .3)])
    y.cut([(0, .47), (.175, .02), (.150, -.07), (.055, .02), (-.055, .02), (-.150, -.07), (-.175, .02)], .004, .034, 'y')
    y.hull([(.02, .060, .055, -.045, .5), (.20, .050, .062, -.045, .5), (.455, .006, .012, -.006, .5)])
    y.both(lambda: y.bar((.052, .026, .30), (.150, .026, .035), .006))
    y.cut([(-.46, .175), (-.33, .165), (-.10, .055), (-.40, .03)], 0, .022, 'x', STEEL)
    y.cut([(-.46, -.15), (-.34, -.14), (-.14, -.04), (-.40, -.03)], 0, .022, 'x', STEEL)
    y.both(lambda: y.cut([(.03, -.40), (.03, -.13), (.17, -.34), (.18, -.47)], 0, .022, 'y', STEEL))
    y.engine(0, 0, -.47, .062, .12)
    if detail:
        y.spire(0, .055, -.02, .13, .024, 4)
        y.both(lambda: y.bar((.063, .012, -.32), (.063, .012, -.02), .006))


def destroyer(y):
    """A headsman's axe: a tall iron blade for a bow, two engine slabs held off on buttresses."""
    y.hull([(-.56, .085, .10, -.09, .3), (-.20, .115, .125, -.11, .3), (.16, .10, .115, -.10, .3), (.40, .05, .09, -.09, .3)])
    # The blade.
    y.cut([(.64, .20), (.60, -.02), (.50, -.25), (.30, -.27), (.24, -.10), (.10, -.06), (.10, .08), (.30, .15), (.42, .23)], 0, .046, 'x', STEEL)
    y.cut([(.50, .13), (.47, -.15), (.31, -.17), (.28, .11)], 0, .074, 'x', PLATE)
    y.both(lambda: y.bar((.040, .10, .465), (.040, -.12, .44), .008))
    # Outrigger engines.
    def side():
        y.hull([(-.60, .050, .085, -.095, .3), (-.30, .060, .10, -.12, .3), (.02, .012, .03, -.03, .3)], x=.265)
        y.engine(.265, -.005, -.68, .058, .12)
        for z in (-.44, -.24):
            y.cut([(.08, z - .035), (.08, z + .05), (.25, z + .02), (.25, z - .035)], 0, .05, 'y', DARK)
        y.bar((.322, 0, -.52), (.322, 0, -.22), .008)
        y.spire(.265, .085, -.38, .16, .026)
        y.bar((.105, .06, -.10), (.09, .06, .20), .007)
    y.both(side)
    y.both(lambda: [y.block(.082, .105, z, .05, .022, d, .8) for z, d in ((-.44, .12), (-.02, .16))])
    # Keep and spire.
    y.block(0, .10, -.24, .13, .10, .26, .8)
    y.block(0, .19, -.27, .09, .07, .15, .8, DARK)
    y.spire(0, .24, -.28, .27, .036)
    for z in (-.05, .06):
        y.block(0, .11, z, .10, .035, .07, .7, DARK)
    y.engine(0, 0, -.70, .088, .16)
    y.both(lambda: y.block(.045, -.16, -.20, .03, .07, .30, 1, DARK))


def cruiser(y):
    """A cathedral laid along its keel: long nave, crossing arms, a tower where they meet."""
    y.hull([(-.60, .11, .09, -.10, .3), (-.12, .135, .11, -.12, .3), (.24, .115, .10, -.105, .3), (.56, .045, .06, -.06, .3), (.72, .008, .012, -.012, .3)])
    # Steep roof over the nave.
    y.loft([[(.105, .085, z), (0, .085 + h, z), (-.105, .085, z)] for z, h in ((-.58, .10), (.20, .10))] + [[(.03, .05, .56), (0, .085, .56), (-.03, .05, .56)]])
    def side():
        # Crossing arm with a gabled end.
        y.loft([[(x, -.075, -.02 - d), (x, .06, -.02 - d), (x, .06 + g, -.02), (x, .06, -.02 + d), (x, -.075, -.02 + d)][::-1] for x, d, g in ((.08, .11, .09), (.36, .10, .08))])
        y.cut([(.36, -.17), (.36, .13), (.42, .07), (.42, -.11)], -.005, .10, 'y', STEEL)
        y.bar((.424, -.005, -.09), (.424, -.005, .05), .010)
        y.spire(.355, .10, -.02, .26, .036)
        # Flying buttresses down the nave.
        for z in (-.48, -.33, .20, .34):
            o = .20 if z < 0 else .165
            y.block(o, -.085, z, .035, .13, .05, .8, DARK)
            y.spire(o, .035, z, .11, .022, 4, STEEL, False)
            y.cut([(.07, z - .014), (.07, z + .014), (o, z + .014), (o, z - .014)], .035, .022, 'y', DARK)
        y.bar((.118, .0, -.56), (.137, .0, -.16), .008)
        y.bar((.122, .0, .16), (.050, .0, .54), .008)
        y.engine(.085, 0, -.72, .066, .14)
    y.both(side)
    y.block(0, .10, -.02, .19, .15, .19, .86)
    y.block(0, .25, -.02, .125, .10, .125, .86, DARK)
    y.bar((0, .10, .078), (0, .24, .068), .012)
    y.spire(0, .33, -.02, .30, .060)
    y.block(0, -.20, -.10, .09, .10, .34, 1.4, DARK)


def battleship(y):
    """A fortress with a ram: broad armoured shield, forked bow, twin keeps."""
    y.hull([(-.74, .24, .10, -.13, .25), (-.50, .33, .14, -.17, .25), (.10, .36, .13, -.17, .25), (.44, .29, .10, -.13, .25), (.52, .22, .07, -.10, .25)])
    def side():
        # Fork of the ram.
        y.hull([(.30, .10, .11, -.15, .25), (.62, .085, .09, -.13, .25), (.90, .012, .01, -.07, .25)], STEEL, x=.215)
        y.bar((.135, -.01, .54), (.165, -.02, .80), .010)
        # Shoulder armour, stepped back like a roof.
        for i, z in enumerate((-.52, -.24, .04, .30)):
            w = (.115, .135, .125, .09)[i]
            y.cut([(.27, z - .12), (.27, z + .13), (.30 + w * .7, z + .08), (.30 + w, z - .13)], .035, .11, 'y', PLATE)
            y.bar((.31 + w * .82, .035, z - .10), (.31 + w * .70, .035, z + .03), .009)
        # Keep.
        y.block(.135, .12, -.40, .17, .17, .24, .86)
        y.block(.135, .29, -.40, .12, .12, .15, .86, DARK)
        y.bar((.135, .15, -.275), (.135, .28, -.288), .010)
        for sx in (-1, 1):
            y.spire(.135 + sx * .062, .28, -.30, .13, .020, 4, STEEL, False)
        y.spire(.135, .40, -.41, .21, .050)
        y.engine(.20, -.02, -.90, .085, .18)
        y.block(.20, -.24, -.20, .09, .10, .60, 1.4, DARK)
    y.both(side)
    # Deck armour in laid slabs, so the light has edges to catch.
    y.both(lambda: [y.block(.215, .115, z, .12, .032, d, .88) for z, d in ((-.16, .20), (.05, .17), (.23, .14))])
    y.both(lambda: [y.block(.16, .06, z, .16, .055, .07, .8, DARK) for z in (-.62, -.70)])
    # Gun houses down the middle, stepped.
    for z, h, k in ((-.10, .20, 1), (.16, .15, .9), (.38, .105, .75)):
        y.lathe([(.115 * k, h - .10), (.115 * k, h - .02), (.085 * k, h + .035), (.001, h + .04)], 0, z, 8, PLATE, smooth=False)
        for s in (-1, 1):
            y.tube((s * .036 * k, h + .008, z + .06), (s * .036 * k, h + .02, z + .235), .016, .014, 6, STEEL)
    y.block(0, .10, -.40, .10, .10, .34, .9, DARK)
    y.bar((0, .205, -.55), (0, .205, -.25), .012)
    y.engine(0, 0, -.93, .125, .22)


def titan(y):
    """The Grave Bell: a cathedral split fore and aft round one enormous iron bell."""
    # Stern and bow halves, joined by two side galleries, open in the middle.
    y.hull([(-1.12, .16, .10, -.14, .3), (-.80, .25, .16, -.22, .3), (-.44, .27, .17, -.24, .3), (-.34, .22, .10, -.16, .3)])
    y.hull([(.34, .22, .10, -.16, .3), (.44, .26, .15, -.22, .3), (.74, .18, .12, -.15, .3), (1.05, .07, .06, -.07, .3), (1.28, .008, .01, -.01, .3)])
    y.loft([[(.17, .13, z), (0, .13 + h, z), (-.17, .13, z)] for z, h in ((-1.02, .13), (-.44, .16))])
    y.loft([[(.15, .11, .42), (0, .25, .42), (-.15, .11, .42)], [(.05, .05, 1.02), (0, .09, 1.02), (-.05, .05, 1.02)]])
    # The bell: dome, waist, flared lip, glowing mouth and clapper.
    y.lathe([(.001, .40), (.14, .385), (.235, .33), (.275, .23), (.29, .04), (.325, -.14), (.39, -.27), (.43, -.32)], n=24, mat=STEEL)
    y.lathe([(.43, -.32), (.43, -.365), (.375, -.365)], n=24, mat=PLATE, smooth=False)
    y.lathe([(.375, -.365), (.26, -.10), (.001, .0)], n=24, mat=DARK)
    for r, h in ((.284, .13), (.340, -.175)):
        y.lathe([(r - .004, h + .016), (r + .016, h + .010), (r + .018, h - .010), (r + .002, h - .018)], n=24, mat=GLOW if h < 0 else STEEL, smooth=False)
    y.tube((0, .0, 0), (0, -.34, 0), .020, .026, 6, DARK)
    y.lathe([(.001, -.33), (.080, -.38), (.080, -.42), (.001, -.48)], n=10, mat=GLOW)
    # Headstock that carries it.
    y.block(0, .37, 0, .12, .09, .12, .8, STEEL)
    y.cut([(-.40, .10), (-.30, .10), (-.06, .40), (.06, .40), (.30, .10), (.40, .10), (.09, .50), (-.09, .50)], 0, .075, 'x', PLATE)
    y.spire(0, .47, 0, .36, .066)
    def side():
        # Galleries past the bell.
        y.hull([(-.62, .025, .06, -.06, .3), (-.30, .045, .08, -.08, .3), (.30, .045, .08, -.08, .3), (.60, .016, .04, -.05, .3)], x=.485)
        y.bar((.532, 0, -.28), (.532, 0, .28), .010)
        for z in (-.42, .42):
            y.cut([(.20, z - .05), (.20, z + .05), (.47, z + .03), (.47, z - .03)], -.03, .10, 'y', DARK)
        for z, h in ((-.42, .50), (.42, .38)):
            y.block(.475, -.18, z, .10, .32, .10, .85)
            y.spire(.475, .12, z, h, .052)
            y.spire(.475, -.17, z, -.17, .03, 4, STEEL, False)
        for z in (-.16, 0, .16):
            y.spire(.475, .06, z, .13, .022, 4, STEEL, False)
        # West front: a pair of towers over the engines.
        y.block(.15, .12, -.84, .15, .26, .17, .84)
        y.block(.15, .38, -.84, .10, .11, .11, .84, DARK)
        y.bar((.15, .17, -.752), (.15, .36, -.763), .011)
        y.spire(.15, .48, -.84, .30, .050)
        for z in (-.68, -.55):
            y.block(.29, -.16, z, .045, .24, .055, .8, DARK)
            y.spire(.29, .07, z, .16, .026, 4, STEEL, False)
        for z in (.56, .70, .84):
            o = .235 - (z - .56) * .38
            y.block(o, -.10, z, .038, .15, .05, .8, DARK)
            y.spire(o, .045, z, .13, .024, 4, STEEL, False)
        y.bar((.255, -.02, -.80), (.274, -.03, -.46), .010)
        y.bar((.225, -.01, .60), (.080, 0, 1.02), .010)
        y.engine(.17, -.03, -1.27, .100, .22)
    y.both(side)
    y.engine(0, -.03, -1.33, .125, .26)


def rasp(y):
    """A saw: one long toothed blade raked down at the colony, engines bunched behind."""
    def blade():
        pts, n = [], 7
        for i in range(n):
            z = -.16 + i * .128
            w = .165 - i * .009
            pts += [(w * .62, z), (w + .055, z + .118)]
        half = pts + [(.055, .80), (0, .86)]
        outline = half + [(-x, z) for x, z in half[::-1][1:]]
        y.cut(outline, 0, .030, 'y', STEEL)
        y.hull([(-.22, .085, .06, -.06, .4), (.30, .060, .045, -.045, .4), (.74, .020, .026, -.026, .4)])
        y.both(lambda: y.bar((.083, .018, -.10), (.030, .018, .66), .008))
        # Under-teeth, so it still reads side on.
        under = []
        for i in range(6):
            z = -.06 + i * .125
            under += [(z, -.03), (z + .10, -.125 + i * .010)]
        y.cut(under + [(.72, -.02)], 0, .028, 'x', STEEL)
    y.at(T(0, .06, -.06) @ R(13, 'X'), blade)
    y.hull([(-.60, .10, .20, .0, .3), (-.36, .15, .235, -.03, .3), (-.10, .12, .18, -.06, .3), (.04, .06, .10, -.05, .3)])
    y.block(0, .20, -.36, .10, .07, .22, .7, DARK)
    y.cut([(-.62, .38), (-.50, .37), (-.20, .20), (-.52, .17)], 0, .030, 'x', STEEL)
    def side():
        y.hull([(-.56, .055, .17, .03, .3), (-.30, .065, .18, .0, .3), (-.12, .02, .10, .03, .3)], x=.185)
        y.engine(.185, .10, -.68, .062, .14)
        y.bar((.251, .09, -.50), (.249, .09, -.26), .008)
    y.both(side)
    y.engine(0, .10, -.72, .085, .16)


def cantor(y):
    """An organ under way: ranks of steel pipes, tallest at the outside, mouths lit."""
    y.hull([(-.60, .11, .08, -.12, .3), (-.20, .15, .09, -.14, .3), (.22, .12, .07, -.12, .3), (.50, .05, .03, -.07, .3)])
    # Lying ranks: stepped like pan pipes, open mouths forward.
    def side():
        for i in range(5):
            x = .105 + i * .083
            l = .20 + i * .125
            yy = -.02 - i * .012
            fan = lambda z: x + (z + .46) * i * .055    # spread like the rays of an organ front
            y.tube((x, yy, -.46), (fan(l - .02), yy, l - .02), .038, .038, 8, STEEL, (True, False))
            y.tube((fan(l - .02), yy, l - .02), (fan(l + .035), yy, l + .035), .038, .053, 8, PLATE, (False, False))
            y.tube((fan(l), yy, l + .018), (fan(l), yy, l + .010), .044, .044, 8, GLOW)
        for z in (-.38, -.06, .12):
            e = .465 + (z + .46) * .22; y.cut([(.06, z - .025), (.06, z + .025), (e, z + .025), (e, z - .025)], -.045, .085, 'y', DARK)
        # Standing rank, a crown of upright pipes raked aft.
        for i in range(4):
            x = .040 + i * .076
            h = .50 - i * .085
            y.tube((x, .04, -.26), (x * 1.12, h, -.34), .033, .033, 7, STEEL, (True, False))
            y.tube((x * 1.12, h, -.34), (x * 1.13, h + .035, -.346), .033, .046, 7, PLATE, (False, False))
            y.tube((x * 1.125, h + .022, -.343), (x * 1.125, h + .016, -.342), .037, .037, 7, GLOW)
        y.engine(.085, -.02, -.74, .066, .16)
    y.both(side)
    y.block(0, .05, -.28, .58, .12, .12, .92)
    y.bar((-.20, .115, -.222), (.20, .115, -.222), .010)


def brood(y):
    """An iron cradle with two small ships clamped in it, their bows already past the bars."""
    def side():
        for yy in (-.13, .13):
            y.tube((.375, yy, -.44), (.375, yy, .30), .026, .026, 4, PLATE, smooth=False)
        for z in (-.16, .06, .28):
            y.block(.375, -.13, z, .04, .26, .055, 1, DARK)
        y.bar((.403, .13, -.36), (.403, .13, .26), .008)
        # The passenger, paler than the cradle, bow forward.
        def rider():
            for i in range(first, len(y.m)):
                y.m[i] = STEEL if y.m[i] == PLATE else y.m[i]
        first = len(y.m)
        y.at(T(.185, 0, .24) @ S(1.02), lambda: corvette(y, False))
        rider()
        # One clamp each, gripping from the keel beam and the rail.
        y.cut([(.0, .0), (.0, .07), (.39, .07), (.39, .0)], .125, .036, 'y', PLATE)
        y.cut([(.0, .0), (.0, .07), (.39, .07), (.39, .0)], -.125, .036, 'y', PLATE)
        y.block(.185, .05, .035, .085, .07, .06, 1.2, DARK)
        y.block(.185, -.12, .035, .085, .07, .06, 1.0, DARK)
        y.engine(.27, 0, -.72, .080, .15)
    y.both(side)
    y.hull([(-.62, .30, .10, -.10, .3), (-.52, .41, .17, -.17, .3), (-.38, .41, .17, -.17, .3)])
    y.block(0, .15, -.50, .26, .08, .14, .8, DARK)
    y.spire(0, .21, -.50, .24, .042)
    y.hull([(-.40, .030, .15, -.15, .2), (.22, .030, .15, -.15, .2), (.40, .010, .05, -.05, .2)])
    y.engine(0, 0, -.74, .080, .15)
    y.bar((-.24, .175, -.44), (.24, .175, -.44), .009)


def hollow(y):
    """The frame of a battleship with nothing in it. Square girders; stars show through."""
    st = [(-.46, .30, .22), (-.16, .37, .27), (.16, .35, .25), (.46, .24, .17)]
    c = lambda s, k: [(s[1], 0, s[0]), (0, s[2], s[0]), (-s[1], 0, s[0]), (0, -s[2], s[0])][k % 4]
    t = .021
    for i, s in enumerate(st):
        for k in range(4):
            y.tube(c(s, k), c(s, k + 1), t, t, 4, PLATE, smooth=False)          # diamond frames
            if i < 3:
                y.tube(c(s, k), c(st[i + 1], k), t * 1.25, t * 1.25, 4, STEEL, smooth=False)   # long girders
                a, b = (k, k + 1) if (i + k) % 2 else (k + 1, k)
                y.tube(c(s, a), c(st[i + 1], b), t * .55, t * .55, 4, DARK, smooth=False)  # bracing
    def side():
        for i in range(3):
            a, b = Vector(c(st[i], 0)), Vector(c(st[i + 1], 0))
            y.bar(a.lerp(b, .15) + Vector((.024, 0, 0)), a.lerp(b, .85) + Vector((.024, 0, 0)), .008)
            y.block(b.x, -.045, b.z, .06, .09, .06, 1, PLATE)
        y.spire(.37, .03, -.16, .20, .028)
        y.engine(.17, 0, -.90, .085, .18)
    y.both(side)
    for s in st:
        y.block(0, s[2] - .035, s[0], .07, .07, .06, 1, PLATE)
        y.block(0, -s[2] - .035, s[0], .07, .07, .06, 1, PLATE)
    y.spire(0, .29, -.16, .30, .046)
    y.spire(0, .27, .16, .20, .036)
    # Solid only at the ends: a wedge bow and an engine block.
    y.loft([[(.25, 0, .44), (0, .18, .44), (-.25, 0, .44), (0, -.18, .44)][::-1],
            [(.15, 0, .60), (0, .11, .60), (-.15, 0, .60), (0, -.11, .60)][::-1],
            [(.006, 0, .92), (0, .006, .92), (-.006, 0, .92), (0, -.006, .92)][::-1]])
    y.loft([[(.23, 0, -.76), (0, .17, -.76), (-.23, 0, -.76), (0, -.17, -.76)][::-1],
            [(.32, 0, -.60), (0, .235, -.60), (-.32, 0, -.60), (0, -.235, -.60)][::-1],
            [(.31, 0, -.44), (0, .23, -.44), (-.31, 0, -.44), (0, -.23, -.44)][::-1]])
    y.both(lambda: y.bar((.262, .012, .46), (.03, .012, .88), .009))
    y.engine(0, 0, -.93, .10, .2)


# name: (builder, class, extra mounting point changes, triangle limit, texture size)
FLEET = {
    'corvette':   (corvette, 'corvette', {'hp_muzzle': (0, 0, .46)}, 1500, 512),
    'destroyer':  (destroyer, 'destroyer', {'hp_muzzle': (0, .02, .62), 'hp_mast': (0, .26, -.13)}, 3000, 1024),
    'cruiser':    (cruiser, 'cruiser', {'hp_muzzle': (0, .02, .70), 'hp_mast': (0, .20, -.30)}, 3000, 1024),
    'battleship': (battleship, 'battleship', {'hp_muzzle': (0, .17, .56), 'hp_mast': (0, .24, -.62)}, 5000, 1024),
    'titan':      (titan, 'titan', {'hp_muzzle': (0, -.42, 0), 'hp_mast': (0, .30, -.62)}, 6000, 1024),
    'rasp':       (rasp, 'destroyer', {'hp_muzzle': (0, -.13, .74)}, 3000, 1024),
    'cantor':     (cantor, 'cruiser', {'hp_muzzle': (0, -.02, .55), 'hp_mast': (0, .12, -.02)}, 3000, 1024),
    'brood':      (brood, 'cruiser', {'hp_muzzle': (0, 0, .40), 'hp_mast': (0, .20, -.44)}, 3000, 1024),
    'hollow':     (hollow, 'battleship', {'hp_muzzle': (0, 0, .88)}, 5000, 1024),
}


# ------------------------------------------------------------------ iron

IRON = dict(wear=.009, plate=((.030, .032, .047), (.080, .085, .116)), steel=((.115, .123, .155), (.215, .225, .275)),
            dark=((.010, .009, .013), (.030, .026, .036)), edge=(.50, .53, .62), glow=(.70, .016, .018), leak=(.46, .010, .012), rust=(.075, .040, .030))


def iron(name, pal=IRON):
    """Procedural plate steel, baked flat: panels, rivets, worn edges, soot, seam light."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    N = nt.nodes.new
    L = nt.links.new

    def math_(op, a, b=None, c=None):
        n = N('ShaderNodeMath'); n.operation = op
        for i, v in enumerate((a, b, c)):
            if v is None: continue
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: L(v, n.inputs[i])
        return n.outputs[0]

    def mix(f, a, b, mode='MIX'):
        n = N('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = mode
        fi, ai, bi = [s for s in n.inputs if s.enabled][:3]
        for s, v in ((fi, f), (ai, a), (bi, b)):
            if isinstance(v, tuple): s.default_value = (*v, 1)
            elif isinstance(v, (int, float)): s.default_value = v
            else: L(v, s)
        return next(o for o in n.outputs if o.enabled)

    def ramp(x, lo, hi):
        n = N('ShaderNodeMapRange'); L(x, n.inputs[0]); n.inputs[1].default_value = lo; n.inputs[2].default_value = hi
        n.clamp = True
        return n.outputs[0]

    uv = N('ShaderNodeUVMap'); uv.uv_map = 'plan'
    sep = N('ShaderNodeSeparateXYZ'); L(uv.outputs[0], sep.inputs[0])
    kind = N('ShaderNodeAttribute'); kind.attribute_name = 'kind'
    k = kind.outputs['Fac']
    is_dark = math_('COMPARE', k, 1, .1); is_glow = math_('COMPARE', k, 2, .1); is_steel = math_('COMPARE', k, 3, .1)

    br = N('ShaderNodeTexBrick'); L(uv.outputs[0], br.inputs['Vector'])
    br.inputs['Color1'].default_value = (0, 0, 0, 1); br.inputs['Color2'].default_value = (1, 1, 1, 1); br.inputs['Mortar'].default_value = (.5, .5, .5, 1)
    br.inputs['Scale'].default_value = 1
    br.offset = .37; br.offset_frequency = 3; br.squash = .55; br.squash_frequency = 2
    br.inputs['Mortar Size'].default_value = .0024; br.inputs['Mortar Smooth'].default_value = .3
    br.inputs['Brick Width'].default_value = .27; br.inputs['Row Height'].default_value = .094
    seam = br.outputs['Fac']; tone = br.outputs['Color']

    noise = N('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value = 9; noise.inputs['Detail'].default_value = 6
    geo = N('ShaderNodeNewGeometry'); L(geo.outputs['Position'], noise.inputs['Vector'])
    grit = noise.outputs['Fac'] if 'Fac' in noise.outputs else noise.outputs[0]
    n2 = N('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 60; n2.inputs['Detail'].default_value = 3; L(geo.outputs['Position'], n2.inputs['Vector'])

    # Bevel normal against flat normal finds the edges.
    bev = N('ShaderNodeBevel'); bev.samples = 8; bev.inputs['Radius'].default_value = pal['wear']
    dot = N('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'; L(bev.outputs[0], dot.inputs[0]); L(geo.outputs['Normal'], dot.inputs[1])
    edge = ramp(dot.outputs['Value'], .985, .80)
    edge = math_('MULTIPLY', edge, ramp(grit, .30, .52))
    ao = N('ShaderNodeAmbientOcclusion'); ao.samples = 16; ao.inputs['Distance'].default_value = .16
    occ = ao.outputs['AO']

    # Rivets either side of each seam row.
    rx = math_('ABSOLUTE', math_('SUBTRACT', math_('FRACT', math_('DIVIDE', sep.outputs[0], .0186)), .5))
    ry = math_('ABSOLUTE', math_('SUBTRACT', math_('FRACT', math_('ADD', math_('DIVIDE', sep.outputs[1], .094), .40)), .5))
    rivet = math_('LESS_THAN', math_('ADD', math_('POWER', math_('MULTIPLY', rx, .0186), 2), math_('POWER', math_('MULTIPLY', ry, .094), 2)), .0028 ** 2)

    plate = mix(tone, *pal['plate'])
    steel = mix(tone, *pal['steel'])
    dark = mix(tone, *pal['dark'])
    col = mix(is_steel, mix(is_dark, plate, dark), steel)
    col = mix(ramp(grit, .52, .72), col, mix(.5, col, pal['rust']))           # old rust, kept faint
    col = mix(math_('MULTIPLY', seam, .7), col, (.004, .003, .005))
    col = mix(math_('MULTIPLY', rivet, .5), col, (.20, .20, .235))
    col = mix(math_('MULTIPLY', edge, .85), col, pal['edge'])
    col = mix(math_('MULTIPLY', ramp(n2.outputs[0], .35, .7), .25), col, (.008, .007, .010))
    shade = ramp(occ, .05, .80)
    col = mix(1.0, col, mix(shade, (.16, .13, .17), (1, 1, 1)), 'MULTIPLY')
    col = mix(math_('COMPARE', k, 4, .1), col, mix(shade, (.02, .012, .04), (.085, .055, .15)))      # cloak cloth, refits only
    col = mix(is_glow, col, (.10, .010, .008))

    # Light escaping through some of the seams, in short runs.
    n3 = N('ShaderNodeTexNoise'); n3.inputs['Scale'].default_value = 15; n3.inputs['Detail'].default_value = 0
    off = N('ShaderNodeVectorMath'); off.inputs[1].default_value = (3.1, 7.7, 1.3); L(geo.outputs['Position'], off.inputs[0]); L(off.outputs[0], n3.inputs['Vector'])
    leak = math_('MULTIPLY', math_('MULTIPLY', seam, ramp(n3.outputs[0], .66, .70)), math_('SUBTRACT', 1, math_('MAXIMUM', is_dark, is_steel)))
    glow = mix(leak, (0, 0, 0), pal['leak'])
    glow = mix(math_('COMPARE', k, 4, .1), glow, (.045, .018, .11))
    glow = mix(is_glow, glow, pal['glow'])

    ec, eg, out = N('ShaderNodeEmission'), N('ShaderNodeEmission'), N('ShaderNodeOutputMaterial')
    L(col, ec.inputs[0]); L(glow, eg.inputs[0])
    tex = N('ShaderNodeTexImage'); nt.nodes.active = tex
    return m, (ec, eg, out, tex, nt)


def studio():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 8; sc.cycles.use_denoising = False
    return sc


def forge(y, label, limit):
    """Turn a Yard drawing into a clean, triangulated Blender object with a panel layout."""
    sc = bpy.context.scene
    # Game axes to Blender axes: (x, y, z) -> (x, -z, y).
    me = bpy.data.meshes.new(label)
    me.from_pydata([(p.x, -p.z, p.y) for p in y.v], [], y.f)
    ob = bpy.data.objects.new(label, me)
    sc.collection.objects.link(ob)
    kind = me.attributes.new('kind', 'FLOAT', 'FACE')
    kind.data.foreach_set('value', [float(m) for m in y.m])
    me.polygons.foreach_set('use_smooth', y.smooth)
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.dissolve_degenerate(bm, dist=1e-5, edges=bm.edges)
    # Each solid is its own island, so outward normals can be worked out one by one.
    bmesh.ops.recalc_face_normals(bm, faces=[f for f in bm.faces if all(len(e.link_faces) == 2 for e in f.edges)])
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(38): e.smooth = False
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
    # Panel layout: each face takes plates from the side it mostly faces.
    plan = bm.loops.layers.uv.new('plan')
    for f in bm.faces:
        n = f.normal
        for l in f.loops:
            c = l.vert.co
            l[plan].uv = (c.y, c.z) if abs(n.x) > max(abs(n.y), abs(n.z)) else (c.y, c.x) if abs(n.z) >= abs(n.y) else (c.x, c.z)
    bm.to_mesh(me); bm.free()
    tris = len(me.polygons)
    assert tris <= limit, f'{label}: {tris} triangles, limit {limit}'

    me.uv_layers.new(name='skin'); me.uv_layers.active = me.uv_layers['skin']
    return ob, tris


def finish(obs, name, size, pal=IRON, rough=.46, metal=.55):
    """Unwrap everything together, bake colour and glow, and hand over the game's material."""
    sc = bpy.context.scene
    bpy.ops.object.select_all(action='DESELECT')
    for ob in obs: ob.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.003, area_weight=0.0)
    if len(obs) > 1:   # smart_project packs each object on its own; share the sheet out between them
        bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=False, margin=.008)
    bpy.ops.object.mode_set(mode='OBJECT')

    mat, (ec, eg, out, tex, nt) = iron('bake', pal)
    for ob in obs: ob.data.materials.append(mat)
    files = {}
    for part, em in (('skin', ec), ('glow', eg)):
        px = size if part == 'skin' else size // 2   # light is only thin lines
        img = bpy.data.images.new(f'{name}-{part}', px, px)
        tex.image = img
        nt.links.new(em.outputs[0], out.inputs[0])
        for i, ob in enumerate(obs):
            bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
            bpy.ops.object.bake(type='EMIT', margin=(6 if len(obs) == 1 else 2) if part == 'skin' else 2, use_clear=i == 0)
        path = f'/tmp/{name}-{part}.jpg'
        sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 84
        img.filepath_raw = path; img.file_format = 'JPEG'; img.save()
        files[part] = path

    # The material the game gets.
    pm = bpy.data.materials.new(name); pm.use_nodes = True
    b = pm.node_tree.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    for part, sock in (('skin', 'Base Color'), ('glow', 'Emission Color')):
        t = pm.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(files[part])
        pm.node_tree.links.new(t.outputs[0], b.inputs[sock])
    b.inputs['Emission Strength'].default_value = 1
    for ob in obs:
        me = ob.data
        me.materials.clear(); me.materials.append(pm)
        me.uv_layers.remove(me.uv_layers['plan']); me.attributes.remove(me.attributes['kind'])


def build(name):
    fn, cls, hp, limit, size = FLEET[name]
    sc = studio()
    y = Yard(); fn(y)
    ob, tris = forge(y, f'{name}-hunter', limit)
    finish([ob], name, size)
    points = {**HULL_SPECS[cls]['hp'], **hp}
    # Every engine bell burns; the number is its radius in thousandths.
    for i, (p, r) in enumerate(y.jets): points[f'jet_{i}_{round(r * 1000)}'] = p
    points['hp_engine'] = min((p for p, _ in y.jets if abs(p.x) < .01), key=lambda p: p.z, default=Vector((0, 0, min(p.z for p, _ in y.jets))))
    for k, p in points.items():
        e = bpy.data.objects.new(k, None); e.location = (p[0], -p[2], p[1])
        sc.collection.objects.link(e); e.parent = ob
    dst = OUT / f'{name}-hunter.glb'
    bpy.ops.export_scene.gltf(filepath=str(dst), export_format='GLB', export_yup=True, export_image_format='AUTO', export_image_quality=84, export_animations=False)
    print(f'{name}: {tris} triangles, {dst.stat().st_size // 1024} KB', flush=True)


if __name__ == '__main__':
    for n in sys.argv[1:] or FLEET:
        build(n)
