"""
Generate rich, dense 512x512 RGBA WebP botanical foliage cards with deep inner shading
and natural multi-tone leaf/needle silhouettes:
- deciduous_leaf.webp (dense multi-layered maple/birch crown cluster)
- pine_needle.webp (dense Scots pine / spruce bough fan)
- thuja_needle.webp (lush emerald Smaragd arborvitae foliage cluster)
- ornamental_grass.webp (rich green & bronze-plume garden feather grass)
"""
import math
import os
import random
from PIL import Image, ImageDraw

ROOT = r"C:\Users\exerp\.gemini\antigravity\scratch\fence-configurator-3d\public\textures\foliage"
os.makedirs(ROOT, exist_ok=True)


def make_deciduous_leaf_card():
    s = 512
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    rng = random.Random(409)

    # Subtle woody twigs inside cluster
    twig = (68, 50, 34, 255)
    draw.line([(256, 488), (254, 260), (258, 95)], fill=twig, width=6)
    for p1, p2 in [
        ((255, 390), (110, 290)),
        ((255, 375), (402, 285)),
        ((254, 275), (92, 185)),
        ((256, 265), (415, 175)),
        ((257, 170), (145, 75)),
        ((257, 165), (365, 72)),
    ]:
        draw.line([p1, p2], fill=twig, width=4)

    def draw_leaf(cx, cy, angle, length, width, tone, dark_layer=False):
        pts = []
        steps = 14
        for i in range(steps + 1):
            t = i / steps
            w = math.sin(math.pi * (t ** 0.72)) * width * 0.5
            pts.append((t * length, w))
        for i in range(steps, -1, -1):
            t = i / steps
            w = math.sin(math.pi * (t ** 0.72)) * width * 0.5
            pts.append((t * length, -w))

        ca, sa = math.cos(angle), math.sin(angle)
        rot = [(cx + px * ca - py * sa, cy + px * sa + py * ca) for px, py in pts]

        if dark_layer:
            r = int(max(18, min(85, 36 * tone)))
            g = int(max(42, min(118, 68 * tone)))
            b = int(max(16, min(60, 28 * tone)))
        else:
            r = int(max(30, min(130, 56 * tone + rng.randint(-5, 6))))
            g = int(max(65, min(168, 102 * tone + rng.randint(-6, 8))))
            b = int(max(22, min(78, 38 * tone + rng.randint(-4, 5))))

        draw.polygon(rot, fill=(r, g, b, 255))
        tip = (cx + length * 0.82 * ca, cy + length * 0.82 * sa)
        draw.line([(cx, cy), tip], fill=(min(200, r + 12), min(210, g + 16), min(120, b + 6), 255), width=2)

    # Pass 1: Dense shadowed inner foliage mass (removes sparse gaps)
    for _ in range(95):
        ang_pos = rng.uniform(0, 2 * math.pi)
        rad = rng.uniform(0, 178) ** 0.92 * 1.15
        ox = 256 + math.cos(ang_pos) * rad
        oy = 256 + math.sin(ang_pos) * rad * 0.95
        if 45 < ox < 467 and 45 < oy < 467:
            draw_leaf(ox, oy, rng.uniform(-math.pi, math.pi), rng.uniform(54, 90), rng.uniform(34, 56), rng.uniform(0.72, 1.05), dark_layer=True)

    # Pass 2: Sunlit outer leaves with rich depth
    for _ in range(110):
        ang_pos = rng.uniform(0, 2 * math.pi)
        rad = rng.uniform(0, 185) ** 0.95 * 1.05
        ox = 256 + math.cos(ang_pos) * rad
        oy = 250 + math.sin(ang_pos) * rad * 0.92
        if 38 < ox < 474 and 36 < oy < 472:
            # Top leaves slightly warmer/brighter
            sun_boost = 1.18 - (oy / 512.0) * 0.28
            draw_leaf(ox, oy, rng.uniform(-math.pi, math.pi), rng.uniform(50, 82), rng.uniform(30, 52), rng.uniform(0.82, 1.18) * sun_boost, dark_layer=False)

    img.save(os.path.join(ROOT, "deciduous_leaf.webp"), format="WEBP", quality=90)


