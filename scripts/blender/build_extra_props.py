"""
Build refined architectural garden props in Blender 4.5 (Draco .glb):
- boxwood_sphere.glb (lush manicured topiary boxwood globe with spherical normals)
- hydrangea_bush.glb (blooming white panicle hydrangea shrub for luxury garden beds)
"""
import math
import os
import random
import bpy
import bmesh
from mathutils import Euler, Vector

OUT_DIR = r"C:\Users\exerp\.gemini\antigravity\scratch\fence-configurator-3d\public\models"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def ensure_mat(name, color, rough=0.75):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name=name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = color
        bsdf.inputs["Roughness"].default_value = rough
    return m


def add_card(bm, uv_layer, center: Vector, euler_xyz, w: float, h: float, cup=0.06):
    rot = Euler(euler_xyz, "XYZ").to_matrix()
    grid = []
    for r in range(3):
        v = r / 2.0
        row = []
        for c in range(3):
            u = c / 2.0
            lx = (u - 0.5) * w
            lz = (v - 0.5) * h
            ly = -cup * (abs(u - 0.5) + abs(v - 0.5))
            row.append(bm.verts.new(center + rot @ Vector((lx, ly, lz))))
        grid.append(row)
    for r in range(2):
        for c in range(2):
            f = bm.faces.new((grid[r][c], grid[r][c + 1], grid[r + 1][c + 1], grid[r + 1][c]))
            f.smooth = True
            for loop, uv in zip(f.loops, [(c / 2, r / 2), ((c + 1) / 2, r / 2), ((c + 1) / 2, (r + 1) / 2), (c / 2, (r + 1) / 2)]):
                loop[uv_layer].uv = uv


def transfer_sphere_normals(obj, center: Vector, scale_xyz):
    s_bm = bmesh.new()
    bmesh.ops.create_icosphere(s_bm, subdivisions=3, radius=1.0)
    bmesh.ops.scale(s_bm, vec=scale_xyz, verts=s_bm.verts)
    bmesh.ops.translate(s_bm, vec=center, verts=s_bm.verts)
    for f in s_bm.faces:
        f.smooth = True
    hm = bpy.data.meshes.new("Hull")
    s_bm.to_mesh(hm)
    s_bm.free()
    ho = bpy.data.objects.new("Hull", hm)
    bpy.context.collection.objects.link(ho)

    bpy.context.view_layer.objects.active = obj
    mod = obj.modifiers.new("TransNorm", "DATA_TRANSFER")
    mod.object = ho
    mod.use_loop_data = True
    mod.data_types_loops = {"CUSTOM_NORMAL"}
    mod.loop_mapping = "POLYINTERP_NEAREST"
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(ho, do_unlink=True)
    bpy.data.meshes.remove(hm)


def export_glb(objs, filename):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(OUT_DIR, filename),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
        export_normals=True,
        export_texcoords=True,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
    )
    print(f"Exported {filename} ({os.path.getsize(os.path.join(OUT_DIR, filename))/1024:.1f} KB)")


def build_boxwood_sphere():
    clear_scene()
    core_mat = ensure_mat("boxwood_core", (0.07, 0.16, 0.06, 1.0), rough=0.92)
    fol_mat = ensure_mat("boxwood_foliage", (1.0, 1.0, 1.0, 1.0), rough=0.72)

    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.25, location=(0, 0, 0.27))
    core = bpy.context.active_object
    core.name = "boxwood_core"
    core.scale = (1.0, 1.0, 0.88)
    core.data.materials.append(core_mat)

    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    rng = random.Random(121)
    # Golden-angle Fibonacci distribution of feathery foliage cards around topiary globe
    n = 38
    for i in range(n):
        t = (i + 0.5) / n
        phi = math.acos(1.0 - 1.65 * t)  # upper + mid hemisphere
        theta = i * 2.39996
        r = 0.27
        cx = r * math.sin(phi) * math.cos(theta)
        cy = r * math.sin(phi) * math.sin(theta)
        cz = 0.26 + r * 0.88 * math.cos(phi)
        if cz < 0.08:
            continue
        euler = (phi - math.pi / 2 + rng.uniform(-0.2, 0.2), rng.uniform(-0.2, 0.2), theta + math.pi / 2)
        add_card(bm, uv, Vector((cx, cy, cz)), euler, 0.28, 0.28, cup=0.05)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("BoxwoodFol")
    bm.to_mesh(mesh)
    bm.free()
    fol = bpy.data.objects.new("boxwood_foliage", mesh)
    bpy.context.collection.objects.link(fol)
    fol.data.materials.append(fol_mat)

    transfer_sphere_normals(fol, Vector((0, 0, 0.27)), (0.36, 0.36, 0.32))
    export_glb([core, fol], "boxwood_sphere.glb")


