import bpy, bmesh, math, os
from mathutils import Vector

def trim_glb(path, max_rad):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    for obj in meshes:
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bm.faces.ensure_lookup_table()
        # Remove faces whose centroid is beyond max_rad in XY
        del_faces = [f for f in bm.faces if math.hypot(f.calc_center_median().x, f.calc_center_median().y) > max_rad]
        if del_faces and len(del_faces) < len(bm.faces) - 20:
            bmesh.ops.delete(bm, geom=del_faces, context='FACES')
        bm.to_mesh(obj.data)
        bm.free()
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=True, export_apply=True,
        export_yup=True, export_materials='EXPORT', export_image_format='WEBP',
        export_image_quality=78, export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6
    )
    print(f"Trimmed {os.path.basename(path)} -> {os.path.getsize(path)/1024:.1f} KB")

trim_glb(r"public\models\ornamental_grass.glb", 0.42)
trim_glb(r"public\models\shrub.glb", 0.55)
