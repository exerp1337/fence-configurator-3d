"""
1. Download Poly Haven CC0 1K HDRIs:
   - kloofendal_48d_partly_cloudy_puresky -> public/hdri/day.hdr
   - belfast_sunset_puresky -> public/hdri/evening.hdr
2. Composite 2048x1024 photorealistic equirectangular sky + distant European forest/village
   treeline panoramas -> public/textures/backdrop/{day_sky_pano,evening_sky_pano}.webp
"""
import io
import os
import shutil
import numpy as np
import requests
from PIL import Image, ImageEnhance, ImageFilter

ROOT = r"C:\Users\exerp\.gemini\antigravity\scratch\fence-configurator-3d"
HDRI_DIR = os.path.join(ROOT, "public", "hdri")
BACK_DIR = os.path.join(ROOT, "public", "textures", "backdrop")
os.makedirs(HDRI_DIR, exist_ok=True)
os.makedirs(BACK_DIR, exist_ok=True)

# Clean up accidental preview dir if present
stray = r"C:\Users\exerp\AppData\Local\Programs\antigravity\scripts"
if os.path.exists(stray):
    shutil.rmtree(stray, ignore_errors=True)


def fetch_hdri_1k(asset_id: str, dest: str):
    meta = requests.get(f"https://api.polyhaven.com/files/{asset_id}", timeout=15).json()
    url = meta["hdri"]["1k"]["hdr"]["url"]
    print(f"Downloading 1K HDRI {asset_id} -> {os.path.basename(dest)}")
    r = requests.get(url, timeout=45)
    r.raise_for_status()
    with open(dest, "wb") as f:
        f.write(r.content)


def fetch_tonemapped(asset_id: str, size=(2048, 1024)) -> Image.Image:
    meta = requests.get(f"https://api.polyhaven.com/files/{asset_id}", timeout=15).json()
    url = meta["tonemapped"]["url"]
    print(f"Downloading tonemapped panorama {asset_id}...")
    r = requests.get(url, timeout=45)
    r.raise_for_status()
    img = Image.open(io.BytesIO(r.content)).convert("RGB")
    if img.size != size:
        img = img.resize(size, Image.Resampling.LANCZOS)
    return img


def build_panoramas():
    w, h = 2048, 1024
    day_sky = fetch_tonemapped("kloofendal_48d_partly_cloudy_puresky", (w, h))
    eve_sky = fetch_tonemapped("belfast_sunset_puresky", (w, h))
    meadow = fetch_tonemapped("hausdorf_meadow", (w, h))

    # Enhance summer green richness of hausdorf_meadow treeline
    meadow_summer = ImageEnhance.Color(meadow).enhance(1.32)
    meadow_summer = ImageEnhance.Contrast(meadow_summer).enhance(1.06)

    sky_arr = np.asarray(day_sky, dtype=np.float32) / 255.0
    eve_arr = np.asarray(eve_sky, dtype=np.float32) / 255.0
    mdw_arr = np.asarray(meadow_summer, dtype=np.float32) / 255.0

    # Extract treeline silhouette mask from hausdorf_meadow around horizon rows [330..535]
    # In hausdorf_meadow, sky is bright (lum > 0.68), trees/cottages/hills are darker (< 0.56)
    lum = 0.299 * mdw_arr[:, :, 0] + 0.587 * mdw_arr[:, :, 1] + 0.114 * mdw_arr[:, :, 2]
    y_norm = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None]

    # Mask: 0 in upper sky, transitions cleanly on dark trees/hills near horizon, 1 in lower ground
    tree_silhouette = np.clip((0.66 - lum) / 0.20, 0.0, 1.0)
    band_window = np.clip((y_norm - 0.31) / 0.06, 0.0, 1.0)
    below_horizon = np.clip((y_norm - 0.505) / 0.035, 0.0, 1.0)
    raw_mask = np.maximum(tree_silhouette * band_window, below_horizon)

    # Slight feather blur on mask for seamless anti-aliased horizon integration
    mask_img = Image.fromarray((raw_mask * 255.0).astype(np.uint8), mode="L").filter(ImageFilter.GaussianBlur(radius=1.2))
    mask = np.asarray(mask_img, dtype=np.float32)[..., None] / 255.0

    # Add subtle atmospheric perspective haze to distant treeline so it sits 400m away naturally
    haze_day = np.array([0.74, 0.83, 0.92], dtype=np.float32)
    treeline_day = mdw_arr * np.array([0.92, 1.06, 0.90], dtype=np.float32)
    treeline_day = treeline_day * 0.74 + haze_day * 0.26

    # Smooth lower hemisphere into lush distant meadow green so there's never a seam under ground
    ground_fade = np.clip((y_norm - 0.54) / 0.12, 0.0, 1.0)[..., None]
    distant_grass_day = np.array([0.36, 0.46, 0.28], dtype=np.float32)
    treeline_day = treeline_day * (1.0 - ground_fade) + distant_grass_day * ground_fade

    comp_day = np.clip(sky_arr * (1.0 - mask) + treeline_day * mask, 0.0, 1.0)
    Image.fromarray((comp_day * 255.0).astype(np.uint8), mode="RGB").save(
        os.path.join(BACK_DIR, "day_sky_pano.webp"), format="WEBP", quality=88, method=6
    )

    # Evening composite: darken belfast_sunset into rich architectural blue-hour twilight + silhouetted treeline
    eve_graded = (eve_arr ** 1.35) * np.array([0.52, 0.56, 0.74], dtype=np.float32)
    haze_eve = np.array([0.08, 0.11, 0.19], dtype=np.float32)
    treeline_eve = mdw_arr * np.array([0.14, 0.17, 0.24], dtype=np.float32) * 0.65 + haze_eve * 0.35
    distant_grass_eve = np.array([0.05, 0.07, 0.10], dtype=np.float32)
    treeline_eve = treeline_eve * (1.0 - ground_fade) + distant_grass_eve * ground_fade

    comp_eve = np.clip(eve_graded * (1.0 - mask) + treeline_eve * mask, 0.0, 1.0)
    Image.fromarray((comp_eve * 255.0).astype(np.uint8), mode="RGB").save(
        os.path.join(BACK_DIR, "evening_sky_pano.webp"), format="WEBP", quality=88, method=6
    )
    print("Saved 2K day_sky_pano.webp & evening_sky_pano.webp!")


if __name__ == "__main__":
    fetch_hdri_1k("kloofendal_48d_partly_cloudy_puresky", os.path.join(HDRI_DIR, "day.hdr"))
    fetch_hdri_1k("belfast_sunset_puresky", os.path.join(HDRI_DIR, "evening.hdr"))
    build_panoramas()