def build_hydrangea_bush():
    clear_scene()
    leaf_mat = ensure_mat("hydrangea_leaves", (1.0, 1.0, 1.0, 1.0), rough=0.70)
    bloom_mat = ensure_mat("hydrangea_blooms", (0.94, 0.95, 0.89, 1.0), rough=0.78)

    bm_l = bmesh.new()
    uv_l = bm_l.loops.layers.uv.new("UVMap")
    rng = random.Random(909)
    for i in range(26):
        ang = i * 2.39996
        rad = rng.uniform(0.10, 0.36)
        cz = rng.uniform(0.18, 0.46)
        euler = (rng.uniform(0.25, 0.85), rng.uniform(-0.25, 0.25), ang + math.pi / 2)
        add_card(bm_l, uv_l, Vector((math.cos(ang) * rad, math.sin(ang) * rad, cz)), euler, 0.42, 0.42, cup=0.07)

    bmesh.ops.recalc_face_normals(bm_l, faces=bm_l.faces)
    m_l = bpy.data.meshes.new("HydLeaves")
    bm_l.to_mesh(m_l)
    bm_l.free()
    leaves_obj = bpy.data.objects.new("hydrangea_leaves", m_l)
    bpy.context.collection.objects.link(leaves_obj)
    leaves_obj.data.materials.append(leaf_mat)
    transfer_sphere_normals(leaves_obj, Vector((0, 0, 0.35)), (0.52, 0.52, 0.38))

    # Creamy-white conical panicle flower clusters (Limelight Hydrangea)
    bm_b = bmesh.new()
    for i in range(9):
        ang = i * (2 * math.pi / 9) + rng.uniform(-0.25, 0.25)
        rad = 0.12 + (i % 2) * 0.18
        cz = 0.48 + (1 - i % 2) * 0.11 + rng.uniform(-0.04, 0.05)
        base_c = Vector((math.cos(ang) * rad, math.sin(ang) * rad, cz))
        # Each panicle is a cluster of 4 organic florets
        for k in range(4):
            s_bm = bmesh.new()
            r_fl = 0.072 * (1.0 - 0.16 * k)
            bmesh.ops.create_icosphere(s_bm, subdivisions=1, radius=r_fl)
            off = Vector((math.cos(ang) * 0.02 * k, math.sin(ang) * 0.02 * k, k * 0.042))
            bmesh.ops.translate(s_bm, vec=base_c + off, verts=s_bm.verts)
            for f in s_bm.faces:
                f.smooth = True
            tmp = bpy.data.meshes.new("tmp_fl")
            s_bm.to_mesh(tmp)
            s_bm.free()
            bm_b.from_mesh(tmp)
            bpy.data.meshes.remove(tmp)

    m_b = bpy.data.meshes.new("HydBlooms")
    bm_b.to_mesh(m_b)
    bm_b.free()
    blooms_obj = bpy.data.objects.new("hydrangea_blooms", m_b)
    bpy.context.collection.objects.link(blooms_obj)
    blooms_obj.data.materials.append(bloom_mat)

    export_glb([leaves_obj, blooms_obj], "hydrangea_bush.glb")


if __name__ == "__main__":
    build_boxwood_sphere()
    build_hydrangea_bush()
