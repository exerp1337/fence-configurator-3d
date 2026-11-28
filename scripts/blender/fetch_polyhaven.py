import io
import os
import requests
from PIL import Image

ROOT = r"C:\Users\exerp\.gemini\antigravity\scratch\fence-configurator-3d\public"
HDRI_DIR = os.path.join(ROOT, "hdri")
TEX_DIR = os.path.join(ROOT, "textures")
os.makedirs(HDRI_DIR, exist_ok=True)


def download_file(url: str, dest: str) -> None:
    resp = requests.get(url, timeout=30)
    resp.raise_for_status()
    with open(dest, "wb") as f:
        f.write(resp.content)


def fetch_hdri(asset_id: str, dest_path: str) -> bool:
    try:
        meta = requests.get(f"https://api.polyhaven.com/files/{asset_id}", timeout=15).json()
        hdri_1k = meta.get("hdri", {}).get("1k", {}).get("hdr", {})
        url = hdri_1k.get("url")
        if not url:
            return False
        print(f"Downloading HDRI {asset_id} -> {dest_path}")
        download_file(url, dest_path)
        return True
    except Exception as exc:
        print(f"Failed HDRI {asset_id}: {exc}")
        return False


def fetch_pbr_set(asset_id: str, target_sub: str, size_px: int = 1024) -> bool:
    try:
        meta = requests.get(f"https://api.polyhaven.com/files/{asset_id}", timeout=15).json()
        out_dir = os.path.join(TEX_DIR, target_sub)
        os.makedirs(out_dir, exist_ok=True)

        mapping = {
            "Diffuse": ("albedo.webp", "RGB"),
            "nor_gl": ("normal.webp", "RGB"),
            "Rough": ("roughness.webp", "L"),
        }

        for key, (filename, mode) in mapping.items():
            node = meta.get(key, {}).get("1k", {})
            file_info = node.get("jpg") or node.get("png")
            if not file_info:
                print(f"  Missing {key} for {asset_id}")
                return False
            url = file_info["url"]
            print(f"Downloading {asset_id} [{key}] -> {target_sub}/{filename}")
            raw = requests.get(url, timeout=30).content
            img = Image.open(io.BytesIO(raw)).convert(mode)
            if img.size != (size_px, size_px):
                img = img.resize((size_px, size_px), Image.Resampling.LANCZOS)
            img.save(os.path.join(out_dir, filename), format="WEBP", quality=86, method=6)
        return True
    except Exception as exc:
        print(f"Failed texture {asset_id}: {exc}")
        return False


if __name__ == "__main__":
    fetch_hdri("kloppenheim_06_puresky", os.path.join(HDRI_DIR, "day.hdr"))
    fetch_hdri("aarfontein_dusk", os.path.join(HDRI_DIR, "evening.hdr"))
    fetch_pbr_set("cobblestone_02", "paver", 1024)
    fetch_pbr_set("leafy_grass", "lawn", 1024)
    print("Poly Haven fetch complete.")
