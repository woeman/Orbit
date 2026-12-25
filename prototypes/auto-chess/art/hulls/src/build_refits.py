#!/usr/bin/env python3
"""The twelve refit parts that bolt onto ships: ../../refits/refits.glb.

One file, twelve named meshes, one material and one 512 texture. Shapes, origins and
sizes follow the table in docs/art/briefs/auto-chess-hulls.md (Job 1). Cream and
charcoal with ochre marks; the game tints the same parts to cold steel on hunter ships.

  pip install bpy && python3 build_refits.py
"""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Matrix

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_hunter import DARK, GLOW, OUT, PLATE, STEEL, TAU, R, T, Yard, finish, forge, studio  # noqa: E402

CREAM, OCHRE = PLATE, STEEL
PAL = dict(wear=.0035, plate=((.40, .345, .26), (.60, .52, .40)), steel=((.36, .125, .045), (.50, .19, .07)), dark=((.030, .027, .036), (.070, .062, .078)),
           edge=(.80, .74, .62), glow=(1.0, .42, .10), leak=(0, 0, 0), rust=(.16, .075, .035))


def ring(y, r, w, t, n=20, mat=CREAM, z=0, tz=None):
    """Hoop round the keel line: radius r, width w along Z, thickness t."""
    prof = [(r - t / 2, z - w / 2), (r + t / 2, z - w / 2), (r + t / 2, z + w / 2), (r - t / 2, z + w / 2), (r - t / 2, z - w / 2)]
    y.loft([[(p * math.cos(TAU * i / n), p * math.sin(TAU * i / n), zz) for i in range(n)] for p, zz in prof], mat, (False, False), True)


def spin(y, n, fn, phase=0):
    for i in range(n):
        y.at(Matrix.Rotation(TAU * i / n + phase, 4, 'Z'), fn)


def coil(y):
    y.lathe([(.080, -.03), (.080, .015), (.060, .035), (.001, .036)], n=10, mat=DARK, smooth=False)
    y.block(0, .025, 0, .135, .065, .13, .8)
    for s in (-1, 1):
        y.tube((s * .036, .062, .04), (s * .036, .068, .225), .019, .019, 7, DARK)
        for z in (.085, .125, .165):
            y.tube((s * .036, .064, z), (s * .036, .065, z + .022), .032, .032, 8, OCHRE)
        y.tube((s * .036, .068, .212), (s * .036, .069, .235), .027, .027, 8, CREAM)


def spine(y):
    y.tube((0, 0, -1.0), (0, 0, -.30), .034, .028, 8, DARK)
    y.tube((0, 0, -.32), (0, 0, 0), .020, .017, 8, CREAM)
    y.tube((0, 0, -.055), (0, 0, .0), .034, .030, 8, CREAM)
    for z in (-.86, -.62, -.38):
        y.tube((0, 0, z - .03), (0, 0, z + .03), .050, .050, 8, OCHRE if z == -.38 else CREAM)
    y.cut([(-.96, -.07), (-.90, .0), (-.45, .0), (-.55, -.05)], 0, .02, 'x', DARK)


def flak(y):
    ring(y, 1, .20, .14, 16)
    def gun():
        y.block(1.0, -.075, .02, .15, .15, .20, .9, DARK)
        y.tube((1.02, 0, .10), (1.05, 0, .58), .075, .070, 6, DARK)
        y.tube((1.045, 0, .48), (1.05, 0, .60), .105, .105, 6, OCHRE)
    spin(y, 8, gun, TAU / 16)


