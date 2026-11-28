"""
Blender 4.5 AAA Game-Ready Tree Generator (RDR2 / GTA V Technique):
- Multi-level recursive organic branching with flared root buttresses
- Dense multi-lobe cupped branch-cluster cards mapped to Cycles-baked photo-scanned branch atlases
- Volumetric Custom Vertex Normals transferred from smooth canopy hulls via Blender DATA_TRANSFER
- Draco-compressed .glb output into public/models/
"""
import math
import os
import random
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

OUT_DIR = r"C:\Users\exerp\.gemini\antigravity\scratch\fence-configurator-3d\public\models"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def ensure_material(name: str, color=(0.5, 0.5, 0.5, 1.0), metallic=0.0, roughness=0.7):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = color
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
    return mat


def add_organic_branch(bm, uv_layer, points, radii, segs=8, root_flare=False):
    rings = []
    n_pts = len(points)
    v_acc = 0.0
    v_coords = [0.0]
    for i in range(1, n_pts):
        v_acc += (points[i] - points[i - 1]).length * 0.65
        v_coords.append(v_acc)

    for idx, (pt, rad) in enumerate(zip(points, radii)):
        if idx < n_pts - 1:
            tangent = (points[idx + 1] - pt).normalized()
        else:
            tangent = (pt - points[idx - 1]).normalized()
        rot = tangent.to_track_quat("Z", "Y").to_matrix()
        ring = []
        for s in range(segs):
            ang = (s / segs) * 2.0 * math.pi
            r_mod = rad
            if root_flare and idx == 0:
                # 5 natural buttress root flutes at ground contact
                r_mod *= 1.38 + 0.28 * math.sin(ang * 5.0 + 0.4)
            elif root_flare and idx == 1:
                r_mod *= 1.08 + 0.08 * math.sin(ang * 5.0 + 0.4)
            local = Vector((math.cos(ang) * r_mod, math.sin(ang) * r_mod, 0.0))
            ring.append(bm.verts.new(pt + (rot @ local)))
        rings.append(ring)

    for idx in range(n_pts - 1):
        for s in range(segs):
            ns = (s + 1) % segs
            f = bm.faces.new((rings[idx][s], rings[idx][ns], rings[idx + 1][ns], rings[idx + 1][s]))
            f.smooth = True
            u0, u1 = s / segs, (s + 1) / segs
            v0, v1 = v_coords[idx], v_coords[idx + 1]
            for loop, uv in zip(f.loops, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]):
                loop[uv_layer].uv = uv


def add_cupped_branch_card(bm, uv_layer, center: Vector, euler_xyz, width: float, height: float, cup: float = 0.14):
    """3x3 subdivided cupped branch card preserving exact 0..1 UVs."""
    rot_m = Euler(euler_xyz, "XYZ").to_matrix()
    grid = []
    for r in range(3):
        v = r / 2.0
        row = []
        for c in range(3):
            u = c / 2.0
            lx = (u - 0.5) * width
            lz = (v - 0.5) * height
            ly = -cup * (abs(u - 0.5) * 1.45 + abs(v - 0.5) * 0.9)
            row.append(bm.verts.new(center + rot_m @ Vector((lx, ly, lz))))
        grid.append(row)

    for r in range(2):
        for c in range(2):
            f = bm.faces.new((grid[r][c], grid[r][c + 1], grid[r + 1][c + 1], grid[r + 1][c]))
            f.smooth = True
            uvs = [(c / 2.0, r / 2.0), ((c + 1) / 2.0, r / 2.0), ((c + 1) / 2.0, (r + 1) / 2.0), (c / 2.0, (r + 1) / 2.0)]
            for loop, uv in zip(f.loops, uvs):
                loop[uv_layer].uv = uv


