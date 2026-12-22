#!/usr/bin/env python3
"""Render all 10 Orbit hull GLBs in Blender Cycles with automatic bounds framing so
nothing is ever cut off at the edges.

Run via:
  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python prototypes/auto-chess/art/hulls/src/render_sheet.py
"""

import math
from pathlib import Path
import bpy
from mathutils import Matrix, Vector

REPO = Path(__file__).resolve().parents[5]
HULL_DIR = REPO / "prototypes" / "auto-chess" / "art" / "hulls"
TMP_DIR = Path("/tmp/orbit_hull_renders")
TMP_DIR.mkdir(parents=True, exist_ok=True)

HULLS = ["corvette", "destroyer", "cruiser", "battleship", "titan"]
SIDES = ["armada", "hunter"]


def setup_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    try:
        bpy.ops.preferences.addon_enable(module="cycles")
    except Exception:
        pass
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 24
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.12

    world = bpy.data.worlds.new("OrbitStudio")
    scene.world = world
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.085, 0.08, 0.105, 1.0)
        bg.inputs[1].default_value = 0.80

    # Orbit 3-point lighting: warm Sun key, Enceladus cool ice fill, Saturn warm rim
    def add_sun(name, rot_deg, energy, col):
        ldata = bpy.data.lights.new(name, type="SUN")
        ldata.energy = energy
        ldata.color = col
        ldata.angle = math.radians(12)
        obj = bpy.data.objects.new(name, ldata)
        obj.rotation_euler = tuple(math.radians(a) for a in rot_deg)
        scene.collection.objects.link(obj)

    add_sun("KeySun",  (42, 18, -32), 3.1, (1.0, 0.94, 0.86))
    add_sun("IceFill", (118, -24, 145), 1.15, (0.68, 0.82, 0.90))
    add_sun("SatRim",  (72, -10, 88), 1.45, (0.94, 0.64, 0.40))

    cam_data = bpy.data.cameras.new("Cam")
    cam_obj = bpy.data.objects.new("Cam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj
    return scene, cam_obj


def clear_meshes():
    for obj in list(bpy.data.objects):
        if obj.type not in ("CAMERA", "LIGHT"):
            bpy.data.objects.remove(obj, do_unlink=True)
    for m in list(bpy.data.meshes):
        bpy.data.meshes.remove(m)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat)
    for img in list(bpy.data.images):
        bpy.data.images.remove(img)


def mesh_bounds():
    """Return world-space (center, bounding_sphere_radius, dims) across all imported meshes."""
    pts = []
    for obj in bpy.data.objects:
        if obj.type == "MESH":
            mw = obj.matrix_world
            for corner in obj.bound_box:
                pts.append(mw @ Vector(corner))
    xs = [p.x for p in pts]
    ys = [p.y for p in pts]
    zs = [p.z for p in pts]
    c = Vector(((min(xs) + max(xs)) * 0.5, (min(ys) + max(ys)) * 0.5, (min(zs) + max(zs)) * 0.5))
    rad = max((p - c).length for p in pts)
    dims = Vector((max(xs) - min(xs), max(ys) - min(ys), max(zs) - min(zs)))
    return c, rad, dims


def aim_camera(cam, pos, target=(0, 0, 0), up=(0, 0, 1)):
    pos_v = Vector(pos)
    tgt_v = Vector(target)
    up_v = Vector(up).normalized()
    fwd = (tgt_v - pos_v).normalized()
    right = fwd.cross(up_v).normalized()
    true_up = right.cross(fwd).normalized()
    rot = Matrix((
        (right.x, true_up.x, -fwd.x, 0.0),
        (right.y, true_up.y, -fwd.y, 0.0),
        (right.z, true_up.z, -fwd.z, 0.0),
        (0.0,     0.0,       0.0,    1.0),
    ))
    cam.matrix_world = Matrix.Translation(pos_v) @ rot


def boost_emissive():
    for mat in bpy.data.materials:
        if not mat.node_tree:
            continue
        for node in mat.node_tree.nodes:
            if node.type == "BSDF_PRINCIPLED":
                em_in = node.inputs.get("Emission Color")
                str_in = node.inputs.get("Emission Strength")
                if em_in and em_in.is_linked and str_in:
                    str_in.default_value = 2.8


def render_all():
    scene, cam = setup_scene()
    # First pass: inspect global max span so ortho scale fits ALL 10 ships with generous margin!
    max_len = 0.0
    max_cross = 0.0
    for side in SIDES:
        for hull in HULLS:
            clear_meshes()
            bpy.ops.import_scene.gltf(filepath=str(HULL_DIR / f"{hull}-{side}.glb"))
            _, _, dims = mesh_bounds()
            max_len = max(max_len, dims.y)
            max_cross = max(max_cross, dims.x, dims.z)

    # Side & top aspect = 480 / 260 = 1.846; guarantee BOTH horizontal & vertical margins >= 14%!
    aspect = 480.0 / 260.0
    ortho_scale = max(max_len * 1.18, max_cross * aspect * 1.18, 3.20)
    print(f"Computed safe ortho_scale={ortho_scale:.3f} (max_len={max_len:.3f}, max_cross={max_cross:.3f})", flush=True)

    for side in SIDES:
        for hull in HULLS:
            clear_meshes()
            glb = HULL_DIR / f"{hull}-{side}.glb"
            bpy.ops.import_scene.gltf(filepath=str(glb))
            boost_emissive()
            ctr, rad, dims = mesh_bounds()

            # 1. 3/4 Hero beauty shot (auto-framed from exact bounding sphere -> zero clipping ever!)
            cam.data.type = "PERSP"
            cam.data.lens = 54
            cam.data.sensor_width = 36.0
            scene.render.resolution_x = 520
            scene.render.resolution_y = 350
            # Vertical FOV governs fit on landscape frame:
            vfov = 2.0 * math.atan((36.0 * (350.0 / 520.0)) / (2.0 * 54.0))
            dist = (rad * 1.16) / math.sin(vfov * 0.5)
            # Bow is -Y in Blender, dorsal +Z, starboard +X.
            vdir = Vector((-0.68, -0.58, 0.44)).normalized()
            aim_camera(cam, ctr + vdir * dist, target=ctr, up=(0, 0, 1))
            scene.render.filepath = str(TMP_DIR / f"{hull}-{side}-hero.png")
            bpy.ops.render.render(write_still=True)

            # 2. Side orthographic elevation (TRUE relative scale across all 5 classes)
            cam.data.type = "ORTHO"
            cam.data.ortho_scale = ortho_scale
            scene.render.resolution_x = 480
            scene.render.resolution_y = 260
            aim_camera(cam, (-6.0, ctr.y, 0.0), target=(0.0, ctr.y, 0.0), up=(0, 0, 1))
            scene.render.filepath = str(TMP_DIR / f"{hull}-{side}-side.png")
            bpy.ops.render.render(write_still=True)

            # 3. Top orthographic plan view (TRUE relative scale across all 5 classes)
            cam.data.type = "ORTHO"
            cam.data.ortho_scale = ortho_scale
            scene.render.resolution_x = 480
            scene.render.resolution_y = 260
            aim_camera(cam, (0.0, ctr.y, 6.0), target=(0.0, ctr.y, 0.0), up=(1, 0, 0))
            scene.render.filepath = str(TMP_DIR / f"{hull}-{side}-top.png")
            bpy.ops.render.render(write_still=True)

            print(f"Rendered {hull}-{side}", flush=True)


if __name__ == "__main__":
    render_all()
    print("All 30 view renders finished.")