def make_pine_needle_card():
    s = 512
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    rng = random.Random(712)

    # Dark pine woody branch center
    draw.line([(256, 495), (256, 120)], fill=(64, 44, 30, 255), width=9)

    def draw_needle_fan(cx, cy, base_ang, radius, shade):
        for _ in range(18):
            a = base_ang + rng.uniform(-1.35, 1.35)
            ln = radius * rng.uniform(0.65, 1.12)
            ex = cx + math.cos(a) * ln
            ey = cy + math.sin(a) * ln
            r = int(max(18, min(72, 30 * shade + rng.randint(-4, 6))))
            g = int(max(44, min(115, 66 * shade + rng.randint(-6, 9))))
            b = int(max(22, min(70, 36 * shade + rng.randint(-4, 6))))
            draw.line([(cx, cy), (ex, ey)], fill=(r, g, b, 255), width=rng.randint(4, 6))

    # Dense dark interior pine boughs + lighter tips
    for _ in range(42):
        ang = rng.uniform(0, 2 * math.pi)
        dist = rng.uniform(10, 165)
        cx = 256 + math.cos(ang) * dist
        cy = 265 + math.sin(ang) * dist * 0.85
        draw_needle_fan(cx, cy, -math.pi / 2 + rng.uniform(-1.4, 1.4), rng.uniform(58, 92), rng.uniform(0.68, 0.95))

    for _ in range(48):
        ang = rng.uniform(0, 2 * math.pi)
        dist = rng.uniform(0, 172)
        cx = 256 + math.cos(ang) * dist
        cy = 252 + math.sin(ang) * dist * 0.85
        draw_needle_fan(cx, cy, -math.pi / 2 + rng.uniform(-1.5, 1.5), rng.uniform(50, 82), rng.uniform(0.92, 1.32))

    img.save(os.path.join(ROOT, "pine_needle.webp"), format="WEBP", quality=90)


def make_thuja_needle_card():
    s = 512
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    rng = random.Random(303)

    draw.line([(256, 502), (256, 60)], fill=(58, 44, 30, 255), width=8)

    def draw_spray(bx, by, angle, length, shade):
        ex = bx + math.cos(angle) * length
        ey = by + math.sin(angle) * length
        r = int(max(18, min(88, 34 * shade)))
        g = int(max(45, min(140, 78 * shade)))
        b = int(max(18, min(72, 30 * shade)))
        draw.line([(bx, by), (ex, ey)], fill=(r, g, b, 255), width=7)

        for k in range(1, 10):
            t = k / 10.0
            px = bx + (ex - bx) * t
            py = by + (ey - by) * t
            sub_len = length * 0.48 * (1.12 - 0.6 * t)
            for side in (-1, 1):
                sa = angle + side * rng.uniform(0.42, 0.82)
                sx = px + math.cos(sa) * sub_len
                sy = py + math.sin(sa) * sub_len
                draw.line([(px, py), (sx, sy)], fill=(min(100, r + 6), min(155, g + 14), min(82, b + 6), 255), width=6)

    for row in range(24):
        t = row / 23.0
        y = 472 - t * 395
        span = 205 * math.sin(math.pi * (0.14 + 0.82 * t)) ** 0.65 * (1.0 - 0.50 * t)
        for side in (-1, 1):
            ang = -math.pi / 2 + side * rng.uniform(0.32, 1.02)
            draw_spray(256 + side * 4, y, ang, max(62, span + rng.uniform(-14, 24)), rng.uniform(0.72, 1.25))
        draw_spray(256 + rng.uniform(-16, 16), y, -math.pi / 2 + rng.uniform(-0.28, 0.28), rng.uniform(70, 125), rng.uniform(0.85, 1.32))

    img.save(os.path.join(ROOT, "thuja_needle.webp"), format="WEBP", quality=90)


def make_ornamental_grass_card():
    s = 512
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    rng = random.Random(512)

    for i in range(62):
        bx = 256 + rng.uniform(-48, 48)
        by = 506
        lean = (bx - 256) * 0.036 + rng.uniform(-0.62, 0.62)
        h = rng.uniform(220, 430)
        pts = []
        for k in range(13):
            t = k / 12.0
            px = bx + lean * (t ** 1.4) * 185
            py = by - t * h + (t ** 2.5) * 65
            pts.append((px, py))
        shade = rng.uniform(0.68, 1.15)
        col = (int(min(130, 62 * shade)), int(min(155, 96 * shade)), int(min(85, 42 * shade)), 255)
        draw.line(pts, fill=col, width=rng.randint(4, 7))
        if h > 345 and i % 4 == 0:
            tx, ty = pts[-1]
            draw.ellipse([tx - 5, ty - 24, tx + 5, ty + 14], fill=(192, 168, 122, 255))

    img.save(os.path.join(ROOT, "ornamental_grass.webp"), format="WEBP", quality=90)


if __name__ == "__main__":
    make_deciduous_leaf_card()
    make_pine_needle_card()
    make_thuja_needle_card()
    make_ornamental_grass_card()
    print("Generated upgraded dense foliage RGBA WebP cards.")