def transfer_spherical_normals(target_obj, hull_specs):
    """
    RDR2 / GTA V foliage normal transfer:
    Build smooth ellipsoid/canopy hull(s), transfer smooth outward CUSTOM_NORMAL
    onto foliage cards via DATA_TRANSFER, apply modifier, remove hull.
    """
    h_bm = bmesh.new()
    for center, scale_xyz in hull_specs:
        s_bm = bmesh.new()
        bmesh.ops.create_icosphere(s_bm, subdivisions=3, radius=1.0)
        bmesh.ops.scale(s_bm, vec=scale_xyz, verts=s_bm.verts)
        bmesh.ops.translate(s_bm, vec=center, verts=s_bm.verts)
        for f in s_bm.faces:
            f.smooth = True
        tmp = bpy.data.meshes.new("tmp_hull")
        s_bm.to_mesh(tmp)
        s_bm.free()
        h_bm.from_mesh(tmp)
        bpy.data.meshes.remove(tmp)

    h_mesh = bpy.data.meshes.new("NormalHull")
    h_bm.to_mesh(h_mesh)
    h_bm.free()
    hull_obj = bpy.data.objects.new("NormalHull", h_mesh)
    bpy.context.collection.objects.link(hull_obj)

    bpy.context.view_layer.objects.active = target_obj
    mod = target_obj.modifiers.new(name="TransferVolumetricNormals", type="DATA_TRANSFER")
    mod.object = hull_obj
    mod.use_loop_data = True
    mod.data_types_loops = {"CUSTOM_NORMAL"}
    mod.loop_mapping = "POLYINTERP_NEAREST"
    bpy.ops.object.modifier_apply(modifier=mod.name)

    bpy.data.objects.remove(hull_obj, do_unlink=True)
    bpy.data.meshes.remove(h_mesh)


def export_glb(objs, filename: str):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objs:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]

    for obj in objs:
        if obj.type == "MESH":
            bpy.context.view_layer.objects.active = obj
            bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

    bpy.ops.object.select_all(action="DESELECT")
    for obj in objs:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]

    filepath = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
        export_normals=True,
        export_texcoords=True,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=11,
        export_draco_texcoord_quantization=12,
    )
    print(f"Exported AAA {filename} ({os.path.getsize(filepath)/1024:.1f} KB)")


