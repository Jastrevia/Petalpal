# Where the Garden's islands hide the water completely: nothing needs painting there (src/components/garden/water/coveredWater.ts).
# Run again when an island's picture or place changes (test/coveredWater.test.mjs says so). Needs Pillow and numpy:
#   python3 scripts/garden-covered-water.py
import hashlib, json, math, os, re
import numpy as np
from PIL import Image, ImageFilter

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
layout = open(os.path.join(root, 'src/components/garden/gardenMapLayout.ts')).read()
lands = re.findall(r"\{ id: '(\w+)', source: require\('@/([^']+)'\), x: (-?[\d.]+), y: (-?[\d.]+), width: ([\d.]+), rotation: (-?[\d.]+)", layout)
assert len(lands) == 7, len(lands)
X, Y, W, H, STEP, FINE, MARGIN = -60, -372, 2520, 2244, 12, 2, 5   # RESTING_WATER_BOUNDS; world units; samples a unit; units kept clear of an edge
hidden = np.zeros((H * FINE, W * FINE), bool)
made_from = []
for name, file, x, y, width, turn in lands:
    x, y, width, turn = map(float, (x, y, width, turn))
    path = os.path.join(root, file)
    alpha = Image.open(path).convert('RGBA').getchannel('A')
    scale, height = alpha.width / width, width * alpha.height / alpha.width
    # The least opaque pixel nearby, so no thin gap between two samples is missed.
    alpha = alpha.filter(ImageFilter.MinFilter(2 * math.ceil(scale / FINE) + 1))
    a, cx, cy = math.radians(turn), x + width / 2, y + height / 2
    c, s = math.cos(a), math.sin(a)
    # A sample's place in the world, turned back about the island's centre, then in the picture's own pixels.
    ox, oy = X + .5 / FINE - cx, Y + .5 / FINE - cy
    turned = alpha.transform((W * FINE, H * FINE), Image.AFFINE,
        (c * scale / FINE, s * scale / FINE, (c * ox + s * oy + width / 2) * scale, -s * scale / FINE, c * scale / FINE, (-s * ox + c * oy + height / 2) * scale), Image.NEAREST, fillcolor=0)
    # Three islands were painted at 251 to 253 of 255. The plain water colour lies under them, so nothing changes to the eye.
    hidden |= np.asarray(turned) >= 250
    made_from.append([name, x, y, width, turn, hashlib.sha256(open(path, 'rb').read()).hexdigest()[:16]])
clear = np.asarray(Image.fromarray((hidden * 255).astype('uint8')).filter(ImageFilter.MinFilter(2 * MARGIN * FINE + 1))) == 255
cell = STEP * FINE
cells = clear.reshape(H // STEP, cell, W // STEP, cell).all(axis=(1, 3))
# Specks are painted anyway: they save nothing and cost a rectangle each.
specks = Image.fromarray((cells * 255).astype('uint8'))
cells = np.asarray(specks.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))) == 255
# What is left to paint, as few rectangles as rows of cells allow: equal runs in rows below each other become one.
open_rects, done = {}, []
for row in range(cells.shape[0]):
    runs, start = [], None
    for col in range(cells.shape[1] + 1):
        shown = col < cells.shape[1] and not cells[row, col]
        if shown and start is None: start = col
        if not shown and start is not None: runs.append((start, col)); start = None
    for run in [r for r in open_rects if r not in runs]: done.append((*run, open_rects.pop(run), row))
    for run in runs: open_rects.setdefault(run, row)
done += [(*run, top, cells.shape[0]) for run, top in open_rects.items()]
rects = sorted([X + a * STEP, Y + top * STEP, X + b * STEP, Y + bottom * STEP] for a, b, top, bottom in done)
json.dump({'madeFrom': made_from, 'bounds': [X, Y, W, H], 'rects': rects}, open(os.path.join(root, 'src/components/garden/water/coveredWater.json'), 'w'), separators=(',', ':'))
print(f'{cells.mean():.1%} of the water is hidden; {len(rects)} rectangles are left to paint')
