"""
Downloads photoscanned Poly Haven CC0 'rock_08' 2K PBR maps (Diffuse, nor_gl, Rough, AO),
bakes subtle crevice AO into albedo, neutralizes color toward architectural split-stone
limestone/granite, and exports supersampled 1024x1024 WebP textures into public/textures/besser/.
"""
import io
import os
import requests
from PIL import Image, ImageChops, ImageEnhance

OUT_DIR = r"C:\Users\exerp\.gemini\antigravity\scratch\fence-configurator-3d\public\textures\besser"
os.makedirs(OUT_DIR, exist_ok=True)


def fetch_map(meta: dict, key: str, mode: str) -> Image.Image:
    node = meta.get(key, {}).get("2k", {})
    file_info = node.get("jpg") or node.get("png")
    if not file_info:
        node = meta.get(key, {}).get("1k", {})
        file_info = node.get("jpg") or node.get("png")
    if not file_info:
        raise RuntimeError(f"Missing {key} map in Poly Haven rock_08 metadata")
    url = file_info["url"]
    print(f"Downloading rock_08 [{key}] -> {url}")
    resp = requests.get(url, timeout=45, headers={"User-Agent": "Mozilla/5.0"})
    resp.raise_for_status()
    return Image.open(io.BytesIO(resp.content)).convert(mode)


def main():
    resp = requests.get(
        "https://api.polyhaven.com/files/rock_08",
        timeout=20,
        headers={"User-Agent": "Mozilla/5.0"},
    )
    resp.raise_for_status()
    meta = resp.json()

    diff = fetch_map(meta, "Diffuse", "RGB")
    nor = fetch_map(meta, "nor_gl", "RGB")
    rough = fetch_map(meta, "Rough", "L")
    ao = fetch_map(meta, "AO", "L")

    target_size = (1024, 1024)
    if ao.size != diff.size:
        ao = ao.resize(diff.size, Image.Resampling.LANCZOS)

    # Composite soft AO: diffuse * (0.65 + 0.35 * ao) so stone crevices read sharply
    ao_soft = ao.point(lambda p: int(round(255.0 * (0.65 + 0.35 * (p / 255.0)))))
    diff_ao = ImageChops.multiply(diff, ao_soft.convert("RGB"))

    # Gently neutralize warm brownish stone saturation toward architectural limestone/granite (~42%)
    diff_neutral = ImageEnhance.Color(diff_ao).enhance(0.58)
    diff_neutral = ImageEnhance.Contrast(diff_neutral).enhance(1.08)

    # Supersample 2K -> 1K with high-quality Lanczos resampling
    diff_out = diff_neutral.resize(target_size, Image.Resampling.LANCZOS)
    nor_out = nor.resize(target_size, Image.Resampling.LANCZOS)
    rough_out = rough.resize(target_size, Image.Resampling.LANCZOS)

    diff_out.save(os.path.join(OUT_DIR, "albedo.webp"), format="WEBP", quality=92, method=6)
    nor_out.save(os.path.join(OUT_DIR, "normal.webp"), format="WEBP", quality=92, method=6)
    rough_out.save(os.path.join(OUT_DIR, "roughness.webp"), format="WEBP", quality=92, method=6)

    for fname in ("albedo.webp", "normal.webp", "roughness.webp"):
        fp = os.path.join(OUT_DIR, fname)
        print(f"Saved {fname}: {os.path.getsize(fp) / 1024:.1f} KB")


if __name__ == "__main__":
    main()
