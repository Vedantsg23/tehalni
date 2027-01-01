import type { Gpu, Program, Tex } from "../gl";
import type { Fort, Land } from "../land/land";
import walls from "../walls.json";

type Built = { vao: WebGLVertexArrayObject; count: number };
const outlines = walls as unknown as Record<string, [number, number][]>;

/** The rim of a fort's plateau, with round corners: x and z from the summit, and the height above the sea. */
export function rim(f: Fort, land: Land): [number, number, number][] {
  const line = outlines[f.id];
  if (!line) return [];
  const pts = line.flatMap((p, i) => {
    const q = line[(i + 1) % line.length];
    return [0.24, 0.76].map((t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
  });
  let y = pts.map(([x, z]) => land.at(f.x + x, f.z + z));
  for (let k = 0; k < 3; k++) y = y.map((v, i) => (v * 2 + y[(i + 1) % y.length] + y[(i + y.length - 1) % y.length]) / 4);
  return pts.map((p, i) => [p[0], p[1], y[i]]);
}

/** The wall along the rim, with its towers and battlements. */
function wall(pts: [number, number, number][]) {
  const v: number[] = [],
    idx: number[] = [];
  let n = 0;
  // the point of the rim, how far from there, which way it faces, and which way the wall runs
  const put = (g: number[], ox: number, oy: number, oz: number, nx: number, ny: number, nz: number, tx: number, tz: number) => {
    v.push(g[0], g[1], g[2], ox, oy, oz, nx, ny, nz, tx, tz);
    return n++;
  };
  const quad = (a: number, b: number, c: number, d: number) => idx.push(a, b, c, a, c, d);
  const walk: [number, number, number][] = [];
  let left = 0;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length],
      l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    for (; left < l; left += 7) walk.push([0, 1, 2].map((k) => p[k] + ((q[k] - p[k]) * left) / l) as [number, number, number]);
    left -= l;
  });
  const m = walk.length,
    area = pts.reduce((s, p, i) => s + p[0] * pts[(i + 1) % pts.length][1] - p[1] * pts[(i + 1) % pts.length][0], 0),
    way = area > 0 ? 1 : -1,
    dir = walk.map((_, i) => {
      const a = walk[(i + m - 1) % m],
        b = walk[(i + 1) % m],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [((b[0] - a[0]) / l) * way, ((b[1] - a[1]) / l) * way];
    });
  const thick = 3.2,
    high = 6.4,
    deep = -12;
  // the wall: outside, walkway, inside
  const rows = walk.map((g, i) => {
    const [tx, tz] = dir[i],
      nx = tz,
      nz = -tx; // outwards
    const p = (o: number, y: number, ax: number, ay: number, az: number) => put(g, nx * o, y, nz * o, ax, ay, az, tx, tz);
    return [
      p(1.1, deep, nx, 0, nz), p(0, high, nx, 0.12, nz), p(0, high, 0, 1, 0), p(-thick, high, 0, 1, 0), p(-thick, high, -nx, 0, -nz), p(-thick - 0.4, deep, -nx, 0, -nz),
    ]; // prettier-ignore
  });
  rows.forEach((a, i) => {
    let b = rows[(i + 1) % m];
    if (way < 0) [a, b] = [b, a];
    for (const k of [0, 2, 4]) quad(a[k], a[k + 1], b[k + 1], b[k]);
  });
  // battlements
  walk.forEach((g, i) => {
    const [tx, tz] = dir[i],
      nx = tz,
      nz = -tx;
    for (const s of [-1.75, 1.75]) {
      const box = (o: number, a: number, y: number, ax: number, ay: number, az: number) =>
        put(g, nx * o + tx * (s + a), y, nz * o + tz * (s + a), ax, ay, az, tx, tz);
      const [w, h, d] = [1.15, 1.5, 0.75];
      quad(
        box(0, -w, high, nx, 0, nz),
        box(0, w, high, nx, 0, nz),
        box(0, w * 0.7, high + h, nx, 0, nz),
        box(0, -w * 0.7, high + h, nx, 0, nz),
      );
      quad(
        box(-d, w, high, -nx, 0, -nz),
        box(-d, -w, high, -nx, 0, -nz),
        box(-d, -w * 0.7, high + h, -nx, 0, -nz),
        box(-d, w * 0.7, high + h, -nx, 0, -nz),
      );
      quad(
        box(0, -w * 0.7, high + h, 0, 1, 0),
        box(0, w * 0.7, high + h, 0, 1, 0),
        box(-d, w * 0.7, high + h, 0, 1, 0),
        box(-d, -w * 0.7, high + h, 0, 1, 0),
      );
      quad(
        box(0, w, high, tx, 0, tz),
        box(-d, w, high, tx, 0, tz),
        box(-d, w * 0.7, high + h, tx, 0, tz),
        box(0, w * 0.7, high + h, tx, 0, tz),
      );
      quad(
        box(-d, -w, high, -tx, 0, -tz),
        box(0, -w, high, -tx, 0, -tz),
        box(0, -w * 0.7, high + h, -tx, 0, -tz),
        box(-d, -w * 0.7, high + h, -tx, 0, -tz),
      );
    }
  });
  // round towers where it turns, and wherever a stretch gets long
  let since = 99;
  walk.forEach((g, i) => {
    since++;
    const a = dir[(i + m - 3) % m],
      b = dir[(i + 3) % m],
      turn = Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]));
    if (since < 9 || (turn < 0.42 && since < 30)) return;
    since = 0;
    const r = 6.8,
      tall = high + 2.4,
      c = 16,
      [tx, tz] = dir[i],
      cx = tz * 1.6,
      cz = -tx * 1.6,
      ring: number[][] = [];
    for (let k = 0; k <= c; k++) {
      const q = (k / c) * Math.PI * 2,
        ax = Math.cos(q),
        az = Math.sin(q);
      ring.push([
        put(g, cx + ax * (r + 1.5), deep - 5, cz + az * (r + 1.5), ax, 0.1, az, -az, ax), put(g, cx + ax * r, tall, cz + az * r, ax, 0.1, az, -az, ax),
        put(g, cx + ax * r, tall, cz + az * r, 0, 1, 0, -az, ax), put(g, cx, tall, cz, 0, 1, 0, 1, 0),
      ]); // prettier-ignore
    }
    for (let k = 0; k < c; k++) {
      const [p, q] = [ring[k], ring[k + 1]];
      quad(q[0], q[1], p[1], p[0]);
      idx.push(p[2], q[2], q[3]);
    }
  });
  return { v: new Float32Array(v), idx: new Uint32Array(idx) };
}

