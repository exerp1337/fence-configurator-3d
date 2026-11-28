"""
Optimize shrub.glb and ornamental_grass.glb for smooth 60 FPS desktop & reliable mobile WebGL:
- Decimate heavy photogrammetry mesh on shrub.glb (~1,800 tris instead of 7,434)
- Resize embedded 1024x1024 textures inside shrub.glb & ornamental_grass.glb to 256x256 WebP
"""
import os
import bpy

ROOT = r"C:\Users\exerp\.gemini\antigravity\scratch\fence-configurator-3d"
MODELS = os.path.join(ROOT, "public", "models")


def optimize_glb(filename: str, decimate_ratio: float = 1.0, max_img: int = 256):
    path = os.path.join(MODELS, filename)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)

    for obj in bpy.context.scene.objects:
        if obj.type == "MESH" and decimate_ratio < 0.99:
            bpy.context.view_layer.objects.active = obj
            mod = obj.modifiers.new(name="Decimate", type="DECIMATE")
            mod.ratio = decimate_ratio
            bpy.ops.object.modifier_apply(modifier=mod.name)

    for img in bpy.data.images:
        w, h = img.size
        if w > max_img or h > max_img:
            scale = max_img / max(w, h)
            nw = max(64, int(round(w * scale)))
            nh = max(64, int(round(h * scale)))
            img.scale(nw, nh)
            img.pack()

    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=76,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
    )
    print(f"Optimized {filename} -> {os.path.getsize(path) / 1024:.1f} KB")


if __name__ == "__main__":
    optimize_glb("shrub.glb", decimate_ratio=0.25, max_img=256)
    optimize_glb("ornamental_grass.glb", decimate_ratio=1.0, max_img=256)
