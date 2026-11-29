"""
Rebuilds public/models/besser_block.glb in Blender 4.5 as a crisp beveled architectural
split-stone block (0.38 x 0.38 x 0.19 m) with recessed mortar lips and metric box UVs.

Run:
  "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" --background --python scripts/blender/rebuild_besser_block.py
"""
import math
import os
import bpy
import bmesh

OUT_PATH = r"C:\Users\exerp\.gemini\antigravity\scratch\fence-configurator-3d\public\models\besser_block.glb"
os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def ensure_material(name: str):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (0.72, 0.71, 0.69, 1.0)
        bsdf.inputs["Metallic"].default_value = 0.02
        bsdf.inputs["Roughness"].default_value = 0.88
    return mat


def make_box(bm: bmesh.types.BMesh, sx: float, sy: float, sz: float, center_z: float):
    res = bmesh.ops.create_cube(bm, size=1.0)
    verts = res["verts"]
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=verts)
    bmesh.ops.translate(bm, vec=(0.0, 0.0, center_z), verts=verts)


def build_besser_block():
    clear_scene()
    mat = ensure_material("besser_stone")

    bm = bmesh.new()
    # Recessed top & bottom mortar lips (creates crisp 9mm horizontal mortar seam between courses)
    make_box(bm, 0.370, 0.370, 0.0045, 0.00225)
    make_box(bm, 0.370, 0.370, 0.0045, 0.18775)
    # Main architectural block body (0.38 x 0.38 x 0.181 m)
    make_box(bm, 0.380, 0.380, 0.1810, 0.09500)

    mesh = bpy.data.meshes.new("BesserBlock")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("besser_block", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)

    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

    # Crisp smooth-shaded architectural bevel (eliminates coarse spiky facets)
    bevel = obj.modifiers.new(name="Bevel", type="BEVEL")
    bevel.width = 0.005
    bevel.segments = 2
    bevel.limit_method = "ANGLE"
    bevel.angle_limit = math.radians(30.0)

    bpy.ops.object.shade_smooth()
    bpy.ops.object.modifier_apply(modifier=bevel.name)

    # Box project at 0.76 m cube_size -> 0.38 x 0.19 face maps to 0.50 x 0.25 UV (~512x256 texels)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.cube_project(cube_size=0.76)
    bpy.ops.object.mode_set(mode="OBJECT")

    bpy.ops.export_scene.gltf(
        filepath=OUT_PATH,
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
    print(f"Exported {OUT_PATH} ({os.path.getsize(OUT_PATH) / 1024:.1f} KB)")


if __name__ == "__main__":
    build_besser_block()
