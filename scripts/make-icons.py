"""Draw the app icon: a grassy isometric tile with a sprout, on a pastel sea."""
import sys
from PIL import Image, ImageDraw

def icon(size: int) -> Image.Image:
    S = size * 4  # supersample for smooth edges
    im = Image.new('RGB', (S, S))
    d = ImageDraw.Draw(im)
    for y in range(S):  # sea gradient
        t = y / S
        d.line([(0, y), (S, y)], fill=(int(150 - 30 * t), int(196 - 26 * t), int(212 - 20 * t)))
    cx, cy, w, h, depth = S / 2, S * 0.5, S * 0.34, S * 0.17, S * 0.1
    top = [(cx, cy - h), (cx + w, cy), (cx, cy + h), (cx - w, cy)]
    d.polygon([(cx - w, cy), (cx, cy + h), (cx, cy + h + depth), (cx - w, cy + depth)], fill=(196, 168, 120))
    d.polygon([(cx, cy + h), (cx + w, cy), (cx + w, cy + depth), (cx, cy + h + depth)], fill=(168, 140, 98))
    d.polygon(top, fill=(150, 196, 120))
    # Sprout: stem and two leaves.
    sx, sy = cx, cy - h * 0.1
    d.line([(sx, sy), (sx, sy - S * 0.2)], fill=(70, 120, 60), width=int(S * 0.025))
    d.ellipse([sx - S * 0.13, sy - S * 0.26, sx - S * 0.005, sy - S * 0.19], fill=(120, 182, 90))
    d.ellipse([sx + S * 0.005, sy - S * 0.29, sx + S * 0.14, sy - S * 0.22], fill=(140, 198, 104))
    d.ellipse([sx - S * 0.035, sy - S * 0.03, sx + S * 0.035, sy + S * 0.02], fill=(214, 186, 120))
    return im.resize((size, size), Image.LANCZOS)

out = sys.argv[1]
for n, name in [(192, 'icon-192.png'), (512, 'icon-512.png'), (180, 'apple-touch-icon.png'), (48, 'favicon.png')]:
    icon(n).save(f'{out}/{name}')
print('ok')