/** What stands on a fort: walls, a flag, and trees round it. */
export class Things {
  private built = new Map<string, Built | null>();
  private wallP: Program;
  private flagP: Program;
  private treeP: Program;
  private flag: Built;
  private empty: WebGLVertexArrayObject;
  private flameP: Program;
  private fires: { vao: WebGLVertexArrayObject; b: WebGLBuffer };
  constructor(
    private g: Gpu,
    private land: Land,
  ) {
    this.wallP = g.program("wall_v", "wall");
    this.flagP = g.program("flag_v", "flag");
    this.treeP = g.program("tree_v", "tree");
    const gl = g.gl,
      v: number[] = [],
      idx: number[] = [],
      [a, b] = [22, 8];
    for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) v.push(i / a, j / b);
    for (let j = 0; j < b; j++)
      for (let i = 0; i < a; i++) {
        const k = j * (a + 1) + i;
        idx.push(k, k + 1, k + a + 1, k + 1, k + a + 2, k + a + 1);
      }
    this.flag = this.build(new Float32Array(v), new Uint32Array(idx), [2]);
    this.empty = gl.createVertexArray();
    this.flameP = g.program("flame_v", "flame");
    const vao2 = gl.createVertexArray(),
      buffer = gl.createBuffer();
    gl.bindVertexArray(vao2);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, 16 * 16, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(0, 1);
    gl.bindVertexArray(null);
    this.fires = { vao: vao2, b: buffer };
  }

  /** Fires: x, y, z and how strong, four numbers each. */
  burn(fires: Float32Array, common: Record<string, number | ArrayLike<number> | Tex>) {
    const gl = this.g.gl,
      n = fires.length / 4;
    if (!n) return;
    this.flameP.set(common);
    gl.bindVertexArray(this.fires.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.fires.b);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, fires);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.enable(gl.CULL_FACE);
  }

  private build(v: Float32Array, idx: Uint32Array, sizes: number[]): Built {
    const gl = this.g.gl,
      vao = gl.createVertexArray(),
      stride = sizes.reduce((a, b) => a + b, 0) * 4;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    let at = 0;
    sizes.forEach((s, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, s, gl.FLOAT, false, stride, at);
      at += s * 4;
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: idx.length };
  }

  private of(f: Fort) {
    let b = this.built.get(f.id);
    if (b === undefined) {
      const line = rim(f, this.land);
      if (line.length) {
        const w = wall(line);
        b = this.build(w.v, w.idx, [3, 3, 3, 2]);
      } else b = null;
      this.built.set(f.id, b);
    }
    return b;
  }

  /** Draws them for the forts that have their fine land ready. */
  draw(forts: Fort[], common: Record<string, number | ArrayLike<number> | Tex>) {
    const gl = this.g.gl;
    for (const f of forts) {
      const b = this.of(f);
      if (b) {
        this.wallP.set({ ...common, uFort: [f.x, f.z] });
        gl.bindVertexArray(b.vao);
        gl.drawElements(gl.TRIANGLES, b.count, gl.UNSIGNED_INT, 0);
      }
      gl.disable(gl.CULL_FACE);
      this.treeP.set({ ...common, uFort: [f.x, f.z] });
      gl.bindVertexArray(this.empty);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, 150 * 150);
      gl.enable(gl.CULL_FACE);
    }
    gl.disable(gl.CULL_FACE);
    for (const f of forts) {
      this.flagP.set({ ...common, uFort: [f.x, f.z], uPole: 0 });
      gl.bindVertexArray(this.flag.vao);
      gl.drawElements(gl.TRIANGLES, this.flag.count, gl.UNSIGNED_INT, 0);
      this.flagP.set({ uPole: 1 });
      gl.drawElements(gl.TRIANGLES, this.flag.count, gl.UNSIGNED_INT, 0);
    }
    gl.enable(gl.CULL_FACE);
  }
}
