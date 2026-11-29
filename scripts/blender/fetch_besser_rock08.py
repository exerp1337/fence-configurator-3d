"""
Downloads photoscanned Poly Haven CC0 'rock_08' 2K PBR maps (Diffuse, nor_gl, Rough, AO),
zero-means the X/Y normal channels so rotated Besser courses never zebra-stripe,
bakes subtle crevice AO into neutral limestone-grey albedo, and exports 1024x1024 WebP textures.
"""
import io
import os
import numpy as np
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


def zero_mean_normal(img: Image.Image) -> Image.Image:
    arr = np.asarray(img, dtype=np.float32) / 255.0
    nx = arr[:, :, 0] * 2.0 - 1.0
    ny = arr[:, :, 1] * 2.0 - 1.0
    nx = np.clip(nx - float(nx.mean()), -0.95, 0.95)
    ny = np.clip(ny - float(ny.mean()), -0.95, 0.95)
    nz = np.sqrt(np.maximum(0.05, 1.0 - nx * nx - ny * ny))
    out = np.stack(
        [
            np.clip((nx * 0.5 + 0.5) * 255.0, 0, 255),
            np.clip((ny * 0.5 + 0.5) * 255.0, 0, 255),
            np.clip((nz * 0.5 + 0.5) * 255.0, 0, 255),
        ],
        axis=-1,
    ).astype(np.uint8)
    return Image.fromarray(out, mode="RGB")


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

    # Composite subtle AO: diffuse * (0.76 + 0.24 * ao) for natural crevice contrast without dark muddy shadows
    ao_soft = ao.point(lambda p: int(round(255.0 * (0.76 + 0.24 * (p / 255.0)))))
    diff_ao = ImageChops.multiply(diff, ao_soft.convert("RGB"))

    # Neutralize toward architectural grey-limestone Besser
    diff_neutral = ImageEnhance.Color(diff_ao).enhance(0.28)
    diff_neutral = ImageEnhance.Brightness(diff_neutral).enhance(1.18)
    diff_neutral = ImageEnhance.Contrast(diff_neutral).enhance(1.06)

    # Zero-mean normal map so 90-deg course rotations never create dark/light zebra stripes
    nor_centered = zero_mean_normal(nor)

    # Supersample 2K -> 1K with Lanczos resampling
    diff_out = diff_neutral.resize(target_size, Image.Resampling.LANCZOS)
    nor_out = nor_centered.resize(target_size, Image.Resampling.LANCZOS)
    rough_out = rough.resize(target_size, Image.Resampling.LANCZOS)

    diff_out.save(os.path.join(OUT_DIR, "albedo.webp"), format="WEBP", quality=92, method=6)
    nor_out.save(os.path.join(OUT_DIR, "normal.webp"), format="WEBP", quality=92, method=6)
    rough_out.save(os.path.join(OUT_DIR, "roughness.webp"), format="WEBP", quality=92, method=6)

    nor_arr = np.asarray(nor_out, dtype=np.float32)
    print(f"normal.webp mean RGB: {nor_arr.mean(axis=(0, 1)).round(2)}")
    for fname in ("albedo.webp", "normal.webp", "roughness.webp"):
        fp = os.path.join(OUT_DIR, fname)
        print(f"Saved {fname}: {os.path.getsize(fp) / 1024:.1f} KB")


if __name__ == "__main__":
    main()
