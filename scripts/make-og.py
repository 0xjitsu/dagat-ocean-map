from PIL import Image, ImageDraw, ImageFont
import math, os

W, H = 1200, 630
img = Image.new("RGB", (W, H), "#071426")
draw = ImageDraw.Draw(img, "RGBA")

# Subtle abyssal depth gradient
for y in range(H):
    t = y / H
    r = int(7 + (13 - 7) * (1 - t))
    g = int(20 + (47 - 20) * (1 - t))
    b = int(38 + (77 - 38) * (1 - t))
    draw.line([(0, y), (W, y)], fill=(r, g, b))

# Soft underwater light shafts
for cx in (160, 420, 740, 1020):
    draw.polygon([(cx - 35, 0), (cx + 35, 0), (cx + 150, H), (cx + 30, H)], fill=(116, 211, 198, 13))

# Right-side stylized 8x6 underwater coastal tile world
gx0, gy0 = 665, 118
cols, rows = 8, 6
tw, th = 58, 64
for r in range(rows):
    for c in range(cols):
        x = gx0 + c * tw
        y = gy0 + r * th
        draw.rectangle([x + 2, y + 2, x + tw - 2, y + th - 2], fill=(13, 32, 56, 175), outline=(245, 236, 215, 26), width=1)
        if r == 0:
            # Mangrove shoreline
            draw.ellipse([x + 12, y + 12, x + 36, y + 36], fill=(78, 139, 99, 235))
            draw.ellipse([x + 26, y + 22, x + 48, y + 46], fill=(111, 179, 133, 215))
        elif r == 1:
            # Seagrass lagoon
            for k in range(4):
                bx = x + 12 + k * 11
                draw.line([(bx, y + 52), (bx + 4, y + 22)], fill=(125, 184, 142, 220), width=3)
        elif r in (2, 3, 4):
            # Fringing coral reef
            is_mpa = (2 <= c <= 5 and 2 <= r <= 4)
            if is_mpa:
                draw.rectangle([x + 3, y + 3, x + tw - 3, y + th - 3], fill=(116, 211, 198, 34), outline=(116, 211, 198, 220), width=2)
            col = (224, 109, 83, 235) if (c + r) % 2 == 0 else (242, 140, 107, 225)
            draw.ellipse([x + 14, y + 16, x + 38, y + 40], fill=col)
            draw.ellipse([x + 28, y + 24, x + 46, y + 44], fill=col)
        else:
            # Outer slope fish
            draw.ellipse([x + 18, y + 28, x + 36, y + 36], fill=(245, 236, 215, 165))

# Label under tile world
def load_font(paths, size):
    for p in paths:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                pass
    return ImageFont.load_default()

serif_paths = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf",
    "/usr/share/fonts/truetype/freefont/FreeSerifBold.ttf",
]
sans_paths = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
]
sans_bold_paths = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
]

f_eyebrow = load_font(sans_bold_paths, 17)
f_title = load_font(serif_paths, 64)
f_sub = load_font(sans_paths, 24)
f_meta = load_font(sans_bold_paths, 18)
f_small = load_font(sans_paths, 16)

# Left column editorial typography
lx = 72
draw.text((lx, 112), "PALARUAN  ·  OPEN OCEAN PLAY", font=f_eyebrow, fill=(116, 211, 198, 255))
draw.text((lx, 150), "Dagat Regrowth", font=f_title, fill=(245, 236, 215, 255))
draw.text((lx, 242), "Costa Rica grew its forest back.", font=f_sub, fill=(183, 198, 219, 255))
draw.text((lx, 276), "Now reverse it into Philippine seas.", font=f_sub, fill=(245, 236, 215, 255))

# Key ecological pills (hairline)
stats = [
    ("APO ISLAND MPA", "5–9 yr spillover lag", (116, 211, 198, 255)),
    ("MANGROVES", "76% right-zone vs 15%", (111, 179, 133, 255)),
    ("NOAA CRW", "Live DHW heatwaves", (224, 109, 83, 255)),
]
sy = 352
for label, val, accent in stats:
    draw.rectangle([lx, sy, lx + 520, sy + 44], fill=(13, 32, 56, 200), outline=(245, 236, 215, 36), width=1)
    draw.rectangle([lx, sy, lx + 6, sy + 44], fill=accent)
    draw.text((lx + 20, sy + 12), label, font=f_meta, fill=accent)
    draw.text((lx + 235, sy + 13), val, font=f_small, fill=(245, 236, 215, 235))
    sy += 56

draw.text((lx, 558), "taralaro · citizen science · agent-playable JSON CLI · Sanzo Wada palette", font=f_small, fill=(183, 198, 219, 200))
draw.text((gx0, gy0 + rows * th + 16), "96-tile coastal bay  ·  Mangrove → Seagrass → Reef → Slope", font=f_small, fill=(183, 198, 219, 210))

out = "/workspace/dagat-ocean-map/public/og-regrowth.png"
img.save(out, "PNG", optimize=True)
print("Saved OG image:", out, os.path.getsize(out), "bytes")