def grapnel(y):
    y.tube((-.055, 0, 0), (.055, 0, 0), .045, .045, 10, DARK)
    for s in (-1, 1): y.tube((s * .048, 0, 0), (s * .066, 0, 0), .064, .064, 10, CREAM)
    y.block(0, .02, 0, .09, .05, .05, .8, DARK)
    y.tube((0, -.01, .03), (0, -.01, .20), .015, .015, 6, CREAM)
    y.tube((0, -.01, .18), (0, -.01, .225), .034, .028, 8, OCHRE)
    def claw():
        pts = [(.02, .205), (.095, .235), (.105, .30), (.045, .355)]
        for a, b, r0, r1 in zip(pts, pts[1:], (.016, .015, .013), (.015, .013, .004)):
            y.tube((a[0], 0, a[1]), (b[0], 0, b[1]), r0, r1, 5, CREAM, smooth=False)
    y.at(T(0, -.01, 0), lambda: spin(y, 3, claw, TAU / 4))


def veil(y):
    # Starboard fin, swept up and aft with a ragged edge.
    def fin():
        y.cut([(0, .10), (.10, .13), (.30, .02), (.33, -.13), (.255, -.10), (.235, -.24), (.165, -.165), (.13, -.31), (.07, -.19), (0, -.24)], 0, .012, 'y', 4)
        for a, b in (((0, .10), (.31, .0)), ((0, 0), (.32, -.12)), ((0, -.06), (.23, -.225)), ((0, -.12), (.128, -.295))):
            y.tube((a[0], .006, a[1]), (b[0], .006, b[1]), .011, .006, 4, DARK, smooth=False)
        y.tube((.0, 0, .12), (.0, 0, -.24), .017, .017, 6, CREAM)
    y.at(R(28, 'Z'), fin)
    y.tube((-.06, -.01, 0), (.02, 0, 0), .020, .017, 6, DARK)


def baffle(y):
    n = 8
    ring(y, .96, .16, .10, 16, CREAM, .42)
    def petal():
        # Each petal leans in over the exhaust.
        a = TAU / n / 2 * .86
        rows = [(.98, .40, 1), (1.12, .0, 1), (.98, -.52, .82), (.66, -.92, .55)]
        th = .05
        mk = lambda r, z, k: [((r + d) * math.cos(s * a * k), (r + d) * math.sin(s * a * k), z) for d, s in ((0, -1), (th, -1), (th, 1), (0, 1))]
        y.loft([mk(*q) for q in rows], DARK)
        y.tube((1.05, 0, .36), (1.20, 0, .0), .035, .035, 4, CREAM, smooth=False)
        y.tube((1.20, 0, .0), (1.05, 0, -.52), .035, .03, 4, OCHRE, smooth=False)
    spin(y, n, petal)


def mast(y):
    y.block(0, -.02, 0, .06, .05, .06, .7, DARK)
    y.tube((0, 0, 0), (0, .235, 0), .015, .009, 6, DARK)
    for h in (.08, .15): y.tube((0, h, 0), (0, h + .012, 0), .022, .022, 6, OCHRE)
    def dish():
        y.lathe([(.001, 0), (.055, .012), (.095, .040), (.120, .082)], n=14, mat=CREAM)
        y.lathe([(.120, .082), (.092, .048), (.053, .020), (.001, .008)], n=14, mat=DARK)
        y.tube((0, 0, 0), (0, .105, 0), .006, .006, 5, DARK)
        y.lathe([(.001, .095), (.013, .108), (.001, .121)], n=6, mat=GLOW)
    y.at(T(0, .235, .0) @ R(52, 'X'), dish)


def relay(y):
    y.block(0, -.02, 0, .07, .06, .07, .7, DARK)
    y.tube((0, 0, 0), (0, .38, 0), .017, .008, 6, DARK)
    for r, h in ((.100, .11), (.074, .20), (.050, .28)):
        y.lathe([(.001, h - .012), (r * .8, h - .012), (r, h), (r, h + .012), (r * .5, h + .022), (.001, h + .022)], n=14, mat=CREAM, smooth=False)
        y.lathe([(r * 1.0, h + .001), (r * 1.05, h + .006), (r * 1.0, h + .011)], n=14, mat=OCHRE, smooth=False)
    y.lathe([(.001, .355), (.020, .378), (.001, .402)], n=6, mat=GLOW)


