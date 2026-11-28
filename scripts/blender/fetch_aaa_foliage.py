"""
Download real CC0 Poly Haven photo-scanned 3D plants (shrub_02, grass_medium_01)
and photo-scanned leaf/twig/bark PBR textures (from tree_small_02, pine_tree_01, fir_sapling_medium)
for AAA foliage atlas baking & tree construction in Blender 4.5.
"""
import os
import requests

RAW_DIR = r"C:\Users\exerp\.gemini\antigravity\scratch\fence-configurator-3d\scripts\blender\_polyhaven_raw"
os.makedirs(RAW_DIR, exist_ok=True)


def dl(url: str, path: str):
    if os.path.exists(path) and os.path.getsize(path) > 1000:
        return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    r = requests.get(url, timeout=45)
    r.raise_for_status()
    with open(path, "wb") as f:
        f.write(r.content)


def download_full_gltf(asset_id: str):
    meta = requests.get(f"https://api.polyhaven.com/files/{asset_id}", timeout=15).json()
    g1k = meta["gltf"]["1k"]["gltf"]
    base_dir = os.path.join(RAW_DIR, asset_id)
    os.makedirs(base_dir, exist_ok=True)
    print(f"Downloading full CC0 glTF: {asset_id}")
    dl(g1k["url"], os.path.join(base_dir, f"{asset_id}.gltf"))
    for rel, info in g1k.get("include", {}).items():
        dl(info["url"], os.path.join(base_dir, rel.replace("/", os.sep)))


def download_only_textures(asset_id: str, keep_substrs):
    meta = requests.get(f"https://api.polyhaven.com/files/{asset_id}", timeout=15).json()
    g1k = meta["gltf"]["1k"]["gltf"]
    base_dir = os.path.join(RAW_DIR, asset_id)
    os.makedirs(base_dir, exist_ok=True)
    print(f"Downloading photo-scanned PBR maps from: {asset_id}")
    for rel, info in g1k.get("include", {}).items():
        if rel.endswith(".bin"):
            continue
        if any(s in rel for s in keep_substrs):
            out = os.path.join(base_dir, os.path.basename(rel))
            print(f"  -> {os.path.basename(rel)}")
            dl(info["url"], out)


if __name__ == "__main__":
    download_full_gltf("shrub_02")
    download_full_gltf("grass_medium_01")
    download_only_textures("tree_small_02", ["leaves_", "tree_small_02_diff", "tree_small_02_nor_gl", "tree_small_02_arm"])
    download_only_textures("pine_tree_01", ["bark_", "twig_"])
    download_only_textures("fir_sapling_medium", ["twigs_"])
    print("All Poly Haven CC0 foliage assets downloaded.")
