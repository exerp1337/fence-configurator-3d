"""
Bake procedural Blender 4.5 Cycles PBR textures (1024x1024 WebP) for domain-specific materials:
- besser (split-face concrete masonry block with fracture & aggregate)
- golden-oak (Printech warm golden oak wood grain)
- metal-grain (architectural powder-coat micro-pebble normal + roughness)
"""
import os
import subprocess
import sys
import bpy

ROOT = r"C:\Users\exerp\.gemini\antigravity\scratch\fence-configurator-3d\public\textures"
TMP_DIR = r"C:\Users\exerp\.gemini\antigravity\scratch\fence-configurator-3d\scripts\blender\_tmp_bake"
os.makedirs(TMP_DIR, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 12
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.use_denoising = False
    scene.render.bake.use_pass_direct = False
    scene.render.bake.use_pass_indirect = False
    scene.render.bake.use_pass_color = True
    scene.render.bake.margin = 0


def create_bake_plane(name: str):
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0, 0, 0))
    obj = bpy.context.active_object
    obj.name = name
    mat = bpy.data.materials.new(name=f"{name}_mat")
    mat.use_nodes = True
    obj.data.materials.append(mat)
    return obj, mat


def bake_material_maps(mat, out_sub: str, size: int, bake_albedo: bool = True):
    nodes = mat.node_tree.nodes
    out_dir = os.path.join(ROOT, out_sub)
    os.makedirs(out_dir, exist_ok=True)

    def run_bake(bake_type: str, suffix: str, is_color: bool):
        img_name = f"{out_sub}_{suffix}"
        img = bpy.data.images.new(img_name, width=size, height=size, alpha=False)
        img.colorspace_settings.name = "sRGB" if is_color else "Non-Color"

        tex_node = nodes.new("ShaderNodeTexImage")
        tex_node.image = img
        nodes.active = tex_node

        bpy.ops.object.bake(type=bake_type)
        png_path = os.path.join(TMP_DIR, f"{img_name}.png")
        img.filepath_raw = png_path
        img.file_format = "PNG"
        img.save()

        nodes.remove(tex_node)
        bpy.data.images.remove(img)
        return png_path

    paths = {}
    if bake_albedo:
        paths["albedo"] = run_bake("DIFFUSE", "albedo", True)
    paths["normal"] = run_bake("NORMAL", "normal", False)
    paths["roughness"] = run_bake("ROUGHNESS", "roughness", False)
    return paths, out_dir


def build_besser_shader(mat):
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    coord = nodes.new("ShaderNodeTexCoord")

    # Coarse fractured rock noise
    noise_macro = nodes.new("ShaderNodeTexNoise")
    noise_macro.inputs["Scale"].default_value = 9.0
    noise_macro.inputs["Detail"].default_value = 10.0
    noise_macro.inputs["Roughness"].default_value = 0.72
    links.new(coord.outputs["UV"], noise_macro.inputs["Vector"])

    # Voronoi granite aggregate
    vor = nodes.new("ShaderNodeTexVoronoi")
    vor.feature = "F1"
    vor.inputs["Scale"].default_value = 42.0
    links.new(coord.outputs["UV"], vor.inputs["Vector"])

    # Fine mineral grit
    noise_fine = nodes.new("ShaderNodeTexNoise")
    noise_fine.inputs["Scale"].default_value = 95.0
    noise_fine.inputs["Detail"].default_value = 6.0
    links.new(coord.outputs["UV"], noise_fine.inputs["Vector"])

    # Mix macro + voronoi for stone color
    mix1 = nodes.new("ShaderNodeMix")
    mix1.data_type = "FLOAT"
    mix1.inputs["Factor"].default_value = 0.35
    links.new(noise_macro.outputs["Fac"], mix1.inputs["A"])
    links.new(vor.outputs["Distance"], mix1.inputs["B"])

    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.22
    ramp.color_ramp.elements[0].color = (0.28, 0.275, 0.265, 1.0)
    ramp.color_ramp.elements[1].position = 0.78
    ramp.color_ramp.elements[1].color = (0.58, 0.565, 0.545, 1.0)
    links.new(mix1.outputs["Result"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])

    # Roughness variation (0.72 .. 0.94)
    r_ramp = nodes.new("ShaderNodeValToRGB")
    r_ramp.color_ramp.elements[0].position = 0.2
    r_ramp.color_ramp.elements[0].color = (0.74, 0.74, 0.74, 1.0)
    r_ramp.color_ramp.elements[1].position = 0.85
    r_ramp.color_ramp.elements[1].color = (0.94, 0.94, 0.94, 1.0)
    links.new(noise_macro.outputs["Fac"], r_ramp.inputs["Fac"])
    links.new(r_ramp.outputs["Color"], bsdf.inputs["Roughness"])

    # Bump height -> Normal
    mix_bump = nodes.new("ShaderNodeMix")
    mix_bump.data_type = "FLOAT"
    mix_bump.inputs["Factor"].default_value = 0.35
    links.new(mix1.outputs["Result"], mix_bump.inputs["A"])
    links.new(noise_fine.outputs["Fac"], mix_bump.inputs["B"])

    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.85
    bump.inputs["Distance"].default_value = 0.018
    links.new(mix_bump.outputs["Result"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])


