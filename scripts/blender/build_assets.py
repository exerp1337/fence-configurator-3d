"""
Modular Blender 4.5 asset generator for the 3D Fence Configurator.
Generates UV-unwrapped, beveled, scale-applied (1:1 meters) Draco-compressed .glb models
into public/models/.

Run:
  blender --background --python scripts/blender/build_assets.py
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


def ensure_material(name: str, color=(0.5, 0.5, 0.5, 1.0), metallic=0.0, roughness=0.5):
    mat = bpy.data.materials.get(name)
    if mat is None:
        mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = color
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
    return mat


def finalize_and_export(objs, filename: str, apply_bevel_uv: bool = True):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objs:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]

    for obj in objs:
        if obj.type != "MESH":
            continue
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        if apply_bevel_uv:
            bpy.ops.object.mode_set(mode="EDIT")
            bpy.ops.mesh.select_all(action="SELECT")
            bpy.ops.uv.cube_project(cube_size=1.0)
            bpy.ops.object.mode_set(mode="OBJECT")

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
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
    )
    size_kb = os.path.getsize(filepath) / 1024.0
    print(f"Exported {filename} ({size_kb:.1f} KB)")


def add_bevel_mod(obj, width=0.004, segments=2):
    mod = obj.modifiers.new(name="Bevel", type="BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(30.0)


# ---------------------------------------------------------------------------
# 1. Split-face Besser Block (0.38 x 0.38 x 0.19 m, bottom-center origin)
# ---------------------------------------------------------------------------
def build_besser_block():
    clear_scene()
    mat = ensure_material("besser_stone", (0.55, 0.54, 0.52, 1.0), metallic=0.03, roughness=0.88)

    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    # Scale to 0.38 x 0.38 x 0.19 and place bottom at z=0
    bmesh.ops.scale(bm, vec=(0.38, 0.38, 0.19), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(0.0, 0.0, 0.095), verts=bm.verts)

    # Subdivide side faces for realistic split-face rock relief
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=5, use_grid_fill=True)

    rng = random.Random(42)
    for v in bm.verts:
        # Leave top and bottom mortar edges crisp & flat, displace inner side faces
        z_frac = v.co.z / 0.19
        edge_fade = min(z_frac, 1.0 - z_frac) * 4.5
        edge_fade = max(0.0, min(1.0, edge_fade))
        on_x_face = abs(abs(v.co.x) - 0.19) < 0.002
        on_y_face = abs(abs(v.co.y) - 0.19) < 0.002
        if (on_x_face or on_y_face) and edge_fade > 0.05:
            chip = rng.uniform(-0.006, 0.011) * edge_fade
            if on_x_face:
                v.co.x += math.copysign(chip, v.co.x)
            if on_y_face:
                v.co.y += math.copysign(chip, v.co.y)

    # Subtle recessed mortar chamfer at top & bottom
    for v in bm.verts:
        if v.co.z < 0.006 or v.co.z > 0.184:
            v.co.x *= 0.985
            v.co.y *= 0.985

    mesh = bpy.data.meshes.new("BesserBlock")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("besser_block", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    finalize_and_export([obj], "besser_block.glb")


# ---------------------------------------------------------------------------
# 2. Architectural Besser Cap + LED Diffuser Groove
# ---------------------------------------------------------------------------
def build_besser_cap():
    clear_scene()
    cap_mat = ensure_material("cap_concrete", (0.24, 0.26, 0.29, 1.0), metallic=0.25, roughness=0.55)
    led_mat = ensure_material("led_diffuser", (1.0, 0.85, 0.65, 1.0), metallic=0.0, roughness=0.25)

    # Main overhanging pyramid cap with drip-edge skirt (bottom at z=0)
    bm = bmesh.new()
    # Base slab 0.44 x 0.44 x 0.036
    v0 = bm.verts.new((-0.22, -0.22, 0.0))
    v1 = bm.verts.new((0.22, -0.22, 0.0))
    v2 = bm.verts.new((0.22, 0.22, 0.0))
    v3 = bm.verts.new((-0.22, 0.22, 0.0))

    v4 = bm.verts.new((-0.22, -0.22, 0.036))
    v5 = bm.verts.new((0.22, -0.22, 0.036))
    v6 = bm.verts.new((0.22, 0.22, 0.036))
    v7 = bm.verts.new((-0.22, 0.22, 0.036))

    # Pyramid ridge top 0.08 x 0.08 at z=0.088
    v8 = bm.verts.new((-0.035, -0.035, 0.088))
    v9 = bm.verts.new((0.035, -0.035, 0.088))
    v10 = bm.verts.new((0.035, 0.035, 0.088))
    v11 = bm.verts.new((-0.035, 0.035, 0.088))

    bm.faces.new((v0, v3, v2, v1))
    bm.faces.new((v0, v1, v5, v4))
    bm.faces.new((v1, v2, v6, v5))
    bm.faces.new((v2, v3, v7, v6))
    bm.faces.new((v3, v0, v4, v7))
    bm.faces.new((v4, v5, v9, v8))
    bm.faces.new((v5, v6, v10, v9))
    bm.faces.new((v6, v7, v11, v10))
    bm.faces.new((v7, v4, v8, v11))
    bm.faces.new((v8, v9, v10, v11))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    mesh = bpy.data.meshes.new("BesserCap")
    bm.to_mesh(mesh)
    bm.free()

    cap_obj = bpy.data.objects.new("besser_cap", mesh)
    bpy.context.collection.objects.link(cap_obj)
    cap_obj.data.materials.append(cap_mat)
    add_bevel_mod(cap_obj, width=0.004, segments=2)

    # LED diffuser ring recessed just under cap skirt
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, -0.004))
    led_obj = bpy.context.active_object
    led_obj.name = "led_diffuser"
    led_obj.scale = (0.405, 0.405, 0.011)
    led_obj.data.materials.append(led_mat)

    finalize_and_export([cap_obj, led_obj], "besser_cap.glb")


# ---------------------------------------------------------------------------
# 3. Compact Metal Post Caps (60x60 and 80x80 strictly in footprint)
# ---------------------------------------------------------------------------
def build_metal_cap(size_m: float, filename: str):
    clear_scene()
    cap_mat = ensure_material("metal_cap", (0.20, 0.22, 0.25, 1.0), metallic=0.65, roughness=0.42)
    led_mat = ensure_material("led_diffuser", (1.0, 0.85, 0.65, 1.0), metallic=0.0, roughness=0.25)

    hw = (size_m + 0.008) / 2.0
    bm = bmesh.new()
    v0 = bm.verts.new((-hw, -hw, 0.0))
    v1 = bm.verts.new((hw, -hw, 0.0))
    v2 = bm.verts.new((hw, hw, 0.0))
    v3 = bm.verts.new((-hw, hw, 0.0))
    v4 = bm.verts.new((-hw, -hw, 0.014))
    v5 = bm.verts.new((hw, -hw, 0.014))
    v6 = bm.verts.new((hw, hw, 0.014))
    v7 = bm.verts.new((-hw, hw, 0.014))
    top = bm.verts.new((0.0, 0.0, 0.032))

    bm.faces.new((v0, v3, v2, v1))
    bm.faces.new((v0, v1, v5, v4))
    bm.faces.new((v1, v2, v6, v5))
    bm.faces.new((v2, v3, v7, v6))
    bm.faces.new((v3, v0, v4, v7))
    bm.faces.new((v4, v5, top))
    bm.faces.new((v5, v6, top))
    bm.faces.new((v6, v7, top))
    bm.faces.new((v7, v4, top))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    mesh = bpy.data.meshes.new("MetalCap")
    bm.to_mesh(mesh)
    bm.free()

    cap_obj = bpy.data.objects.new("metal_cap", mesh)
    bpy.context.collection.objects.link(cap_obj)
    cap_obj.data.materials.append(cap_mat)
    add_bevel_mod(cap_obj, width=0.0018, segments=2)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, -0.004))
    led_obj = bpy.context.active_object
    led_obj.name = "led_diffuser"
    led_obj.scale = (size_m + 0.002, size_m + 0.002, 0.008)
    led_obj.data.materials.append(led_mat)

    finalize_and_export([cap_obj, led_obj], filename)


# ---------------------------------------------------------------------------
# 4. Sliding Gate Motor Drive Unit
# ---------------------------------------------------------------------------
def build_gate_motor():
    clear_scene()
    body_mat = ensure_material("motor_body", (0.15, 0.17, 0.20, 1.0), metallic=0.55, roughness=0.45)
    hood_mat = ensure_material("motor_hood", (0.28, 0.31, 0.36, 1.0), metallic=0.65, roughness=0.38)
    steel_mat = ensure_material("motor_steel", (0.68, 0.72, 0.76, 1.0), metallic=0.88, roughness=0.28)

    objs = []
    # Base mounting plate
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.012))
    base = bpy.context.active_object
    base.scale = (0.30, 0.22, 0.024)
    base.data.materials.append(steel_mat)
    add_bevel_mod(base, 0.003, 2)
    objs.append(base)

    # Lower cast aluminum housing
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.115))
    lower = bpy.context.active_object
    lower.scale = (0.25, 0.17, 0.18)
    lower.data.materials.append(body_mat)
    add_bevel_mod(lower, 0.008, 2)
    objs.append(lower)

    # Sloped upper protective cover
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.225))
    hood = bpy.context.active_object
    hood.scale = (0.265, 0.185, 0.07)
    hood.data.materials.append(hood_mat)
    add_bevel_mod(hood, 0.012, 3)
    objs.append(hood)

    # Pinion gear wheel protruding toward +Y (gate side in Blender -> -Z/rack in scene)
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.042, depth=0.028, location=(0, 0.108, 0.115))
    gear = bpy.context.active_object
    gear.rotation_euler = (math.pi / 2, 0, 0)
    gear.data.materials.append(steel_mat)
    # Extrude gear teeth around circumference
    bpy.context.view_layer.objects.active = gear
    bpy.ops.object.mode_set(mode="EDIT")
    bm = bmesh.from_edit_mesh(gear.data)
    bm.faces.ensure_lookup_table()
    side_faces = [f for f in bm.faces if abs(f.normal.z) < 0.5]
    for idx, f in enumerate(side_faces):
        if idx % 2 == 0:
            res = bmesh.ops.extrude_face_region(bm, geom=[f])
            verts = [e for e in res["geom"] if isinstance(e, bmesh.types.BMVert)]
            n = f.normal.normalized()
            bmesh.ops.translate(bm, vec=n * 0.008, verts=verts)
    bmesh.update_edit_mesh(gear.data)
    bpy.ops.object.mode_set(mode="OBJECT")
    objs.append(gear)

    finalize_and_export(objs, "gate_motor.glb")


# ---------------------------------------------------------------------------
# 5. Galvanized Gear Rack Segment (1.0m) & C-Channel Rail Profile (1.0m)
# ---------------------------------------------------------------------------
def build_gate_rack_segment():
    clear_scene()
    steel_mat = ensure_material("rack_galv", (0.72, 0.75, 0.79, 1.0), metallic=0.86, roughness=0.30)

    bm = bmesh.new()
    # Spine bar (1.0m along X, bottom at z=0)
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(1.0, 0.012, 0.018), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(0.0, 0.0, 0.009), verts=bm.verts)

    # 38 trapezoidal teeth along top
    teeth = 38
    pitch = 1.0 / teeth
    for i in range(teeth):
        cx = -0.5 + (i + 0.5) * pitch
        t_bm = bmesh.new()
        bmesh.ops.create_cube(t_bm, size=1.0)
        bmesh.ops.scale(t_bm, vec=(pitch * 0.52, 0.012, 0.009), verts=t_bm.verts)
        bmesh.ops.translate(t_bm, vec=(cx, 0.0, 0.0225), verts=t_bm.verts)
        mesh_tmp = bpy.data.meshes.new("tmp")
        t_bm.to_mesh(mesh_tmp)
        t_bm.free()
        bm.from_mesh(mesh_tmp)
        bpy.data.meshes.remove(mesh_tmp)

    # 3 mounting boss standoffs
    for sx in (-0.36, 0.0, 0.36):
        b_bm = bmesh.new()
        bmesh.ops.create_cone(b_bm, cap_ends=True, cap_tris=False, segments=10, radius1=0.009, radius2=0.009, depth=0.022)
        bmesh.ops.rotate(b_bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, "X"), verts=b_bm.verts)
        bmesh.ops.translate(b_bm, vec=(sx, 0.015, 0.010), verts=b_bm.verts)
        m_tmp = bpy.data.meshes.new("tmp_b")
        b_bm.to_mesh(m_tmp)
        b_bm.free()
        bm.from_mesh(m_tmp)
        bpy.data.meshes.remove(m_tmp)

    mesh = bpy.data.meshes.new("GateRack")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("gate_rack_segment", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(steel_mat)
    finalize_and_export([obj], "gate_rack_segment.glb")


def build_gate_rail_profile():
    clear_scene()
    galv_mat = ensure_material("rail_galv", (0.68, 0.72, 0.76, 1.0), metallic=0.82, roughness=0.33)

    # C-profile cross-section extruded 1.0m along X
    # Cross-section in YZ plane (width 0.072 in Y, height 0.068 in Z, bottom slot 0.022)
    pts = [
        (-0.011, 0.0),
        (-0.028, 0.0),
        (-0.036, 0.012),
        (-0.036, 0.056),
        (-0.024, 0.068),
        (0.024, 0.068),
        (0.036, 0.056),
        (0.036, 0.012),
        (0.028, 0.0),
        (0.011, 0.0),
        (0.011, 0.008),
        (0.024, 0.008),
        (0.028, 0.015),
        (0.028, 0.052),
        (0.020, 0.060),
        (-0.020, 0.060),
        (-0.028, 0.052),
        (-0.028, 0.015),
        (-0.024, 0.008),
        (-0.011, 0.008),
    ]
    bm = bmesh.new()
    verts_a = [bm.verts.new((-0.5, y, z)) for (y, z) in pts]
    verts_b = [bm.verts.new((0.5, y, z)) for (y, z) in pts]
    bm.faces.new(verts_a[::-1])
    bm.faces.new(verts_b)
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((verts_a[i], verts_a[j], verts_b[j], verts_b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    mesh = bpy.data.meshes.new("GateRail")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("gate_rail_profile", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(galv_mat)
    finalize_and_export([obj], "gate_rail_profile.glb")


# ---------------------------------------------------------------------------
# 6. Beacon Lamp, Wicket Hardware, Address Plaque
# ---------------------------------------------------------------------------
def build_beacon_lamp():
    clear_scene()
    base_mat = ensure_material("beacon_base", (0.14, 0.15, 0.17, 1.0), metallic=0.6, roughness=0.45)
    dome_mat = ensure_material("lamp_dome", (1.0, 0.56, 0.12, 1.0), metallic=0.05, roughness=0.22)

    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.036, depth=0.042, location=(0, 0, 0.021))
    base = bpy.context.active_object
    base.name = "lamp_base"
    base.data.materials.append(base_mat)
    add_bevel_mod(base, 0.002, 2)

    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.028, depth=0.052, location=(0, 0, 0.068))
    dome = bpy.context.active_object
    dome.name = "lamp_dome"
    dome.data.materials.append(dome_mat)
    add_bevel_mod(dome, 0.006, 3)

    finalize_and_export([base, dome], "beacon_lamp.glb")


def build_wicket_hardware():
    clear_scene()
    steel_mat = ensure_material("hw_stainless", (0.78, 0.80, 0.84, 1.0), metallic=0.90, roughness=0.24)
    dark_mat = ensure_material("hw_cylinder", (0.18, 0.20, 0.22, 1.0), metallic=0.75, roughness=0.35)

    objs = []
    # Escutcheon plates (front & back at Y = +-0.028)
    for sign in (1, -1):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, sign * 0.028, 0))
        plate = bpy.context.active_object
        plate.scale = (0.036, 0.008, 0.175)
        plate.data.materials.append(steel_mat)
        add_bevel_mod(plate, 0.002, 2)
        objs.append(plate)

        # Lever neck collar
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.011, depth=0.026, location=(0, sign * 0.044, 0.036))
        neck = bpy.context.active_object
        neck.rotation_euler = (math.pi / 2, 0, 0)
        neck.data.materials.append(steel_mat)
        objs.append(neck)

        # Contoured ergonomic lever handle
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(-0.052, sign * 0.058, 0.036))
        lever = bpy.context.active_object
        lever.scale = (0.118, 0.014, 0.018)
        lever.data.materials.append(steel_mat)
        add_bevel_mod(lever, 0.004, 2)
        objs.append(lever)

    # Lock cylinder
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.011, depth=0.068, location=(0, 0, -0.042))
    cyl = bpy.context.active_object
    cyl.rotation_euler = (math.pi / 2, 0, 0)
    cyl.data.materials.append(dark_mat)
    objs.append(cyl)

    finalize_and_export(objs, "wicket_hardware.glb")


def build_address_plaque():
    clear_scene()
    frame_mat = ensure_material("plaque_frame", (0.16, 0.18, 0.21, 1.0), metallic=0.72, roughness=0.35)
    face_mat = ensure_material("plaque_face", (0.95, 0.94, 0.90, 1.0), metallic=0.10, roughness=0.40)

    objs = []
    # Outer beveled architectural frame (0.25 x 0.014 x 0.16 in Blender X,Y,Z -> front faces -Y? Wait: front of fence is +Z in Three.js = -Y in Blender!)
    # Let's align front face toward -Y in Blender (which becomes +Z in Three.js with export_yup=True!)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, -0.008, 0))
    frame = bpy.context.active_object
    frame.name = "plaque_frame"
    frame.scale = (0.255, 0.012, 0.165)
    frame.data.materials.append(frame_mat)
    add_bevel_mod(frame, 0.003, 2)
    objs.append(frame)

    # 4 corner standoff pins
    for sx in (-0.112, 0.112):
        for sz in (-0.068, 0.068):
            bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.0045, depth=0.014, location=(sx, -0.014, sz))
            pin = bpy.context.active_object
            pin.rotation_euler = (math.pi / 2, 0, 0)
            pin.data.materials.append(frame_mat)
            objs.append(pin)

    # Planar front face mesh with exact 0..1 UVs (no cube_project!)
    bm = bmesh.new()
    v0 = bm.verts.new((-0.115, -0.0155, -0.072))
    v1 = bm.verts.new((0.115, -0.0155, -0.072))
    v2 = bm.verts.new((0.115, -0.0155, 0.072))
    v3 = bm.verts.new((-0.115, -0.0155, 0.072))
    f = bm.faces.new((v0, v1, v2, v3))
    uv_layer = bm.loops.layers.uv.new("UVMap")
    uvs = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]
    for loop, uv in zip(f.loops, uvs):
        loop[uv_layer].uv = uv
    mesh = bpy.data.meshes.new("PlaqueFace")
    bm.to_mesh(mesh)
    bm.free()

    face_obj = bpy.data.objects.new("plaque_face", mesh)
    bpy.context.collection.objects.link(face_obj)
    face_obj.data.materials.append(face_mat)
    objs.append(face_obj)

    finalize_and_export(objs, "address_plaque.glb", apply_bevel_uv=False)


# ---------------------------------------------------------------------------
# 7. Precision Fence Infill Profiles (for R3F Instancing)
# ---------------------------------------------------------------------------
def build_louver_z():
    clear_scene()
    mat = ensure_material("louver_steel", (0.24, 0.27, 0.30, 1.0), metallic=0.45, roughness=0.42)

    # Precision folded Z-louver cross-section in YZ plane, extruded 1.0m along X
    # Front (street) is -Y in Blender -> +Z in Three.js; ~40.2 deg downward slope toward street
    pts = [
        (0.026, 0.0315),
        (0.026, 0.0215),
        (-0.026, -0.0225),
        (-0.029, -0.0225),
        (-0.029, -0.0315),
        (-0.0265, -0.0315),
        (-0.0265, -0.0250),
        (0.0285, 0.0205),
        (0.0285, 0.0315),
    ]
    bm = bmesh.new()
    va = [bm.verts.new((-0.5, y, z)) for (y, z) in pts]
    vb = [bm.verts.new((0.5, y, z)) for (y, z) in pts]
    bm.faces.new(va[::-1])
    bm.faces.new(vb)
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((va[i], va[j], vb[j], vb[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    mesh = bpy.data.meshes.new("LouverZ")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("louver_z", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    finalize_and_export([obj], "louver_z.glb")


def build_picket_shtaketnik():
    clear_scene()
    mat = ensure_material("picket_steel", (0.24, 0.27, 0.30, 1.0), metallic=0.45, roughness=0.42)

    # Cross-section in XY plane (0.115m wide along X with M-flute & rolled hems), extruded 1.0m along Z (z=0..1)
    profile_x = [-0.057, -0.053, -0.036, -0.022, -0.012, 0.012, 0.022, 0.036, 0.053, 0.057]
    profile_y = [-0.004, -0.008, -0.008, 0.007, 0.007, 0.007, 0.007, -0.008, -0.008, -0.004]
    thick = 0.0025

    bm = bmesh.new()
    rows = 14
    grid_front = []
    grid_back = []
    for r in range(rows + 1):
        t = r / rows
        z = -0.5 + t * 1.0
        # Rounded trapezoid top taper near t > 0.94
        width_scale = 1.0
        if t > 0.94:
            k = (t - 0.94) / 0.06
            width_scale = math.sqrt(max(0.08, 1.0 - 0.65 * k * k))
        rf = []
        rb = []
        for px, py in zip(profile_x, profile_y):
            rf.append(bm.verts.new((px * width_scale, py - thick / 2, z)))
            rb.append(bm.verts.new((px * width_scale, py + thick / 2, z)))
        grid_front.append(rf)
        grid_back.append(rb)

    m = len(profile_x)
    for r in range(rows):
        for c in range(m - 1):
            bm.faces.new((grid_front[r][c], grid_front[r][c + 1], grid_front[r + 1][c + 1], grid_front[r + 1][c]))
            bm.faces.new((grid_back[r][c + 1], grid_back[r][c], grid_back[r + 1][c], grid_back[r + 1][c + 1]))
        # Side edges
        bm.faces.new((grid_back[r][0], grid_front[r][0], grid_front[r + 1][0], grid_back[r + 1][0]))
        bm.faces.new((grid_front[r][-1], grid_back[r][-1], grid_back[r + 1][-1], grid_front[r + 1][-1]))

    # Top and bottom caps
    for c in range(m - 1):
        bm.faces.new((grid_front[0][c + 1], grid_front[0][c], grid_back[0][c], grid_back[0][c + 1]))
        bm.faces.new((grid_front[-1][c], grid_front[-1][c + 1], grid_back[-1][c + 1], grid_back[-1][c]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("Picket")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("picket_shtaketnik", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    finalize_and_export([obj], "picket_shtaketnik.glb")


def build_profnastil_unit():
    clear_scene()
    mat = ensure_material("profnastil_steel", (0.24, 0.27, 0.30, 1.0), metallic=0.45, roughness=0.42)

    # 1.0m wide x 1.0m tall C20 trapezoidal wave sheet (centered at 0,0,0)
    waves = 7
    pitch = 1.0 / waves
    pts_x = []
    pts_y = []
    for w in range(waves):
        x0 = -0.5 + w * pitch
        pts_x.extend([x0, x0 + pitch * 0.22, x0 + pitch * 0.36, x0 + pitch * 0.64, x0 + pitch * 0.78])
        pts_y.extend([-0.009, -0.009, 0.009, 0.009, -0.009])
    pts_x.append(0.5)
    pts_y.append(-0.009)

    bm = bmesh.new()
    bot = [bm.verts.new((px, py, -0.5)) for px, py in zip(pts_x, pts_y)]
    top = [bm.verts.new((px, py, 0.5)) for px, py in zip(pts_x, pts_y)]
    for i in range(len(pts_x) - 1):
        bm.faces.new((bot[i], bot[i + 1], top[i + 1], top[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    mesh = bpy.data.meshes.new("ProfnastilUnit")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("profnastil_unit", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    finalize_and_export([obj], "profnastil_unit.glb")


def build_mesh3d_panel_unit():
    clear_scene()
    mat = ensure_material("mesh3d_wire", (0.24, 0.27, 0.30, 1.0), metallic=0.45, roughness=0.42)

    bm = bmesh.new()

    def add_wire_segment(p1: Vector, p2: Vector, radius=0.0028, segs=6):
        vec = p2 - p1
        length = vec.length
        if length < 1e-5:
            return
        mid = (p1 + p2) * 0.5
        rot = vec.normalized().to_track_quat("Z", "Y").to_matrix()
        w_bm = bmesh.new()
        bmesh.ops.create_cone(w_bm, cap_ends=True, cap_tris=False, segments=segs, radius1=radius, radius2=radius, depth=length)
        bmesh.ops.rotate(w_bm, cent=(0, 0, 0), matrix=rot, verts=w_bm.verts)
        bmesh.ops.translate(w_bm, vec=mid, verts=w_bm.verts)
        tmp = bpy.data.meshes.new("tmp_w")
        w_bm.to_mesh(tmp)
        w_bm.free()
        bm.from_mesh(tmp)
        bpy.data.meshes.remove(tmp)

    # Vertical wires (16 columns across 1.0m) with 2 V-ribs along Z (0..1)
    v_cols = 16
    rib_z = [0.28, 0.72]
    for i in range(v_cols):
        x = -0.48 + (i / (v_cols - 1)) * 0.96
        pts = [Vector((x, 0.0, 0.0))]
        for rz in rib_z:
            pts.append(Vector((x, 0.0, rz - 0.045)))
            pts.append(Vector((x, -0.036, rz)))
            pts.append(Vector((x, 0.0, rz + 0.045)))
        pts.append(Vector((x, 0.0, 1.0)))
        for k in range(len(pts) - 1):
            add_wire_segment(pts[k], pts[k + 1], radius=0.0026, segs=6)

    # Horizontal wires (field + V-rib apexes)
    h_zs = [0.04, 0.16, 0.28, 0.42, 0.56, 0.72, 0.85, 0.97]
    for hz in h_zs:
        y = -0.036 if hz in rib_z else 0.003
        add_wire_segment(Vector((-0.5, y, hz)), Vector((0.5, y, hz)), radius=0.0028, segs=6)

    mesh = bpy.data.meshes.new("Mesh3DUnit")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("mesh3d_panel_unit", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    finalize_and_export([obj], "mesh3d_panel_unit.glb")


# ---------------------------------------------------------------------------
# 8. Environment: Botanical Trees, Thuja, Shrub, Grass, Gravel Bed, Bollard
# ---------------------------------------------------------------------------
def add_curved_uv_card(bm, uv_layer, center: Vector, euler_xyz, width: float, height: float, cup: float = 0.06):
    """Add a 3x3 cupped foliage quad card with exact 0..1 UVs."""
    rot_m = Euler(euler_xyz, "XYZ").to_matrix()
    cols, rows = 2, 2
    grid = []
    for r in range(rows + 1):
        v_coord = r / rows
        row_verts = []
        for c in range(cols + 1):
            u_coord = c / cols
            lx = (u_coord - 0.5) * width
            lz = (v_coord - 0.5) * height
            # Subtle 3D cupping so light catches from every angle
            ly = -cup * (abs(u_coord - 0.5) * 1.4 + abs(v_coord - 0.5) * 0.8)
            world_p = center + (rot_m @ Vector((lx, ly, lz)))
            row_verts.append(bm.verts.new(world_p))
        grid.append(row_verts)

    for r in range(rows):
        for c in range(cols):
            f = bm.faces.new((grid[r][c], grid[r][c + 1], grid[r + 1][c + 1], grid[r + 1][c]))
            uvs = [
                (c / cols, r / rows),
                ((c + 1) / cols, r / rows),
                ((c + 1) / cols, (r + 1) / rows),
                (c / cols, (r + 1) / rows),
            ]
            for loop, uv in zip(f.loops, uvs):
                loop[uv_layer].uv = uv


def add_tapered_branch(bm, uv_layer, points, radii, segs=7):
    rings = []
    n_pts = len(points)
    for idx, (pt, rad) in enumerate(zip(points, radii)):
        if idx < n_pts - 1:
            tangent = (points[idx + 1] - pt).normalized()
        else:
            tangent = (pt - points[idx - 1]).normalized()
        rot = tangent.to_track_quat("Z", "Y").to_matrix()
        ring = []
        for s in range(segs):
            ang = (s / segs) * 2.0 * math.pi
            local = Vector((math.cos(ang) * rad, math.sin(ang) * rad, 0.0))
            ring.append(bm.verts.new(pt + (rot @ local)))
        rings.append(ring)

    for idx in range(n_pts - 1):
        for s in range(segs):
            ns = (s + 1) % segs
            f = bm.faces.new((rings[idx][s], rings[idx][ns], rings[idx + 1][ns], rings[idx + 1][s]))
            v0 = idx / max(1, n_pts - 1)
            v1 = (idx + 1) / max(1, n_pts - 1)
            u0 = s / segs
            u1 = (s + 1) / segs
            for loop, uv in zip(f.loops, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]):
                loop[uv_layer].uv = uv


def build_thuja():
    clear_scene()
    bark_mat = ensure_material("thuja_bark", (0.24, 0.17, 0.12, 1.0), metallic=0.0, roughness=0.92)
    foliage_mat = ensure_material("thuja_foliage", (1.0, 1.0, 1.0, 1.0), metallic=0.02, roughness=0.82)

    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.075, radius2=0.015, depth=2.15, location=(0, 0, 1.075))
    trunk = bpy.context.active_object
    trunk.name = "thuja_trunk"
    trunk.data.materials.append(bark_mat)

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    rng = random.Random(108)

    # 44 spiraled overlapping needle-spray cards forming columnar Smaragd silhouette
    tiers = 44
    for i in range(tiers):
        t = i / (tiers - 1)
        z = 0.28 + t * 2.12
        env_r = 0.34 * math.sin(math.pi * (0.14 + 0.80 * t)) ** 0.72 * (1.0 - 0.62 * t)
        env_r = max(0.05, env_r)
        ang = i * 2.39996 + rng.uniform(-0.18, 0.18)
        cx = math.cos(ang) * env_r * 0.45
        cy = math.sin(ang) * env_r * 0.45
        card_w = max(0.28, env_r * 2.35)
        card_h = max(0.38, 0.56 * (1.0 - 0.38 * t))
        # Tilt outward slightly and face radially around stem
        euler = (rng.uniform(0.18, 0.42), rng.uniform(-0.15, 0.15), ang + math.pi / 2)
        add_curved_uv_card(bm, uv_layer, Vector((cx, cy, z)), euler, card_w, card_h, cup=0.07)

    # Crossed apex sprays at top
    for yaw in (0.0, math.pi / 2.0):
        add_curved_uv_card(bm, uv_layer, Vector((0, 0, 2.36)), (0.08, 0.0, yaw), 0.34, 0.48, cup=0.04)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("ThujaFoliage")
    bm.to_mesh(mesh)
    bm.free()

    foliage = bpy.data.objects.new("thuja_foliage", mesh)
    bpy.context.collection.objects.link(foliage)
    foliage.data.materials.append(foliage_mat)

    finalize_and_export([trunk, foliage], "thuja.glb", apply_bevel_uv=False)


def build_deciduous_tree():
    clear_scene()
    bark_mat = ensure_material("tree_bark", (0.34, 0.27, 0.21, 1.0), metallic=0.0, roughness=0.90)
    canopy_mat = ensure_material("tree_canopy", (1.0, 1.0, 1.0, 1.0), metallic=0.0, roughness=0.80)

    # Substantial ~7.8m tall mature tree trunk + 8 spreading primary/secondary limbs
    t_bm = bmesh.new()
    t_uv = t_bm.loops.layers.uv.new("UVMap")
    trunk_pts = [
        Vector((0.0, 0.0, 0.0)),
        Vector((0.06, -0.04, 1.4)),
        Vector((-0.04, 0.05, 3.0)),
        Vector((0.03, 0.02, 4.8)),
        Vector((0.0, 0.0, 6.4)),
    ]
    trunk_rads = [0.24, 0.19, 0.145, 0.095, 0.04]
    add_tapered_branch(t_bm, t_uv, trunk_pts, trunk_rads, segs=8)

    rng = random.Random(214)
    crown_anchors = [
        Vector((0.0, 0.0, 6.9)),
        Vector((0.5, 0.4, 6.3)),
        Vector((-0.5, -0.4, 6.2)),
    ]
    for b in range(8):
        ang = b * (2 * math.pi / 8) + rng.uniform(-0.22, 0.22)
        start_z = 2.6 + (b % 3) * 0.95
        reach = rng.uniform(2.0, 2.95)
        end_z = start_z + rng.uniform(1.6, 2.6)
        p0 = Vector((0.0, 0.0, start_z))
        p1 = Vector((math.cos(ang) * reach * 0.48, math.sin(ang) * reach * 0.48, start_z + (end_z - start_z) * 0.56))
        p2 = Vector((math.cos(ang) * reach, math.sin(ang) * reach, end_z))
        add_tapered_branch(t_bm, t_uv, [p0, p1, p2], [0.095, 0.06, 0.025], segs=6)
        crown_anchors.append(p1)
        crown_anchors.append(p2)

    bmesh.ops.recalc_face_normals(t_bm, faces=t_bm.faces)
    t_mesh = bpy.data.meshes.new("TreeTrunk")
    t_bm.to_mesh(t_mesh)
    t_bm.free()
    trunk_obj = bpy.data.objects.new("tree_trunk", t_mesh)
    bpy.context.collection.objects.link(trunk_obj)
    trunk_obj.data.materials.append(bark_mat)

    # Full, voluminous canopy (~84 overlapping cupped leaf clusters)
    c_bm = bmesh.new()
    c_uv = c_bm.loops.layers.uv.new("UVMap")
    for anchor in crown_anchors:
        for _ in range(4):
            off = Vector((rng.uniform(-0.85, 0.85), rng.uniform(-0.85, 0.85), rng.uniform(-0.45, 0.75)))
            sz = rng.uniform(1.65, 2.35)
            euler = (rng.uniform(-0.75, 0.75), rng.uniform(-0.65, 0.65), rng.uniform(0, 2 * math.pi))
            add_curved_uv_card(c_bm, c_uv, anchor + off, euler, sz, sz, cup=0.22)

    bmesh.ops.recalc_face_normals(c_bm, faces=c_bm.faces)
    c_mesh = bpy.data.meshes.new("TreeCanopy")
    c_bm.to_mesh(c_mesh)
    c_bm.free()
    canopy_obj = bpy.data.objects.new("tree_canopy", c_mesh)
    bpy.context.collection.objects.link(canopy_obj)
    canopy_obj.data.materials.append(canopy_mat)

    finalize_and_export([trunk_obj, canopy_obj], "deciduous_tree.glb", apply_bevel_uv=False)


def build_pine_tree():
    clear_scene()
    bark_mat = ensure_material("pine_bark", (0.30, 0.21, 0.15, 1.0), metallic=0.0, roughness=0.92)
    needle_mat = ensure_material("pine_canopy", (1.0, 1.0, 1.0, 1.0), metallic=0.0, roughness=0.84)

    t_bm = bmesh.new()
    t_uv = t_bm.loops.layers.uv.new("UVMap")
    trunk_pts = [
        Vector((0.0, 0.0, 0.0)),
        Vector((0.03, 0.02, 2.6)),
        Vector((-0.03, 0.01, 5.4)),
        Vector((0.0, 0.0, 8.6)),
    ]
    add_tapered_branch(t_bm, t_uv, trunk_pts, [0.22, 0.16, 0.10, 0.025], segs=8)
    bmesh.ops.recalc_face_normals(t_bm, faces=t_bm.faces)
    t_mesh = bpy.data.meshes.new("PineTrunk")
    t_bm.to_mesh(t_mesh)
    t_bm.free()
    trunk_obj = bpy.data.objects.new("pine_trunk", t_mesh)
    bpy.context.collection.objects.link(trunk_obj)
    trunk_obj.data.materials.append(bark_mat)

    c_bm = bmesh.new()
    c_uv = c_bm.loops.layers.uv.new("UVMap")
    rng = random.Random(607)

    # 7 lush conical-layered pine tiers from z=2.0m to z=9.4m
    tiers = 7
    for tier in range(tiers):
        t = tier / (tiers - 1)
        z = 2.1 + t * 6.9
        ring_r = 2.15 * (1.0 - 0.72 * t)
        boughs = max(5, 11 - tier)
        for b in range(boughs):
            ang = b * (2 * math.pi / boughs) + tier * 0.55 + rng.uniform(-0.18, 0.18)
            cx = math.cos(ang) * ring_r * 0.65
            cy = math.sin(ang) * ring_r * 0.65
            sz = max(1.1, 2.25 * (1.0 - 0.48 * t))
            euler = (rng.uniform(0.65, 1.15), rng.uniform(-0.25, 0.25), ang + math.pi / 2)
            add_curved_uv_card(c_bm, c_uv, Vector((cx, cy, z + rng.uniform(-0.2, 0.25))), euler, sz, sz * 0.92, cup=0.18)

    # Crown apex cards
    for yaw in (0.0, math.pi / 3, 2 * math.pi / 3):
        add_curved_uv_card(c_bm, c_uv, Vector((0, 0, 9.15)), (0.15, 0.0, yaw), 1.25, 1.5, cup=0.08)

    bmesh.ops.recalc_face_normals(c_bm, faces=c_bm.faces)
    c_mesh = bpy.data.meshes.new("PineCanopy")
    c_bm.to_mesh(c_mesh)
    c_bm.free()
    canopy_obj = bpy.data.objects.new("pine_canopy", c_mesh)
    bpy.context.collection.objects.link(canopy_obj)
    canopy_obj.data.materials.append(needle_mat)

    finalize_and_export([trunk_obj, canopy_obj], "pine_tree.glb", apply_bevel_uv=False)


def build_hedge_block():
    clear_scene()
    hedge_mat = ensure_material("hedge_foliage", (1.0, 1.0, 1.0, 1.0), metallic=0.0, roughness=0.86)
    core_mat = ensure_material("hedge_core", (0.10, 0.19, 0.10, 1.0), metallic=0.0, roughness=0.92)

    # Dark inner evergreen core so hedge is opaque from every angle (2.5m x 0.65m x 1.65m)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.80))
    core = bpy.context.active_object
    core.name = "hedge_core"
    core.scale = (2.46, 0.56, 1.56)
    core.data.materials.append(core_mat)

    # Layered feathery cards hugging exterior of hedge
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    rng = random.Random(818)
    for i in range(28):
        px = -1.15 + (i / 27.0) * 2.3
        for side in (-1, 1):
            add_curved_uv_card(
                bm,
                uv,
                Vector((px, side * 0.34, rng.uniform(0.55, 1.22))),
                (rng.uniform(-0.22, 0.22), rng.uniform(-0.18, 0.18), 0.0 if side < 0 else math.pi),
                0.78,
                1.05,
                cup=0.08,
            )
    for i in range(10):
        px = -1.1 + (i / 9.0) * 2.2
        add_curved_uv_card(bm, uv, Vector((px, rng.uniform(-0.1, 0.1), 1.62)), (math.pi / 2, 0.0, rng.uniform(0, math.pi)), 0.78, 0.72, cup=0.06)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("HedgeFoliage")
    bm.to_mesh(mesh)
    bm.free()
    fol = bpy.data.objects.new("hedge_foliage", mesh)
    bpy.context.collection.objects.link(fol)
    fol.data.materials.append(hedge_mat)

    finalize_and_export([core, fol], "hedge_block.glb", apply_bevel_uv=False)


def build_neighbor_house():
    clear_scene()
    wall_mat = ensure_material("nh_wall", (0.78, 0.76, 0.72, 1.0), metallic=0.02, roughness=0.86)
    accent_mat = ensure_material("nh_accent", (0.28, 0.30, 0.34, 1.0), metallic=0.15, roughness=0.72)
    roof_mat = ensure_material("nh_roof", (0.16, 0.18, 0.21, 1.0), metallic=0.45, roughness=0.48)
    win_mat = ensure_material("nh_glass", (0.14, 0.18, 0.23, 1.0), metallic=0.75, roughness=0.18)

    objs = []
    # Main two-story modern gable cottage volume (9.2m x 7.2m x 4.4m walls + pitched roof to 6.8m)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 2.2))
    main = bpy.context.active_object
    main.scale = (9.2, 7.0, 4.4)
    main.data.materials.append(wall_mat)
    objs.append(main)

    # Pitched gable roof prism
    bm = bmesh.new()
    hw, hd, zb, zt = 4.9, 3.85, 4.35, 6.85
    v0 = bm.verts.new((-hw, -hd, zb))
    v1 = bm.verts.new((hw, -hd, zb))
    v2 = bm.verts.new((hw, hd, zb))
    v3 = bm.verts.new((-hw, hd, zb))
    v4 = bm.verts.new((-hw, 0.0, zt))
    v5 = bm.verts.new((hw, 0.0, zt))
    bm.faces.new((v0, v3, v2, v1))
    bm.faces.new((v0, v1, v5, v4))
    bm.faces.new((v2, v3, v4, v5))
    bm.faces.new((v0, v4, v3))
    bm.faces.new((v1, v2, v5))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    rmesh = bpy.data.meshes.new("GableRoof")
    bm.to_mesh(rmesh)
    bm.free()
    roof = bpy.data.objects.new("nh_roof", rmesh)
    bpy.context.collection.objects.link(roof)
    roof.data.materials.append(roof_mat)
    objs.append(roof)

    # Side flat-roof garage wing
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(6.1, -0.4, 1.65))
    gar = bpy.context.active_object
    gar.scale = (3.4, 5.8, 3.3)
    gar.data.materials.append(accent_mat)
    objs.append(gar)

    # Subtle architectural windows on front/back
    for wx in (-2.5, 0.2, 2.7):
        for wz in (1.55, 3.35):
            bpy.ops.mesh.primitive_cube_add(size=1.0, location=(wx, -3.52, wz))
            w = bpy.context.active_object
            w.name = f"nh_window_{wx:.0f}_{wz:.0f}"
            w.scale = (1.35, 0.08, 1.15)
            w.data.materials.append(win_mat)
            objs.append(w)

    finalize_and_export(objs, "neighbor_house.glb")


def build_street_lamp():
    clear_scene()
    pole_mat = ensure_material("sl_pole", (0.15, 0.17, 0.20, 1.0), metallic=0.72, roughness=0.38)
    head_mat = ensure_material("sl_glow", (1.0, 0.88, 0.68, 1.0), metallic=0.0, roughness=0.22)

    objs = []
    # Tapered 4.6m pole
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.055, depth=4.6, location=(0, 0, 2.3))
    pole = bpy.context.active_object
    pole.name = "sl_pole"
    pole.data.materials.append(pole_mat)
    objs.append(pole)

    # Cantilevered minimalist arm extending along -Y (toward road)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, -0.45, 4.55))
    arm = bpy.context.active_object
    arm.name = "sl_arm"
    arm.scale = (0.09, 0.95, 0.07)
    arm.data.materials.append(pole_mat)
    add_bevel_mod(arm, 0.008, 1)
    objs.append(arm)

    # Underside LED luminaire
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, -0.68, 4.505))
    led = bpy.context.active_object
    led.name = "sl_glow"
    led.scale = (0.07, 0.36, 0.025)
    led.data.materials.append(head_mat)
    objs.append(led)

    finalize_and_export(objs, "street_lamp.glb")


def build_pergola_patio():
    clear_scene()
    frame_mat = ensure_material("pergola_frame", (0.14, 0.16, 0.19, 1.0), metallic=0.62, roughness=0.42)
    wood_mat = ensure_material("pergola_wood", (0.44, 0.28, 0.17, 1.0), metallic=0.05, roughness=0.70)

    objs = []
    w, d, h = 4.2, 3.2, 2.75
    # 4 aluminum corner columns
    for sx in (-w / 2, w / 2):
        for sy in (-d / 2, d / 2):
            bpy.ops.mesh.primitive_cube_add(size=1.0, location=(sx, sy, h / 2))
            col = bpy.context.active_object
            col.scale = (0.12, 0.12, h)
            col.data.materials.append(frame_mat)
            objs.append(col)

    # Perimeter fascia beams
    for sy in (-d / 2, d / 2):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, sy, h))
        b = bpy.context.active_object
        b.scale = (w + 0.14, 0.12, 0.18)
        b.data.materials.append(frame_mat)
        objs.append(b)
    for sx in (-w / 2, w / 2):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(sx, 0, h))
        b = bpy.context.active_object
        b.scale = (0.12, d + 0.14, 0.18)
        b.data.materials.append(frame_mat)
        objs.append(b)

    # Slatted timber roof louvers
    for i in range(11):
        ly = -d / 2 + 0.25 + i * ((d - 0.5) / 10.0)
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, ly, h + 0.02))
        slat = bpy.context.active_object
        slat.scale = (w - 0.14, 0.08, 0.11)
        slat.data.materials.append(wood_mat)
        objs.append(slat)

    # Minimalist timber deck base under pergola
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.06))
    deck = bpy.context.active_object
    deck.scale = (w + 0.35, d + 0.35, 0.12)
    deck.data.materials.append(wood_mat)
    objs.append(deck)

    finalize_and_export(objs, "pergola_patio.glb")


def build_shrub():
    clear_scene()
    foliage_mat = ensure_material("shrub_foliage", (1.0, 1.0, 1.0, 1.0), metallic=0.0, roughness=0.84)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    rng = random.Random(77)

    for i in range(18):
        ang = i * 2.39996 + rng.uniform(-0.2, 0.2)
        rad = rng.uniform(0.05, 0.24)
        z = rng.uniform(0.22, 0.44)
        sz = rng.uniform(0.45, 0.65)
        euler = (rng.uniform(0.25, 0.75), rng.uniform(-0.3, 0.3), ang)
        add_curved_uv_card(bm, uv_layer, Vector((math.cos(ang) * rad, math.sin(ang) * rad, z)), euler, sz, sz, cup=0.08)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("Shrub")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("shrub", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(foliage_mat)
    finalize_and_export([obj], "shrub.glb", apply_bevel_uv=False)


def build_ornamental_grass():
    clear_scene()
    grass_mat = ensure_material("ornamental_grass", (1.0, 1.0, 1.0, 1.0), metallic=0.0, roughness=0.82)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    for k in range(3):
        yaw = k * (math.pi / 3.0)
        add_curved_uv_card(bm, uv_layer, Vector((0, 0, 0.36)), (0.05, 0.0, yaw), 0.70, 0.72, cup=0.06)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("OrnamentalGrass")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("ornamental_grass", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(grass_mat)
    finalize_and_export([obj], "ornamental_grass.glb", apply_bevel_uv=False)


def build_gravel_bed():
    clear_scene()
    edging_mat = ensure_material("bed_edging", (0.20, 0.22, 0.25, 1.0), metallic=0.4, roughness=0.65)
    gravel_mat = ensure_material("bed_gravel", (0.76, 0.74, 0.70, 1.0), metallic=0.02, roughness=0.90)

    # 3.1m x 1.35m bordered landscape gravel bed (bottom at z=0)
    w, d, h = 3.1, 1.35, 0.075
    thick = 0.06
    objs = []

    edges = [
        ((0, -d / 2 + thick / 2, h / 2), (w, thick, h)),
        ((0, d / 2 - thick / 2, h / 2), (w, thick, h)),
        ((-w / 2 + thick / 2, 0, h / 2), (thick, d - thick * 2, h)),
        ((w / 2 - thick / 2, 0, h / 2), (thick, d - thick * 2, h)),
    ]
    for loc, sc in edges:
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
        e = bpy.context.active_object
        e.name = "bed_edging"
        e.scale = sc
        e.data.materials.append(edging_mat)
        add_bevel_mod(e, 0.008, 1)
        objs.append(e)

    # Central gravel fill slab
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.028))
    grav = bpy.context.active_object
    grav.name = "bed_gravel"
    grav.scale = (w - thick * 1.8, d - thick * 1.8, 0.056)
    grav.data.materials.append(gravel_mat)
    objs.append(grav)

    finalize_and_export(objs, "gravel_bed.glb")


def build_bollard_light():
    clear_scene()
    body_mat = ensure_material("bollard_body", (0.14, 0.16, 0.19, 1.0), metallic=0.65, roughness=0.40)
    glow_mat = ensure_material("bollard_glow", (1.0, 0.85, 0.60, 1.0), metallic=0.0, roughness=0.22)

    objs = []
    # Base flange + slim 76mm shaft (0.50m total height)
    bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=0.048, depth=0.014, location=(0, 0, 0.007))
    flange = bpy.context.active_object
    flange.name = "bollard_body_base"
    flange.data.materials.append(body_mat)
    objs.append(flange)

    bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=0.038, depth=0.39, location=(0, 0, 0.202))
    shaft = bpy.context.active_object
    shaft.name = "bollard_body_shaft"
    shaft.data.materials.append(body_mat)
    objs.append(shaft)

    # Recessed luminous ring
    bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=0.034, depth=0.068, location=(0, 0, 0.431))
    glow = bpy.context.active_object
    glow.name = "bollard_glow"
    glow.data.materials.append(glow_mat)
    objs.append(glow)

    # Top overhang cap
    bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=0.041, depth=0.026, location=(0, 0, 0.482))
    cap = bpy.context.active_object
    cap.name = "bollard_body_cap"
    cap.data.materials.append(body_mat)
    add_bevel_mod(cap, 0.004, 2)
    objs.append(cap)

    finalize_and_export(objs, "bollard_light.glb")


def build_terrace_house():
    clear_scene()
    plaster_mat = ensure_material("house_plaster", (0.82, 0.80, 0.77, 1.0), metallic=0.02, roughness=0.84)
    timber_mat = ensure_material("house_timber", (0.36, 0.24, 0.16, 1.0), metallic=0.02, roughness=0.72)
    roof_mat = ensure_material("house_roof", (0.14, 0.16, 0.19, 1.0), metallic=0.42, roughness=0.48)
    frame_mat = ensure_material("window_frame", (0.11, 0.12, 0.14, 1.0), metallic=0.65, roughness=0.35)
    glass_mat = ensure_material("window_glass", (0.14, 0.19, 0.24, 1.0), metallic=0.85, roughness=0.14)

    objs = []
    # Main stucco volume (front face at Y=-1.3 in Blender -> +Z toward street in Three.js)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0.5, 1.95))
    body = bpy.context.active_object
    body.scale = (10.6, 3.6, 3.9)
    body.data.materials.append(plaster_mat)
    add_bevel_mod(body, 0.02, 1)
    objs.append(body)

    # Timber terrace deck + 2 architectural steps
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.1, -2.0, 0.14))
    deck = bpy.context.active_object
    deck.scale = (9.6, 3.2, 0.28)
    deck.data.materials.append(timber_mat)
    add_bevel_mod(deck, 0.015, 1)
    objs.append(deck)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.1, -3.72, 0.07))
    step = bpy.context.active_object
    step.scale = (6.8, 0.38, 0.14)
    step.data.materials.append(timber_mat)
    objs.append(step)

    # Cantilevered roof fascia
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, -0.75, 3.92))
    roof = bpy.context.active_object
    roof.scale = (11.4, 6.2, 0.26)
    roof.data.materials.append(roof_mat)
    add_bevel_mod(roof, 0.02, 2)
    objs.append(roof)

    # Vertical cedar accent wall cladding on left wing
    for i in range(14):
        sx = -4.9 + i * 0.19
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(sx, -1.33, 1.95))
        slat = bpy.context.active_object
        slat.scale = (0.14, 0.06, 3.65)
        slat.data.materials.append(timber_mat)
        objs.append(slat)

    # Multi-pane panoramic window frame & recessed glass (main bay + side bay)
    def add_window_bay(cx: float, w: float, h: float, cz: float, mullions: int):
        # Outer frame
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(cx, -1.32, cz + h / 2))
        top_f = bpy.context.active_object
        top_f.scale = (w + 0.12, 0.09, 0.08)
        top_f.data.materials.append(frame_mat)
        objs.append(top_f)

        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(cx, -1.32, cz - h / 2))
        bot_f = bpy.context.active_object
        bot_f.scale = (w + 0.12, 0.09, 0.08)
        bot_f.data.materials.append(frame_mat)
        objs.append(bot_f)

        for mx in range(mullions + 2):
            px = cx - w / 2 + (mx / (mullions + 1)) * w
            bpy.ops.mesh.primitive_cube_add(size=1.0, location=(px, -1.32, cz))
            mull = bpy.context.active_object
            mull.scale = (0.065, 0.09, h)
            mull.data.materials.append(frame_mat)
            objs.append(mull)

        # Transom bar
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(cx, -1.32, cz + h * 0.24))
        tr = bpy.context.active_object
        tr.scale = (w, 0.08, 0.055)
        tr.data.materials.append(frame_mat)
        objs.append(tr)

        # Recessed glass pane (named window_glass for evening emissive shader replacement)
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(cx, -1.30, cz))
        glass = bpy.context.active_object
        glass.name = f"window_glass_{cx:.1f}"
        glass.scale = (w - 0.04, 0.03, h - 0.06)
        glass.data.materials.append(glass_mat)
        objs.append(glass)

    add_window_bay(0.55, 4.3, 2.75, 1.92, mullions=2)
    add_window_bay(3.8, 1.65, 2.45, 2.0, mullions=1)

    finalize_and_export(objs, "terrace_house.glb")


def build_curb_stone():
    clear_scene()
    mat = ensure_material("curb_concrete", (0.50, 0.52, 0.54, 1.0), metallic=0.03, roughness=0.84)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.045))
    curb = bpy.context.active_object
    curb.name = "curb_stone"
    curb.scale = (0.10, 1.0, 0.09)
    curb.data.materials.append(mat)
    add_bevel_mod(curb, 0.012, 2)

    finalize_and_export([curb], "curb_stone.glb")


def main():
    build_besser_block()
    build_besser_cap()
    build_metal_cap(0.06, "metal_cap_60.glb")
    build_metal_cap(0.08, "metal_cap_80.glb")
    build_gate_motor()
    build_gate_rack_segment()
    build_gate_rail_profile()
    build_beacon_lamp()
    build_wicket_hardware()
    build_address_plaque()
    build_louver_z()
    build_picket_shtaketnik()
    build_profnastil_unit()
    build_mesh3d_panel_unit()
    build_thuja()
    build_deciduous_tree()
    build_pine_tree()
    build_hedge_block()
    build_neighbor_house()
    build_street_lamp()
    build_pergola_patio()
    build_shrub()
    build_ornamental_grass()
    build_gravel_bed()
    build_bollard_light()
    build_terrace_house()
    build_curb_stone()
    print("All modular Blender .glb assets exported successfully.")


if __name__ == "__main__":
    main()
