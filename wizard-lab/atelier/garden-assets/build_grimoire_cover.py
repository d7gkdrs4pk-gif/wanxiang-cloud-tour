"""Paint the G.2 grimoire cover with Python 3 and Pillow.

Run this script to export the transparent WebP beside its source. All shapes,
cloth, ribbons and hardware are project-original and drawn below.
"""
from PIL import Image, ImageDraw, ImageFilter
from math import sin, cos, pi
from random import Random
from pathlib import Path
root = Path(__file__).resolve().parent
scale = 4
image = Image.new('RGBA', (212 * scale, 174 * scale))
draw = ImageDraw.Draw(image)

def project(x, y, z=0):
    return (scale * (33 + x * 1.02 + y * 0.34), scale * (47 - x * 0.265 + y * 0.74 + z))

def points(arr, z=0):
    return [project(*p, z) for p in arr]

def polygon(a, c, z=0):
    draw.polygon(points(a, z), fill=c)

def stroke(a, c, w=1, z=0):
    draw.line(points(a, z), fill=c, width=max(1, round(w * scale)), joint='curve')

def bezier(a, b, c, e):
    curve = []
    for step in range(17):
        t = step / 16
        weights = ((1 - t)**3, 3*t*(1 - t)**2, 3*t*t*(1 - t), t**3)
        curve.append(tuple(sum(w * p[axis] for w, p in zip(weights, (a, b, c, e)))
                           for axis in (0, 1)))
    return curve

def ellipse(x, y, rx, ry, c, w=0):
    a = [(x + rx * cos(i * pi / 36), y + ry * sin(i * pi / 36)) for i in range(73)]
    if w:
        stroke(a, c, w)
    else:
        polygon(a, c)

shadow = Image.new('RGBA', image.size)
shadow_draw = ImageDraw.Draw(shadow)
shadow_draw.ellipse((39 * scale, 104 * scale, 196 * scale, 153 * scale), fill=(5, 12, 23, 100))
image.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(7 * scale)))

# Lower board, paper block and ribbons.
base = [(0, 0), (115, -1), (118, 2), (119, 125), (116, 129), (1, 129), (-4, 126), (-4, 3)]
polygon(base, '#1d322f', 14)
stroke([(0, 129), (116, 129), (119, 125)], '#815e3b', 2, 14)
polygon([(116, 3), (117, 125), (114, 128), (2, 128), (1, 121), (112, 122)], '#c4a770', 11)
draw.polygon([project(0, 126, 2), project(116, 126, 2), project(116, 126, 12), project(1, 126, 12)], fill='#e4d3a5')
draw.polygon([project(116, 3, 2), project(116, 126, 2), project(116, 126, 12), project(116, 3, 12)], fill='#ab9068')
for i in [4, 6, 9, 11]:
    stroke([(3, 126), (29, 126.6), (68, 125.8), (114, 126)], '#bca682', 0.53, i)
    stroke([(116, 4), (116, 119)], '#dbc292', 0.52, i)
polygon([(28, 124), (40, 124), (40, 146), (34, 140), (29, 146)], '#8e3a40', 9)
stroke([(30, 125), (30.5, 142)], '#db7c69', 1, 8)
polygon(base, '#172f32', 3)
polygon(base, '#a8834b', 1.6)
polygon(base, '#234441')

