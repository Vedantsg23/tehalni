"""Finds where the walls stood: the rim of each fort's plateau, where the land falls away steepest.

    python3 tools/walls.py path/to/tiles     (after tools/terrain.py)

Writes src/walls.json: for each fort the height of the rim and its outline, in metres from the summit.
"""

import json
import sys
from pathlib import Path

import numpy as np
import scipy.ndimage as nd
from skimage import measure

sys.argv = [sys.argv[0], sys.argv[1]]
import terrain as T  # noqa: E402  the same map, the same numbers

LIMITS = {  # how far below the summit to look, and the largest plateau in hectares
    "rajgad": (30, 210, 60), "torna": (44, 150, 70), "sinhagad": (20, 110, 60), "purandar": (46, 150, 60),
    "raigad": (30, 160, 170), "lohagad": (20, 90, 45), "visapur": (15, 90, 120), "tikona": (30, 90, 14),
    "tung": (24, 90, 9), "korigad": (34, 100, 60), "rohida": (24, 90, 20),
}  # prettier-ignore

whole = T.without_spikes(T.mosaic())
out = {}
for f in json.loads((T.ROOT / "src/forts.json").read_text()):
    if f["id"] not in LIMITS:
        continue
    lo, hi, most = LIMITS[f["id"]]
    n, cell = 400, 12.0
    at = (np.arange(n) - n / 2) * cell
    r, c = np.meshgrid((20 - (f["lat"] - at / T.KZ)) * T.S, (f["lon"] + at / T.KX - 72) * T.S, indexing="ij")
    h = nd.gaussian_filter(nd.map_coordinates(whole, [r, c], order=3), 1.2)
    gz, gx = np.gradient(h, cell)
    slope = np.hypot(gx, gz)
    mid = h[n // 2 - 12 : n // 2 + 13, n // 2 - 12 : n // 2 + 13]
    s = np.unravel_index(mid.argmax(), mid.shape)
    seed = (n // 2 - 12 + s[0], n // 2 - 12 + s[1])
    top = h[seed]
    best = None
    for down in range(lo, hi, 4):
        label, _ = nd.label(h > top - down)
        me = nd.binary_fill_holes(label == label[seed])
        area = me.sum() * cell**2 / 1e4
        if area < 1.5 or area > most or me[0].any() or me[-1].any() or me[:, 0].any() or me[:, -1].any():
            continue
        outside = nd.binary_dilation(me, iterations=5) & ~me
        inside = me & ~nd.binary_erosion(me, iterations=5)
        score = slope[outside].mean() - 0.75 * slope[inside].mean() + 0.02 * np.log(area)
        if best is None or score > best[0]:
            best = (score, down, area, me)
    score, down, area, me = best
    soft = nd.gaussian_filter(me.astype(float), 1.6)
    line = max(measure.find_contours(soft, 0.5), key=len)
    line = measure.approximate_polygon(line, 1.1)
    pts = [[round((c - n / 2) * cell), round((r - n / 2) * cell)] for r, c in line[:-1]]
    long = sum(np.hypot(*(np.array(pts[i]) - pts[i - 1])) for i in range(len(pts)))
    out[f["id"]] = pts
    print(f"{f['id']:9s} rim {top - down:5.0f} m, {down:3d} below the top, {area:5.1f} ha, {long / 1000:.1f} km round, {len(pts)} corners, score {score:.2f}")
(T.ROOT / "src/walls.json").write_text(json.dumps(out, separators=(",", ":")) + "\n")
