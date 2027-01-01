"""Makes src/land/land.bin, the land the page draws, from NASA's height tiles.

    python3 tools/terrain.py path/to/tiles

The tiles are SRTM, one height every arc second (30 m): N17..N19 by E072..E074, as .hgt files.
They are in the public domain. Needs numpy, scipy and numba.
"""

import json
import sys
from pathlib import Path

import numpy as np
import scipy.ndimage as nd
from numba import njit

SRC = Path(sys.argv[1])
ROOT = Path(__file__).resolve().parent.parent
S = 3600  # samples in a degree
LAT, LON = 18.41, 73.68  # the middle of the map
KX = 111412.84 * np.cos(np.radians(LAT)) - 93.5 * np.cos(3 * np.radians(LAT))  # metres in a degree
KZ = 111132.92 - 559.82 * np.cos(2 * np.radians(LAT))
NEAR, FAR = (2048, 40.0), (768, 320.0)  # samples along a side, metres between them


def mosaic():
    whole = np.zeros((3 * S + 1, 3 * S + 1), np.float32)
    for la in (17, 18, 19):
        for lo in (72, 73, 74):
            f = SRC / f"N{la}E{lo:03d}.hgt"
            if not f.exists() or f.stat().st_size < 1000:
                print("no tile, so sea:", f.name)
                continue
            r, c = (19 - la) * S, (lo - 72) * S
            whole[r : r + S + 1, c : c + S + 1] = np.fromfile(f, ">i2").reshape(S + 1, S + 1)
    return whole


def grid(n, cell):
    at = (np.arange(n) + 0.5 - n / 2) * cell
    return np.meshgrid((20 - (LAT - at / KZ)) * S, (LON + at / KX - 72) * S, indexing="ij")


def lakes(m):
    """Water was made flat by the people who cleaned the tiles. Nothing else is that flat for so long."""
    flat = nd.maximum_filter(m, 3) == nd.minimum_filter(m, 3)
    label, n = nd.label(flat)
    size = nd.sum_labels(flat, label, np.arange(n + 1))
    big = size > 160
    wet = nd.binary_dilation(big[label] & flat, np.ones((3, 3)))
    return wet


def without_spikes(m):
    """At a cliff the radar sometimes saw a horn or a hole that isn't there. A ridge is as high as its
    neighbours in at least one direction. A horn is higher than its neighbours in all of them."""
    for sign in (1, -1):
        h = m * sign
        for reach in (1, 2, 3):
            best = np.full_like(h, -1e9)
            for dy, dx in ((0, 1), (1, 0), (1, 1), (1, -1), (1, 2), (2, 1), (2, -1), (1, -2)):
                a = np.roll(h, (dy * reach, dx * reach), (0, 1))
                b = np.roll(h, (-dy * reach, -dx * reach), (0, 1))
                best = np.maximum(best, np.minimum(a, b))
            h = np.minimum(h, best + 7 + 4 * reach)
        m = h * sign
    return m


def raise_summits(h, cell):
    """A peak narrower than 30 m gets lost between two samples. Give it back its surveyed height."""
    forts = json.loads((ROOT / "src/forts.json").read_text())
    n = len(h)
    yy, xx = np.mgrid[0:n, 0:n]
    for f in forts:
        x, z = (f["lon"] - LON) * KX / cell + n / 2 - 0.5, (LAT - f["lat"]) * KZ / cell + n / 2 - 0.5
        i, j = int(round(z)), int(round(x))
        lack = f["height"] - h[i - 1 : i + 2, j - 1 : j + 2].max()
        if lack > 1 and f["id"] != "lingana":  # the needle of Lingana is built by the page
            a, b, c, d = i - 6, i + 7, j - 6, j + 7
            r2 = ((yy[a:b, c:d] - z) ** 2 + (xx[a:b, c:d] - x) ** 2) * cell**2
            h[a:b, c:d] += lack * np.exp(-r2 / 62.0**2)
        print(f"{f['id']:10s} {f['height']:5d} m, in the tiles {f['height'] - lack:6.0f} m")