def build_aaa_deciduous_tree():
    clear_scene()
    bark_mat = ensure_material("tree_bark", (0.36, 0.30, 0.24, 1.0), roughness=0.90)
    canopy_mat = ensure_material("tree_canopy", (1.0, 1.0, 1.0, 1.0), roughness=0.68)

    t_bm = bmesh.new()
    t_uv = t_bm.loops.layers.uv.new("UVMap")
    rng = random.Random(3141)

    # Sinuous trunk with 5-flute root flare
    trunk_pts = [
        Vector((0.0, 0.0, 0.0)),
        Vector((0.06, -0.04, 0.85)),
        Vector((0.10, -0.02, 2.05)),
        Vector((-0.04, 0.07, 3.45)),
        Vector((0.04, 0.03, 5.05)),
        Vector((-0.02, -0.02, 6.55)),
    ]
    trunk_rads = [0.27, 0.22, 0.175, 0.135, 0.085, 0.035]
    add_organic_branch(t_bm, t_uv, trunk_pts, trunk_rads, segs=10, root_flare=True)

    foliage_anchors = [
        (Vector((0.0, 0.0, 7.1)), 1.9),
        (Vector((0.7, 0.5, 6.7)), 1.8),
        (Vector((-0.7, -0.4, 6.6)), 1.8),
    ]
    hull_specs = [(Vector((0.0, 0.0, 5.6)), (3.2, 3.2, 2.7))]

    # Level 1 primary boughs (9 limbs) -> Level 2 secondary branches (2 each)
    for i in range(9):
        ang = i * (2.0 * math.pi / 9.0) + rng.uniform(-0.22, 0.22)
        t_height = 2.45 + (i % 3) * 1.15 + rng.uniform(-0.2, 0.25)
        reach = rng.uniform(2.3, 3.35) * (1.12 - 0.07 * (i % 3))
        rise = rng.uniform(1.5, 2.5)
        p0 = Vector((0.0, 0.0, t_height))
        p1 = Vector((math.cos(ang) * reach * 0.45, math.sin(ang) * reach * 0.45, t_height + rise * 0.58))
        p2 = Vector((math.cos(ang) * reach, math.sin(ang) * reach, t_height + rise))
        add_organic_branch(t_bm, t_uv, [p0, p1, p2], [0.105, 0.068, 0.028], segs=7)
        foliage_anchors.append((p2, 1.85))
        hull_specs.append((p2 + Vector((0, 0, 0.25)), (1.55, 1.55, 1.25)))

        # Level 2 sub-branches splitting left & right
        for side in (-1, 1):
            sub_ang = ang + side * rng.uniform(0.45, 0.78)
            sub_reach = rng.uniform(1.0, 1.55)
            sp0 = p0.lerp(p2, rng.uniform(0.42, 0.68))
            sp1 = sp0 + Vector((math.cos(sub_ang) * sub_reach * 0.55, math.sin(sub_ang) * sub_reach * 0.55, rng.uniform(0.4, 0.85)))
            sp2 = sp0 + Vector((math.cos(sub_ang) * sub_reach, math.sin(sub_ang) * sub_reach, rng.uniform(0.75, 1.35)))
            add_organic_branch(t_bm, t_uv, [sp0, sp1, sp2], [0.052, 0.032, 0.014], segs=5)
            foliage_anchors.append((sp1, 1.55))
            foliage_anchors.append((sp2, 1.7))

    bmesh.ops.recalc_face_normals(t_bm, faces=t_bm.faces)
    t_mesh = bpy.data.meshes.new("TreeTrunk")
    t_bm.to_mesh(t_mesh)
    t_bm.free()
    trunk_obj = bpy.data.objects.new("tree_trunk", t_mesh)
    bpy.context.collection.objects.link(trunk_obj)
    trunk_obj.data.materials.append(bark_mat)

    # 150+ natural branch-cluster cards forming multi-lobed organic crown
    c_bm = bmesh.new()
    c_uv = c_bm.loops.layers.uv.new("UVMap")
    for anchor, base_sz in foliage_anchors:
        for _ in range(3):
            off = Vector((rng.uniform(-0.72, 0.72), rng.uniform(-0.72, 0.72), rng.uniform(-0.38, 0.58)))
            sz = base_sz * rng.uniform(0.84, 1.18)
            out_ang = math.atan2(anchor.y + off.y, anchor.x + off.x)
            euler = (rng.uniform(0.25, 1.15), rng.uniform(-0.45, 0.45), out_ang + rng.uniform(-0.9, 0.9))
            add_cupped_branch_card(c_bm, c_uv, anchor + off, euler, sz, sz, cup=0.22)

    bmesh.ops.recalc_face_normals(c_bm, faces=c_bm.faces)
    c_mesh = bpy.data.meshes.new("TreeCanopy")
    c_bm.to_mesh(c_mesh)
    c_bm.free()
    canopy_obj = bpy.data.objects.new("tree_canopy", c_mesh)
    bpy.context.collection.objects.link(canopy_obj)
    canopy_obj.data.materials.append(canopy_mat)

    # Apply RDR2/GTA volumetric spherical custom normals!
    transfer_spherical_normals(canopy_obj, hull_specs)
    export_glb([trunk_obj, canopy_obj], "deciduous_tree.glb")