def plate(y):
    n = 8
    def slab():
        a = TAU / n / 2
        def one(z0, z1, r, k, m):
            mk = lambda z, g, t: [((r + d) * math.cos(s * a * k * g), (r + d) * math.sin(s * a * k * g), z) for d, s in ((0, -1), (t, -1), (t, 1), (0, 1))]
            y.loft([mk(z0, .9, .10), mk(z0 + .08, 1, .17), mk(z1 - .08, 1, .17), mk(z1, .9, .10)], m)
        one(-.62, .02, 1.02, .98, CREAM)
        one(-.10, .56, 1.12, .84, CREAM)
        y.block(1.30, -.07, .22, .05, .14, .30, .8, OCHRE)
    spin(y, n, slab, TAU / 16)
    ring(y, 1.0, 1.0, .06, 16, DARK)


def aegis(y):
    ring(y, 1, .09, .10, 24, CREAM, .30)
    ring(y, 1, .09, .10, 24, CREAM, -.30)
    def post():
        y.tube((1, 0, -.30), (1, 0, .30), .045, .045, 5, DARK, smooth=False)
        y.at(T(1, 0, 0) @ R(90, 'Z'), lambda: y.lathe([(.001, -.18), (.15, -.07), (.15, .07), (.001, .18)], n=6, mat=GLOW, smooth=False))
        for z in (-.30, .30): y.block(1, -.07, z, .13, .14, .12, 1, OCHRE)
    spin(y, 4, post, TAU / 8)


def mend(y):
    y.lathe([(.001, -.026), (.022, -.016), (.030, 0), (.022, .016), (.001, .026)], n=10, mat=CREAM)
    y.lathe([(.030, -.005), (.035, 0), (.030, .005)], n=10, mat=OCHRE, smooth=False)
    for s in (-1, 1):
        y.tube((s * .026, 0, 0), (s * .044, .004, .018), .006, .005, 5, DARK, smooth=False)
        y.tube((s * .044, .004, .018), (s * .020, 0, .046), .005, .003, 5, DARK, smooth=False)
    y.tube((0, 0, .024), (0, 0, .034), .013, .010, 6, GLOW)


def drive(y):
    y.tube((0, 0, .125), (0, 0, .06), .022, .052, 10, CREAM)
    y.tube((0, 0, .06), (0, 0, -.03), .052, .052, 10, CREAM)
    y.tube((0, 0, .035), (0, 0, .012), .059, .059, 10, OCHRE)
    y.tube((0, 0, -.03), (0, 0, -.125), .044, .082, 10, DARK, (True, False))
    y.tube((0, 0, -.125), (0, 0, -.05), .070, .036, 10, DARK, (False, False))
    y.tube((0, 0, -.055), (0, 0, -.06), .042, .042, 10, GLOW)
    y.cut([(-.17, .03), (-.17, .09), (-.03, .045), (-.03, -.03)], .005, .026, 'y', DARK)


PARTS = [coil, spine, flak, grapnel, veil, baffle, mast, relay, plate, aegis, mend, drive]

if __name__ == '__main__':
    studio()
    obs = []
    for i, fn in enumerate(PARTS):
        y = Yard(); fn(y)
        ob, tris = forge(y, fn.__name__, 760)
        # Ring parts are drawn at radius 1; shrink them for a fair share of the texture.
        k = .16 if fn in (flak, baffle, plate, aegis) else .45 if fn is spine else 1
        ob.scale = (k, k, k); ob.location = (i * 1.5, 0, 0)
        bpy.context.view_layer.update()
        obs.append(ob); print(fn.__name__, tris)
    finish(obs, 'refits', 512, PAL, .62, .22)
    for ob in obs: ob.location = (0, 0, 0); ob.scale = (1, 1, 1)
    dst = OUT.parent / 'refits' / 'refits.glb'
    dst.parent.mkdir(exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(dst), export_format='GLB', export_yup=True, export_image_format='AUTO', export_image_quality=84, export_animations=False)
    print(f'refits: {dst.stat().st_size // 1024} KB')