@njit(cache=True)
def pack(v):
    """Each height is guessed from its neighbours, and only the error is written, in as few bits as it takes."""
    h, w = v.shape
    out = np.zeros(h * w * 3, np.uint8)
    pos = 0
    err = np.zeros((2, w + 2), np.int64)
    for y in range(h):
        now, up = err[y & 1], err[1 - (y & 1)]
        for x in range(w):
            a = v[y, x - 1] if x else (v[y - 1, 0] if y else 0)
            b = v[y - 1, x] if y else a
            c = v[y - 1, x - 1] if x and y else b
            p = min(a, b) if c >= max(a, b) else max(a, b) if c <= min(a, b) else a + b - c
            e = v[y, x] - p
            near = (now[x] * 2 + up[x + 1] + up[x + 2]) if y else now[x] * 4
            k = 0
            while (4 << k) <= near and k < 12:
                k += 1
            u = 2 * e if e >= 0 else -2 * e - 1
            q = u >> k
            if q >= 24:  # a big jump: 24 ones and then the number itself
                for _ in range(24):
                    out[pos >> 3] |= 128 >> (pos & 7)
                    pos += 1
                for i in range(15, -1, -1):
                    if (u >> i) & 1:
                        out[pos >> 3] |= 128 >> (pos & 7)
                    pos += 1
            else:
                for _ in range(q):
                    out[pos >> 3] |= 128 >> (pos & 7)
                    pos += 1
                pos += 1
                for i in range(k - 1, -1, -1):
                    if (u >> i) & 1:
                        out[pos >> 3] |= 128 >> (pos & 7)
                    pos += 1
            now[x + 1] = abs(e)
        now[0] = now[1]
        now[w + 1] = now[w]
    return out[: (pos + 7) >> 3]


def runs(mask):
    """A black and white picture as the lengths of its runs, two bytes each."""
    f = mask.ravel()
    edges = np.flatnonzero(np.diff(f.astype(np.int8))) + 1
    lengths = np.diff(np.concatenate([[0], edges, [f.size]]))
    out = [] if not f[0] else [0]
    for n in lengths.tolist():
        while n > 65535:
            out += [65535, 0]
            n -= 65535
        out.append(n)
    return np.array(out, "<u2")


if __name__ == "__main__":
    whole = mosaic()
    wet = lakes(whole)
    whole = without_spikes(whole)
    n, cell = NEAR
    r, c = grid(n, cell)
    h = nd.map_coordinates(whole, [r, c], order=3, mode="nearest").astype(np.float32)
    water = nd.map_coordinates(wet.astype(np.float32), [r, c], order=1) > 0.5
    level = nd.map_coordinates(nd.minimum_filter(whole, 3), [r, c], order=0)
    # the radar's own noise, a metre or two, shows on the plains: smooth where the land is nearly flat
    rough = np.sqrt(nd.uniform_filter((h - nd.gaussian_filter(h, 2.5)) ** 2, 7))
    calm = np.clip((5.0 - rough) / 3.5, 0, 1)
    h += (nd.gaussian_filter(h, 1.5) - h) * calm
    raise_summits(h, cell)
    h[water] = level[water]
    near = np.round(h).astype(np.int64)

    n2, cell2 = FAR
    r, c = grid(n2, cell2)
    soft = nd.gaussian_filter(whole, cell2 / 30 / 2.6)
    ridge = nd.maximum_filter(whole, int(cell2 / 30) | 1)
    far = np.round(nd.map_coordinates(soft * 0.45 + nd.gaussian_filter(ridge, 3) * 0.55, [np.clip(r, 0, 3 * S), np.clip(c, 0, 3 * S)], order=1)).astype(np.int64)
    out = (r < 0) | (r > 3 * S) | (c < 0) | (c > 3 * S)
    print("far map outside the tiles:", out.mean())

    parts = [pack(near).tobytes(), pack(far).tobytes(), runs(water).tobytes()]
    head = np.array([len(p) for p in parts], "<u4").tobytes()
    (ROOT / "src/land/land.bin").write_bytes(head + b"".join(parts))
    print("near %.2f bits a sample" % (len(parts[0]) * 8 / near.size), [len(p) // 1024 for p in parts], "KB", "lakes", round(water.sum() * cell * cell / 1e6), "km2")