def build_golden_oak_shader(mat):
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    coord = nodes.new("ShaderNodeTexCoord")
    mapping = nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (1.5, 9.0, 1.0)
    links.new(coord.outputs["UV"], mapping.inputs["Vector"])

    wave = nodes.new("ShaderNodeTexWave")
    wave.wave_type = "RINGS"
    wave.rings_direction = "Y"
    wave.inputs["Scale"].default_value = 4.2
    wave.inputs["Distortion"].default_value = 7.5
    wave.inputs["Detail"].default_value = 5.0
    wave.inputs["Detail Scale"].default_value = 1.6
    links.new(mapping.outputs["Vector"], wave.inputs["Vector"])

    fine = nodes.new("ShaderNodeTexNoise")
    fine.inputs["Scale"].default_value = 48.0
    fine.inputs["Detail"].default_value = 6.0
    links.new(mapping.outputs["Vector"], fine.inputs["Vector"])

    mix_grain = nodes.new("ShaderNodeMix")
    mix_grain.data_type = "FLOAT"
    mix_grain.inputs["Factor"].default_value = 0.28
    links.new(wave.outputs["Fac"], mix_grain.inputs["A"])
    links.new(fine.outputs["Fac"], mix_grain.inputs["B"])

    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.18
    ramp.color_ramp.elements[0].color = (0.16, 0.075, 0.028, 1.0)
    mid = ramp.color_ramp.elements.new(0.55)
    mid.color = (0.38, 0.20, 0.08, 1.0)
    ramp.color_ramp.elements[2].position = 0.88
    ramp.color_ramp.elements[2].color = (0.56, 0.33, 0.14, 1.0)
    links.new(mix_grain.outputs["Result"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])

    r_ramp = nodes.new("ShaderNodeValToRGB")
    r_ramp.color_ramp.elements[0].color = (0.40, 0.40, 0.40, 1.0)
    r_ramp.color_ramp.elements[1].color = (0.58, 0.58, 0.58, 1.0)
    links.new(mix_grain.outputs["Result"], r_ramp.inputs["Fac"])
    links.new(r_ramp.outputs["Color"], bsdf.inputs["Roughness"])

    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.28
    bump.inputs["Distance"].default_value = 0.004
    links.new(mix_grain.outputs["Result"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])


def build_metal_grain_shader(mat):
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (0.25, 0.27, 0.30, 1.0)
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    coord = nodes.new("ShaderNodeTexCoord")
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 140.0
    noise.inputs["Detail"].default_value = 4.0
    noise.inputs["Roughness"].default_value = 0.55
    links.new(coord.outputs["UV"], noise.inputs["Vector"])

    r_ramp = nodes.new("ShaderNodeValToRGB")
    r_ramp.color_ramp.elements[0].color = (0.38, 0.38, 0.38, 1.0)
    r_ramp.color_ramp.elements[1].color = (0.52, 0.52, 0.52, 1.0)
    links.new(noise.outputs["Fac"], r_ramp.inputs["Fac"])
    links.new(r_ramp.outputs["Color"], bsdf.inputs["Roughness"])

    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.22
    bump.inputs["Distance"].default_value = 0.0015
    links.new(noise.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])


def main():
    reset_scene()

    # 1. Split-face Besser block (1024x1024)
    obj1, mat1 = create_bake_plane("bake_besser")
    build_besser_shader(mat1)
    bake_material_maps(mat1, "besser", 1024, bake_albedo=True)
    bpy.data.objects.remove(obj1, do_unlink=True)

    # 2. Golden Oak Printech (1024x1024)
    obj2, mat2 = create_bake_plane("bake_oak")
    build_golden_oak_shader(mat2)
    bake_material_maps(mat2, "golden-oak", 1024, bake_albedo=True)
    bpy.data.objects.remove(obj2, do_unlink=True)

    # 3. Powder-coat Metal Grain (512x512)
    obj3, mat3 = create_bake_plane("bake_metal")
    build_metal_grain_shader(mat3)
    bake_material_maps(mat3, "metal-grain", 512, bake_albedo=False)
    bpy.data.objects.remove(obj3, do_unlink=True)

    print("Blender Cycles baking complete.")


if __name__ == "__main__":
    main()
