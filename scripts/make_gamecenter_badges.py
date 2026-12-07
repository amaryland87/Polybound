"""Render 512x512 Game Center achievement badges for Polybound.

Style follows the game: deep purple background with sun rays, a glossy
3D tile in the category colour, and the goal number in a heavy rounded font.

Usage (macOS, needs Pillow):
    python3 scripts/make_gamecenter_badges.py resources/gamecenter-badges

The PNGs are uploaded by hand as each achievement's image in App Store Connect.
"""
import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)
S = 512
FONT = "/System/Library/Fonts/SFCompactRounded.ttf"

# (id, big text, small label, tile colour top, tile colour bottom)
BADGES = [
    ("first-win", "1", "WIN", "#4ade80", "#16a34a"),
    ("wins-10", "10", "WINS", "#4ade80", "#16a34a"),
    ("wins-50", "50", "WINS", "#4ade80", "#16a34a"),
    ("games-100", "100", "GAMES", "#60a5fa", "#2563eb"),
    ("enclose-10", "10", "BOXED", "#f472b6", "#db2777"),
    ("enclose-50", "50", "BOXED", "#f472b6", "#db2777"),
    ("core-50", "50", "CORE", "#22d3ee", "#0891b2"),
    ("core-250", "250", "CORE", "#22d3ee", "#0891b2"),
    ("score-50", "50+", "SCORE", "#fb923c", "#ea580c"),
    ("score-75", "75+", "SCORE", "#fb923c", "#ea580c"),
    ("level-10", "10", "LEVEL", "#a78bfa", "#7c3aed"),
    ("level-50", "50", "LEVEL", "#a78bfa", "#7c3aed"),
    ("ladder", "100", "LEVELS", "#fde047", "#eab308"),
    ("stars-100", "100", "STARS", "#fde047", "#eab308"),
    ("stars-300", "300", "STARS", "#fde047", "#eab308"),
    ("streak-3", "3", "DAYS", "#f87171", "#dc2626"),
    ("streak-7", "7", "DAYS", "#f87171", "#dc2626"),
    ("streak-30", "30", "DAYS", "#f87171", "#dc2626"),
    ("puzzles", "6", "PUZZLES", "#2dd4bf", "#0d9488"),
]


def hex2rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def font(size, weight=800):
    f = ImageFont.truetype(FONT, size)
    try:
        f.set_variation_by_axes([weight])
    except Exception:
        pass
    return f


def background():
    img = Image.new("RGB", (S, S))
    top, bot = hex2rgb("#5b6cf0"), hex2rgb("#7a2fc4")
    px = img.load()
    for y in range(S):
        t = y / (S - 1)
        c = tuple(int(top[i] + (bot[i] - top[i]) * t) for i in range(3))
        for x in range(S):
            px[x, y] = c
    # soft sun rays from the centre
    rays = Image.new("L", (S, S), 0)
    d = ImageDraw.Draw(rays)
    cx = cy = S / 2
    for k in range(16):
        a0 = k * (2 * math.pi / 16)
        a1 = a0 + math.pi / 32
        d.polygon([(cx, cy),
                   (cx + 800 * math.cos(a0), cy + 800 * math.sin(a0)),
                   (cx + 800 * math.cos(a1), cy + 800 * math.sin(a1))], fill=38)
    rays = rays.filter(ImageFilter.GaussianBlur(6))
    img.paste(Image.new("RGB", (S, S), (255, 255, 255)), (0, 0), rays)
    return img


def tile(img, c_top, c_bot):
    x0, y0, x1, y1 = 76, 66, 436, 426
    r = 72
    # drop shadow
    sh = Image.new("L", (S, S), 0)
    ImageDraw.Draw(sh).rounded_rectangle((x0, y0 + 26, x1, y1 + 26), r, fill=150)
    sh = sh.filter(ImageFilter.GaussianBlur(14))
    img.paste(Image.new("RGB", (S, S), (20, 10, 60)), (0, 0), sh)
    # 3D base (darker block edge)
    base = tuple(max(0, int(v * 0.62)) for v in hex2rgb(c_bot))
    ImageDraw.Draw(img).rounded_rectangle((x0, y0 + 22, x1, y1 + 22), r, fill=base)
    # face gradient
    face = Image.new("RGB", (S, S))
    t, b = hex2rgb(c_top), hex2rgb(c_bot)
    fp = face.load()
    for y in range(y0, y1 + 1):
        k = (y - y0) / (y1 - y0)
        c = tuple(int(t[i] + (b[i] - t[i]) * k) for i in range(3))
        for x in range(x0, x1 + 1):
            fp[x, y] = c
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle((x0, y0, x1, y1), r, fill=255)
    img.paste(face, (0, 0), mask)
    # glossy highlight bar like the game's pieces
    gl = Image.new("L", (S, S), 0)
    ImageDraw.Draw(gl).rounded_rectangle((x0 + 40, y0 + 30, x0 + 190, y0 + 62), 16, fill=150)
    ImageDraw.Draw(gl).ellipse((x0 + 40, y0 + 78, x0 + 70, y0 + 108), fill=150)
    img.paste(Image.new("RGB", (S, S), (255, 255, 255)), (0, 0), gl)
    # white rim
    ImageDraw.Draw(img).rounded_rectangle((x0, y0, x1, y1), r, outline=(255, 255, 255), width=6)


def text_with_outline(d, xy, s, f, fill, outline, width):
    d.text(xy, s, font=f, fill=fill, anchor="mm", stroke_width=width, stroke_fill=outline)


def render(bid, big, label, c_top, c_bot):
    img = background()
    tile(img, c_top, c_bot)
    d = ImageDraw.Draw(img)
    size = {1: 230, 2: 200, 3: 150}.get(len(big), 130)
    ink = (28, 21, 82)
    text_with_outline(d, (256, 224), big, font(size, 900), (255, 255, 255), ink, 12)
    text_with_outline(d, (256, 362), label, font(54, 800), (255, 255, 255), ink, 8)
    img.save(OUT / f"{bid}.png", "PNG", dpi=(72, 72))


for b in BADGES:
    render(*b)
print(f"wrote {len(BADGES)} badges to {OUT}")