# Cloth corner-to-corner gradient, subtle crossgrain, bevelled book spine.
for i in range(124):
    stroke([(1, i + 2), (115, i + 2)], (46 - i // 8, 83 - i // 7, 73 - i // 8, 255), 0.95)
rand = Random(8368)
for _ in range(900):
    x = rand.uniform(4, 114)
    y = rand.uniform(4, 123)
    c = rand.choice(['#345a4f', '#376053', '#2c5047', '#2f564b'])
    stroke([(x, y), (x + 0.85, y - 0.06)], c, 0.3)
polygon([(0, 0), (11, 0), (11, 127), (0, 128), (-3, 125), (-3, 4)], '#29443f')
stroke([(1, 0), (1, 128)], '#698572', 2)
stroke([(10, 0), (10, 127)], '#182f30', 2)
stroke([(12, 2), (12, 125)], '#6d7b60', 1)
for v in [13, 108]:
    polygon([(-3, v), (11, v), (11, v + 6), (-4, v + 6)], '#855f3a')
    stroke([(-3, v + 0.6), (11, v + 0.7)], '#d8b678', 1.25)
stroke([(18, 8), (109, 8), (109, 117), (18, 117), (18, 8)], '#af9162', 1.3)
stroke([(21, 12), (105, 12), (105, 113), (21, 113), (21, 12)], '#537667', 0.9)
for x, horizontal in [(16, 1), (112, -1)]:
    for y, vertical in [(4, 1), (120, -1)]:
        corner = [(x + dx * horizontal, y + dy * vertical) for dx, dy in [(-1, -1), (19, 0), (16, 4), (9, 5), (5, 10), (3, 17), (0, 19)]]
        polygon(corner, '#b28a54')
        stroke(corner[:4], '#f9daa0', 1.5)
        ellipse(x + 4 * horizontal, y + 4 * vertical, 1.8, 1.8, '#eace8e')
        ellipse(x + 4 * horizontal, y + 4 * vertical, 0.8, 0.8, '#684f3d')

# The wizard's eye on a gold astrolabe. Asymmetric amber plates and teal enamel.
for rx, colour, w in [(30, '#152e31', 3), (29, '#b89959', 1.5), (25, '#71937a', 1)]:
    ellipse(63, 61, rx, rx, colour, w)
for j in range(16):
    a = j * pi / 8
    stroke([(63 + cos(a) * 29, 61 + sin(a) * 29), (63 + cos(a) * (34 if j % 4 == 0 else 31), 61 + sin(a) * (34 if j % 4 == 0 else 31))], '#d7b97c', 1.2)
for a, colour in [(0, '#c4a168'), (pi / 2, '#d4b37b'), (pi, '#c4a168'), (3 * pi / 2, '#f2d49a')]:
    bx, by = (63 + cos(a) * 33, 61 + sin(a) * 33)
    v = (cos(a), sin(a))
    k = (-v[1], v[0])
    polygon([(bx + v[0] * 7, by + v[1] * 7), (bx + k[0] * 2.2, by + k[1] * 2.2), (bx - v[0] * 1.5, by - v[1] * 1.5), (bx - k[0] * 2.2, by - k[1] * 2.2)], colour)
upper = bezier((39, 61), (51, 41), (71, 39), (87, 59))
lower = bezier((87, 59), (76, 78), (57, 82), (39, 61))
polygon(upper + lower, '#d6a967')
stroke(upper + lower, '#a1784e', 1)
upper = bezier((42, 61), (55, 47), (73, 45), (84, 59))
lower = bezier((84, 59), (71, 72), (58, 75), (42, 61))
polygon(upper + lower, '#142e37')
polygon(bezier((45, 61), (57, 49), (71, 48), (82, 59)) + bezier((82, 59), (71, 69), (55, 73), (45, 61)), '#e8dba6')
ellipse(63, 60, 9.7, 10.5, '#34685e')
ellipse(63, 60, 7.8, 8.9, '#87c0a2')
polygon([(61, 53), (66, 60), (62, 68), (60, 60)], '#182f37')
ellipse(66.7, 55.3, 1.7, 1.7, '#f5f5cf')
stroke(upper, '#f7d59a', 1.4)
for y, sgn in [(24, 1), (98, -1)]:
    for x, s in [(24, 1), (102, -1)]:
        curve = [(x + s * xx, y + sgn * yy) for xx, yy in bezier((0, 4), (13, 7), (18, 6), (24, -3))]
        stroke(curve, '#a28e66', 1)

# Side clasp.
polygon([(108, 49), (125, 49), (128, 52), (128, 61), (125, 64), (108, 64), (103, 60), (103, 53)], '#68573c', 2)
polygon([(108, 50), (125, 50), (127, 52), (127, 61), (125, 63), (108, 63), (104, 59), (104, 54)], '#bc9257')
stroke([(105, 54), (109, 51), (124, 51)], '#f3d59a', 1.5)
ellipse(113, 57, 3.4, 3.4, '#6f5942')
ellipse(113, 56.6, 2.1, 2.1, '#98af8b')
image.resize((318, 261), Image.Resampling.LANCZOS).save(root / 'grimoire-cover.webp', quality=94, method=6)
