import places from "../forts.json";
import { CELL, FAR, FAR_CELL, NEAR, type Packed } from "./unpack";

/** The middle of the map, and how many metres a degree has there. x runs east and z runs south. */
const LAT = 18.41,
  LON = 73.68,
  rad = Math.PI / 180,
  KX = 111412.84 * Math.cos(LAT * rad) - 93.5 * Math.cos(3 * LAT * rad),
  KZ = 111132.92 - 559.82 * Math.cos(2 * LAT * rad);
export const place = (lat: number, lon: number): [number, number] => [(lon - LON) * KX, (LAT - lat) * KZ];

/** How far the ground sinks below a level line of sight, for each square metre of distance. The air bends the line a little, too. */
export const CURVE = (1 - 0.13) / (2 * 6371000);

export type Fort = { id: string; name: string; marathi: string; height: number; x: number; y: number; z: number };

export class Land {
  readonly forts: Fort[];
  constructor(readonly map: Packed) {
    this.forts = places.map((p) => {
      const [x, z] = place(p.lat, p.lon);
      return { id: p.id, name: p.name, marathi: p.marathi, height: p.height, x, y: Math.max(p.height, this.at(x, z)), z };
    });
  }

  /** Metres above the sea. */
  at(x: number, z: number) {
    const m = this.map,
      e = Math.max(Math.abs(x), Math.abs(z));
    return e < 40400
      ? look(m.near, NEAR, x / CELL + NEAR / 2 - 0.5, z / CELL + NEAR / 2 - 0.5)
      : look(m.far, FAR, x / FAR_CELL + FAR / 2 - 0.5, z / FAR_CELL + FAR / 2 - 0.5);
  }

  /** Can someone on a tower of one fort see a tower of the other? */
  sees(a: Fort, b: Fort, tower = 8): boolean {
    if (a.id > b.id) return this.sees(b, a, tower);
    const dx = b.x - a.x,
      dz = b.z - a.z,
      long = Math.hypot(dx, dz),
      ya = a.y + tower,
      yb = b.y + tower - CURVE * long * long;
    for (let d = 160; d < long - 160; d += 25) {
      const t = d / long;
      if (this.at(a.x + dx * t, a.z + dz * t) - CURVE * d * d > ya + (yb - ya) * t) return false;
    }
    return true;
  }

  /** The skyline all the way round, as angles above the horizon in degrees, north first. One line for each band of distance. */
  skyline(x: number, y: number, z: number, n: number, bands: number[]) {
    const lines = bands.map(() => new Float32Array(n).fill(-90));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2,
        s = Math.sin(a),
        c = -Math.cos(a);
      for (let d = 90, k = 0; d < 118000; d *= 1.011) {
        while (k < bands.length - 1 && d > bands[k]) k++;
        const e = (this.at(x + s * d, z + c * d) - CURVE * d * d - y) / d;
        if (e > lines[k][i]) lines[k][i] = e;
      }
    }
    for (const l of lines) for (let i = 0; i < n; i++) l[i] = Math.atan(l[i]) / rad;
    return lines;
  }
}

function look(m: Float32Array, n: number, u: number, v: number) {
  u = Math.max(0, Math.min(n - 1.001, u));
  v = Math.max(0, Math.min(n - 1.001, v));
  const i = u | 0,
    j = v | 0,
    f = u - i,
    g = v - j,
    k = j * n + i;
  return (m[k] * (1 - f) + m[k + 1] * f) * (1 - g) + (m[k + n] * (1 - f) + m[k + n + 1] * f) * g;
}