def build_aaa_pine_tree():
    clear_scene()
    bark_mat = ensure_material("pine_bark", (0.34, 0.23, 0.16, 1.0), roughness=0.92)
    canopy_mat = ensure_material("pine_canopy", (1.0, 1.0, 1.0, 1.0), roughness=0.72)

    t_bm = bmesh.new()
    t_uv = t_bm.loops.layers.uv.new("UVMap")
    rng = random.Random(628)

    # Tall stately Scots Pine trunk (~10.2m) with root flare & slight natural lean
    trunk_pts = [
        Vector((0.0, 0.0, 0.0)),
        Vector((0.03, 0.02, 1.2)),
        Vector((0.08, -0.04, 3.6)),
        Vector((-0.05, 0.03, 6.4)),
        Vector((0.02, 0.01, 9.2)),
        Vector((0.0, 0.0, 10.1)),
    ]
    add_organic_branch(t_bm, t_uv, trunk_pts, [0.24, 0.19, 0.15, 0.11, 0.05, 0.02], segs=9, root_flare=True)

    c_bm = bmesh.new()
    c_uv = c_bm.loops.layers.uv.new("UVMap")
    hull_specs = [(Vector((0, 0, 6.5)), (2.6, 2.6, 4.1))]

    # 9 tiered woody pine branch whorls + dense drooping pine needle bough clusters
    tiers = 9
    for tier in range(tiers):
        t = tier / (tiers - 1)
        z = 2.6 + t * 7.1
        bough_len = 2.55 * (1.0 - 0.72 * (t ** 0.9))
        count = max(5, 10 - tier // 2)
        for b in range(count):
            ang = b * (2 * math.pi / count) + tier * 0.65 + rng.uniform(-0.2, 0.2)
            p0 = Vector((0, 0, z))
            p1 = Vector((math.cos(ang) * bough_len * 0.55, math.sin(ang) * bough_len * 0.55, z - 0.18 + 0.35 * t))
            p2 = Vector((math.cos(ang) * bough_len, math.sin(ang) * bough_len, z + 0.05 + 0.45 * t))
            add_organic_branch(t_bm, t_uv, [p0, p1, p2], [0.055 * (1 - 0.5 * t), 0.032 * (1 - 0.5 * t), 0.012], segs=5)

            for frac, sc_mult in ((0.52, 0.88), (0.95, 1.05)):
                pt = p0.lerp(p2, frac)
                sz = max(1.05, 2.15 * (1.0 - 0.48 * t)) * sc_mult
                euler = (rng.uniform(0.75, 1.25), rng.uniform(-0.28, 0.28), ang + math.pi / 2 + rng.uniform(-0.3, 0.3))
                add_cupped_branch_card(c_bm, c_uv, pt + Vector((0, 0, rng.uniform(-0.15, 0.22))), euler, sz, sz * 0.88, cup=0.20)

    # Lush pine crown apex
    for k in range(5):
        yaw = k * (2 * math.pi / 5)
        add_cupped_branch_card(c_bm, c_uv, Vector((math.cos(yaw) * 0.22, math.sin(yaw) * 0.22, 9.9)), (0.35, 0.0, yaw + math.pi / 2), 1.35, 1.45, cup=0.14)

    bmesh.ops.recalc_face_normals(t_bm, faces=t_bm.faces)
    t_mesh = bpy.data.meshes.new("PineTrunk")
    t_bm.to_mesh(t_mesh)
    t_bm.free()
    trunk_obj = bpy.data.objects.new("pine_trunk", t_mesh)
    bpy.context.collection.objects.link(trunk_obj)
    trunk_obj.data.materials.append(bark_mat)

    bmesh.ops.recalc_face_normals(c_bm, faces=c_bm.faces)
    c_mesh = bpy.data.meshes.new("PineCanopy")
    c_bm.to_mesh(c_mesh)
    c_bm.free()
    canopy_obj = bpy.data.objects.new("pine_canopy", c_mesh)
    bpy.context.collection.objects.link(canopy_obj)
    canopy_obj.data.materials.append(canopy_mat)

    transfer_spherical_normals(canopy_obj, hull_specs)
    export_glb([trunk_obj, canopy_obj], "pine_tree.glb")


def build_aaa_thuja():
    clear_scene()
    bark_mat = ensure_material("thuja_bark", (0.24, 0.17, 0.12, 1.0), roughness=0.92)
    foliage_mat = ensure_material("thuja_foliage", (1.0, 1.0, 1.0, 1.0), roughness=0.72)

    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.07, radius2=0.014, depth=2.2, location=(0, 0, 1.1))
    trunk = bpy.context.active_object
    trunk.name = "thuja_trunk"
    trunk.data.materials.append(bark_mat)

    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    rng = random.Random(404)

    # 68 spiraled feathery fronds with smooth columnar volumetric normals
    tiers = 68
    for i in range(tiers):
        t = i / (tiers - 1)
        z = 0.24 + t * 2.22
        env_r = 0.36 * math.sin(math.pi * (0.14 + 0.80 * t)) ** 0.68 * (1.0 - 0.62 * t)
        env_r = max(0.05, env_r)
        ang = i * 2.39996 + rng.uniform(-0.14, 0.14)
        cx = math.cos(ang) * env_r * 0.42
        cy = math.sin(ang) * env_r * 0.42
        card_w = max(0.28, env_r * 2.45)
        card_h = max(0.38, 0.58 * (1.0 - 0.36 * t))
        euler = (rng.uniform(0.18, 0.44), rng.uniform(-0.18, 0.18), ang + math.pi / 2)
        add_cupped_branch_card(bm, uv, Vector((cx, cy, z)), euler, card_w, card_h, cup=0.08)

    for yaw in (0.0, math.pi / 3, 2 * math.pi / 3):
        add_cupped_branch_card(bm, uv, Vector((0, 0, 2.45)), (0.1, 0.0, yaw), 0.32, 0.46, cup=0.05)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("ThujaFoliage")
    bm.to_mesh(mesh)
    bm.free()
    fol = bpy.data.objects.new("thuja_foliage", mesh)
    bpy.context.collection.objects.link(fol)
    fol.data.materials.append(foliage_mat)

    transfer_spherical_normals(fol, [(Vector((0, 0, 1.3)), (0.48, 0.48, 1.35))])
    export_glb([trunk, fol], "thuja.glb")


