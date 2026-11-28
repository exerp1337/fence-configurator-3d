"""
Targeted Blender 4.5 update script for Gemini art-director fixes:
- louver_z.glb: 40.2 deg downward Z-profile (63mm tall x 58mm deep) for true street privacy
- bollard_light.glb: sleek 0.50m tall, 76mm diameter architectural landscape bollard

Run:
  blender --background --python scripts/blender/update_gemini_props.py
"""
import math
import os
import bpy
import bmesh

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


def add_bevel_mod(obj, width=0.004, segments=2):
    mod = obj.modifiers.new(name="Bevel", type="BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(30.0)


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


def build_louver_z():
    clear_scene()
    mat = ensure_material("louver_steel", (0.24, 0.27, 0.30, 1.0), metallic=0.45, roughness=0.42)

    # Precision folded Z-louver cross-section in YZ plane, extruded 1.0m along X
    # Front (street) is -Y in Blender -> +Z in Three.js; ~40.2 deg downward slope toward street
    pts = [
        (0.026, 0.0315),    # yard top stiffening lip tip
        (0.026, 0.0215),    # yard upper bend (10mm vertical lip)
        (-0.026, -0.0225),  # main 40.2 deg sloped web down toward street (-Y)
        (-0.029, -0.0225),  # street front nose bend
        (-0.029, -0.0315),  # street vertical drip lip bottom
        (-0.0265, -0.0315), # inner wall of 2.5mm sheet thickness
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


if __name__ == "__main__":
    build_louver_z()
    build_bollard_light()