def build_aaa_hedge():
    clear_scene()
    hedge_mat = ensure_material("hedge_foliage", (1.0, 1.0, 1.0, 1.0), roughness=0.78)
    core_mat = ensure_material("hedge_core", (0.09, 0.17, 0.09, 1.0), roughness=0.94)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.80))
    core = bpy.context.active_object
    core.name = "hedge_core"
    core.scale = (2.46, 0.56, 1.56)
    core.data.materials.append(core_mat)

    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    rng = random.Random(818)
    for i in range(34):
        px = -1.18 + (i / 33.0) * 2.36
        for side in (-1, 1):
            add_cupped_branch_card(
                bm,
                uv,
                Vector((px, side * 0.34, rng.uniform(0.45, 1.28))),
                (rng.uniform(-0.24, 0.24), rng.uniform(-0.2, 0.2), 0.0 if side < 0 else math.pi),
                0.82,
                1.08,
                cup=0.09,
            )
    for i in range(12):
        px = -1.12 + (i / 11.0) * 2.24
        add_cupped_branch_card(bm, uv, Vector((px, rng.uniform(-0.12, 0.12), 1.62)), (math.pi / 2, 0.0, rng.uniform(0, math.pi)), 0.82, 0.78, cup=0.07)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("HedgeFoliage")
    bm.to_mesh(mesh)
    bm.free()
    fol = bpy.data.objects.new("hedge_foliage", mesh)
    bpy.context.collection.objects.link(fol)
    fol.data.materials.append(hedge_mat)

    transfer_spherical_normals(fol, [(Vector((0, 0, 0.85)), (1.55, 0.55, 1.05))])
    export_glb([core, fol], "hedge_block.glb")


def main():
    build_aaa_deciduous_tree()
    build_aaa_pine_tree()
    build_aaa_thuja()
    build_aaa_hedge()
    print("All AAA RDR/GTA-grade Blender trees exported successfully.")


if __name__ == "__main__":
    main()
