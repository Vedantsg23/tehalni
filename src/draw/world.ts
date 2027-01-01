import { Gpu, type Program, type Target, type Tex } from "../gl";
import type { Fort, Land } from "../land/land";
import { place } from "../land/land";
import { CELL, FAR, NEAR } from "../land/unpack";
import { Camera, type V3 } from "./camera";
import { moonAt, sunAt, sunlight } from "./sun";
import { rim, Things } from "./fort";
import { TOWNS } from "./towns";

/** The weather, as numbers. The page moves from one to another. */
export type Weather = {
  /** Clouds in the valleys: height of their top in metres, how closed they are, how wild. */
  sea: number;
  closed: number;
  wild: number;
  /** Haze: how dense, how fast it thins with height, how patchy. */
  haze: number;
  thin: number;
  patchy: number;
  /** Clouds above: how much they cover, and the thin ones far up. */
  cover: number;
  high: number;
  grey: number;
  rain: number;
};

const FINE = 1024;
const HALF = [1900, 7400]; // half the side of the two boxes round a fort, in metres
const GRID = 32;
const WIDE = NEAR * CELL;

type Box = { x: number; z: number; half: number; on: boolean };

/** Everything that is drawn, and in which order. */
export class World {
  readonly gpu: Gpu;
  readonly cam = new Camera();
  hour = 6.9;
  weather: Weather;
  time = 0;
  exposure = 1;
  fire = 0;
  fireAt: V3 = [0, 0, 0];
  /** All the fires that burn: x, y, z, how strong. */
  fires = new Float32Array(0);
  samples = 2;

  private p: Record<string, Program> = {};
  private near: Tex;
  private farMap: Tex;
  private water: Tex;
  private noise: Tex;
  private wood: Tex;
  private field: Tex;
  private dressNear: Tex;
  private fine: Tex;
  private dress: Tex;
  private temp: Tex;
  private tempTarget: Target;
  private fineTargets: Target[] = [];
  private dressTargets: Target[] = [];
  private through: Tex;
  private bounce: Tex;
  private skyMap: Tex;
  private glow: Tex;
  private shade: Tex[] = [];
  private shadeTargets: Target[] = [];
  private local: Tex[] = [];
  private localTargets: Target[] = [];
  private boxes: Box[] = Array.from({ length: 4 }, () => ({ x: 0, z: 0, half: 1, on: false }));
  private boxs = new Float32Array(16);
  private localBox = [0, 0, 1, 0];
  private towns = new Float32Array(96);
  private grid!: { vao: WebGLVertexArrayObject; nodes: WebGLBuffer; count: number };
  private nodes = new Float32Array(4 * 4096);
  private lowHigh: { lo: Float32Array; hi: Float32Array }[] = [];
  private size = { w: 0, h: 0 };
  private made: (Tex | Target)[] = [];
  private scene!: Tex;
  private depth!: Tex;
  private sceneTarget!: Target;
  private smooth: Target | null = null;
  private mist!: Tex;
  private mistTarget!: Target;
  private soft!: Tex;
  private softTarget!: Target;
  private sea: Tex[] = [];
  private last!: Tex;
  private lastTarget!: Target;
  private bloom: { t: Tex; f: Target }[] = [];
  private lit = "";
  private things: Things;
  /** The forts whose fine land is ready, by slot. */
  private at: (Fort | null)[] = [null, null];
  /** The sun or the moon, whichever gives the light. */
  private sun: V3 = [0, 1, 0];
  private moon: V3 = [0, 1, 0];
  private light: V3 = [0, 1, 0];
  private power: V3 = [1, 1, 1];
  night = 0;

  constructor(
    canvas: HTMLCanvasElement,
    private land: Land,
    weather: Weather,
    soft: boolean,
  ) {
    this.weather = weather;
    const g = (this.gpu = new Gpu(canvas, soft)),
      m = land.map;
    this.near = g.texture(NEAR, NEAR, "r32f", { data: m.near });
    this.farMap = g.texture(FAR, FAR, "r32f", { data: m.far });
    this.water = g.texture(NEAR, NEAR, "r8", { data: m.water, mips: true });
    this.noise = g.texture(512, 512, "rgba8", { repeat: true, mips: true });
    this.wood = g.texture(512, 512, "rgba8", { repeat: true, mips: true });
    this.field = g.texture(1024, 1024, "rgba8", { repeat: true, mips: true });
    this.dressNear = g.texture(NEAR, NEAR, "rgba8", { mips: true });
    this.fine = g.texture(FINE, FINE, "r32f", { layers: 4 });
    this.dress = g.texture(FINE, FINE, "rgba8", { layers: 4, mips: true });
    this.temp = g.texture(FINE, FINE, "r32f");
    this.tempTarget = g.target([this.temp]);
    for (let i = 0; i < 4; i++) {
      this.fineTargets.push(g.target([this.fine], { layer: i }));
      this.dressTargets.push(g.target([this.dress], { layer: i }));
    }
    this.through = g.texture(256, 64, "rgba16f");
    this.bounce = g.texture(32, 32, "rgba16f");
    this.skyMap = g.texture(256, 128, "rgba16f", { repeat: true });
    for (let i = 0; i < 2; i++) this.sea.push(g.texture(1024, 1024, "r16f", { mips: true }));
    this.glow = g.texture(4, 1, "rgba16f", { nearest: true });
    for (let i = 0; i < 2; i++) {
      this.shade.push(g.texture(1024, 1024, "rg16f"));
      this.local.push(g.texture(512, 512, "rg16f"));
      this.shadeTargets.push(g.target([this.shade[i]]));
      this.localTargets.push(g.target([this.local[i]]));
    }
    TOWNS.forEach(([la, lo, r, s], i) => this.towns.set([...place(la, lo), r, s], i * 4));
    this.compile();
    this.things = new Things(g, land);
    this.squares();
  }

  private compile() {
    const g = this.gpu,
      add = (name: string, v: string, f: string, d = {}) => (this.p[name] = g.program(v, f, d));
    for (const n of [
      "noise",
      "ao",
      "shape",
      "through",
      "bounce",
      "skymap",
      "glow",
      "mist",
      "soften",
      "seamap",
      "heaven",
      "final",
      "smooth",
      "bright",
      "blur",
    ])
      add(n, "full", n);
    add("carpet", "full", "carpet");
    add("dress", "full", "dress");
    add("dressBox", "full", "dress", { BOX: 1 });
    add("shadeFirst", "full", "shade", { FIRST: 1 });
    add("shadeLocal", "full", "shade", { FIRST: 1, LOCAL: 1 });
    add("shade", "full", "shade");
    add("ground", "ground_v", "ground");
  }

  /** Waits for the graphics card, then draws what never changes. */
  async ready() {
    const g = this.gpu,
      gl = g.gl,
      p = this.p;
    await g.ready();
    const once = (t: Tex, name: string, v = {}) => {
      const f = g.target([t]);
      g.fill(p[name], f, v);
      if (t.levels > 1) g.mips(t);
      g.free(f);
    };
    once(this.noise, "noise");
    const both = g.texture(1024, 1024, "rgba8", { repeat: true, mips: true }),
      two = g.target([both, this.field]);
    g.fill(p.carpet, two);
    g.mips(both, this.field);
    g.free(two, this.wood);
    this.wood = both;
    const ao = g.texture(NEAR / 2, NEAR / 2, "rgba8");
    once(ao, "ao", { uNear: this.near });
    once(this.dressNear, "dress", { uNear: this.near, uAo: ao });
    g.free(ao);
    gl.flush();
  }

  /** The ground as squares of 32 by 32, all from one little grid. */
  private squares() {
    const gl = this.gpu.gl,
      n = GRID,
      pts = new Float32Array((n + 1) * (n + 1) * 2),
      idx = new Uint16Array(n * n * 6);
    for (let j = 0, k = 0; j <= n; j++) for (let i = 0; i <= n; i++) ((pts[k++] = i / n), (pts[k++] = j / n));
    for (let j = 0, k = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const a = j * (n + 1) + i,
          b = a + 1,
          c = a + n + 1,
          d = c + 1;
        // the diagonals turn, so that no direction is favoured
        idx.set((i + j) & 1 ? [a, c, b, b, c, d] : [a, c, d, a, d, b], k);
        k += 6;
      }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, pts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    const nodes = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, nodes);
    gl.bufferData(gl.ARRAY_BUFFER, this.nodes.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null);
    this.grid = { vao, nodes, count: idx.length };
    // the lowest and the highest point in squares of 640 m, 1280 m and so on, to know what can be seen
    const m = this.land.map.near;
    let w = NEAR / 16,
      lo = new Float32Array(w * w).fill(1e9),
      hi = new Float32Array(w * w).fill(-1e9);
    for (let j = 0; j < NEAR; j++)
      for (let i = 0; i < NEAR; i++) {
        const k = (j >> 4) * w + (i >> 4),
          h = m[j * NEAR + i];
        if (h < lo[k]) lo[k] = h;
        if (h > hi[k]) hi[k] = h;
      }
    this.lowHigh.push({ lo, hi });
    while (w > 1) {
      const v = w >> 1,
        l = new Float32Array(v * v),
        h = new Float32Array(v * v);
      for (let j = 0; j < v; j++)
        for (let i = 0; i < v; i++) {
          const a = 2 * j * w + 2 * i,
            b = a + w;
          l[j * v + i] = Math.min(lo[a], lo[a + 1], lo[b], lo[b + 1]);
          h[j * v + i] = Math.max(hi[a], hi[a + 1], hi[b], hi[b + 1]);
        }
      this.lowHigh.push({ lo: l, hi: h });
      [lo, hi, w] = [l, h, v];
    }
  }

  /** Works out the fine land round a fort, one step for each picture, so that nothing stutters.
   *  It goes into the slot that is not in use: while you fly, both forts have theirs. */
  prepare(f: Fort, now = false) {
    this.here = 1 - this.here;
    this.job = this.making(f, this.here);
    if (now) while (!this.job.next().done);
  }
  private here = 1;
  private job: Generator | null = null;
  private *making(f: Fort, slot: number) {
    const g = this.gpu,
      gl = g.gl,
      needle = this.land.forts.find((o) => o.id === "lingana")!,
      line = rim(f, this.land),
      rims = new Float32Array(96 * 4);
    line.forEach((p, i) => rims.set([f.x + p[0], f.z + p[1], p[2], 0], i * 4));
    this.at[slot] = null;
    this.boxes[slot].on = this.boxes[2 + slot].on = false;
    this.pack();
    for (const [k, wide] of [
      [2 + slot, 1],
      [slot, 0],
    ]) {
      // prettier-ignore
      const half = HALF[wide],
        box = [f.x, f.z, half, 0];
      g.fill(this.p.shape, this.tempTarget, {
        uNear: this.near, uFar: this.farMap, uFine: this.fine, uNoise: this.noise, "uBoxs[0]": this.onlyWide(slot), uBox: box, uFineness: (2 * half) / FINE,
        uNeedle: [needle.x, needle.z, needle.height, 0], "uRims[0]": rims, uCorners: line.length,
      }); // prettier-ignore
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.tempTarget.f);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fineTargets[k].f);
      gl.blitFramebuffer(0, 0, FINE, FINE, 0, 0, FINE, FINE, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      yield;
      const boxs = new Float32Array(this.boxs);
      boxs.set([f.x, f.z, half, 1], k * 4);
      g.fill(this.p.dressBox, this.dressTargets[k], {
        uNear: this.near,
        uFar: this.farMap,
        uFine: this.fine,
        "uBoxs[0]": boxs,
        uBox: box,
        uLayer: k,
      });
      Object.assign(this.boxes[k], { x: f.x, z: f.z, half, on: true });
      if (wide) this.pack();
      yield;
    }
    g.mips(this.dress);
    this.pack();
    this.at[slot] = f;
    this.lit = "";
  }
  /** Only the wide box of a slot: what the small one inside it melts into. */
  private onlyWide(slot: number) {
    const out = new Float32Array(this.boxs);
    out[3] = out[7] = 0;
    out[(2 + (1 - slot)) * 4 + 3] = 0;
    return out;
  }
  private pack() {
    this.boxes.forEach((b, i) => this.boxs.set([b.x, b.z, b.half, b.on ? 1 : 0], i * 4));
  }
  /** Which fort has the sharper shadows. */
  shadeAround(f: Fort) {
    this.localBox = [f.x, f.z, 3000, 0];
    this.lit = "";
  }

  resize(w: number, h: number) {
    w = Math.max(16, Math.round(w));
    h = Math.max(16, Math.round(h));
    if (this.size.w === w && this.size.h === h) return;
    this.size = { w, h };
    const g = this.gpu,
      keep = <T extends Tex | Target>(t: T) => (this.made.push(t), t);
    g.free(...this.made.splice(0));
    this.scene = keep(g.texture(w, h, "rgba16f"));
    this.depth = keep(g.texture(w, h, "depth"));
    this.sceneTarget = keep(g.target([this.scene], { depth: this.depth }));
    this.last = keep(g.texture(w, h, "rgba8"));
    this.lastTarget = keep(g.target([this.last]));
    this.smooth = null;
    if (this.samples > 1)
      try {
        this.smooth = keep(g.smooth(w, h, this.samples));
      } catch {
        this.samples = 1;
      }
    this.mist = keep(g.texture(Math.ceil(w / 2), Math.ceil(h / 2), "rgba16f"));
    this.mistTarget = keep(g.target([this.mist]));
    this.soft = keep(g.texture(this.mist.w, this.mist.h, "rgba16f"));
    this.softTarget = keep(g.target([this.soft]));
    this.bloom = [];
    for (let i = 0, a = w >> 1, b = h >> 1; i < 5 && a > 8 && b > 8; i++, a >>= 1, b >>= 1) {
      const t = keep(g.texture(a, b, "rgba16f"));
      this.bloom.push({ t, f: keep(g.target([t])) });
    }
  }

  /** The sky, the sunlight and the shadows, whenever the hour or the weather changed. */
  private relight() {
    const w = this.weather,
      key = [this.hour.toFixed(4), w.haze.toFixed(2), w.grey.toFixed(3), this.localBox[0]].join();
    if (key === this.lit) return;
    this.lit = key;
    const g = this.gpu,
      p = this.p;
    this.sun = sunAt(this.hour);
    this.moon = moonAt(this.hour);
    const high = this.sun[1],
      turbid = 0.8 + w.haze * 0.9 + w.grey * 2,
      day = high > -0.035;
    this.night = Math.min(1, Math.max(0, (-0.03 - high) / 0.16));
    const moonPower = 0.0025 * Math.min(1, this.night * 2.2) * Math.max(0, Math.min(1, this.moon[1] * 6));
    this.light = day ? this.sun : this.moon;
    const c = sunlight(this.light[1], turbid),
      strong = day ? 20 * Math.max(0, Math.min(1, (high + 0.035) / 0.05)) : 20 * moonPower;
    const grey = 1 - 0.97 * w.grey,
      over = 1.35 * Math.max(0, high + 0.05) ** 0.8 + 0.004 * this.night;
    this.power = c.map((v) => (v * strong * grey) / Math.PI) as V3;
    if (!day) this.power = [this.power[0] * 0.75, this.power[1] * 0.9, this.power[2] * 1.25];
    g.fill(p.through, this.tex(this.through), { uHaze: turbid });
    g.fill(p.bounce, this.tex(this.bounce), { uHaze: turbid, uThrough: this.through });
    g.fill(p.skymap, this.tex(this.skyMap), { uHaze: turbid, uThrough: this.through, uBounce: this.bounce, uSunAt: this.sun, uMoonAt: this.moon, uPower: [20, 20 * moonPower],
      uOver: [0.92 * over, over, 1.07 * over, w.grey] }); // prettier-ignore
    g.fill(p.glow, this.tex(this.glow), { uSky: this.skyMap, uSunAt: this.light });
    this.shadows();
    // an eye that gets used to the light
    const ev = high > 0.25 ? 0.6 : high > 0 ? 0.6 + (0.25 - high) * 1.5 : 0.975 + Math.min(1, -high / 0.12) * 5.5;
    this.exposure = ev * (1 + Math.min(1, this.night * 1.7) * 4) * (1 - w.grey * 0.12);
  }
  private targets = new Map<WebGLTexture, Target>();
  private tex(t: Tex) {
    let f = this.targets.get(t.t);
    if (!f) this.targets.set(t.t, (f = this.gpu.target([t])));
    return f;
  }

  /** Long shadows for the whole map, and sharper ones round the fort. */
  private shadows() {
    const g = this.gpu,
      L = this.light,
      flat = Math.hypot(L[0], L[2]) || 1e-3,
      tan = Math.max(L[1], 0.004) / flat;
    const sweep = (texs: Tex[], fs: Target[], first: Program, wide: number, extra: Record<string, never> | object) => {
      g.fill(first, fs[0], {
        uNear: this.near,
        uFar: this.farMap,
        uFine: this.fine,
        "uBoxs[0]": this.boxs,
        uShadeFar: this.shade[0],
        ...extra,
      });
      let k = 0;
      const cell = wide / texs[0].w;
      for (let d = 1; d < texs[0].w * 0.8; d *= 2) {
        const m = cell * d * 1.02;
        g.fill(this.p.shade, fs[1 - k], { uFrom: texs[k], uStep: [((L[0] / flat) * m) / wide, ((L[2] / flat) * m) / wide, m * tan, m] });
        k = 1 - k;
      }
      if (k) {
        texs.reverse();
        fs.reverse();
      }
    };
    sweep(this.shade, this.shadeTargets, this.p.shadeFirst, WIDE, { uBox: [0, 0, WIDE / 2, 0] });
    sweep(this.local, this.localTargets, this.p.shadeLocal, this.localBox[2] * 2, { uBox: this.localBox });
  }

  /** Picks the squares: small ones near you, large ones far away, none that you can't see. */
  private choose() {
    const { eye } = this.cam,
      sides = this.cam.sides(),
      out = this.nodes;
    let n = 0;
    const sharp = 3.4;
    const visit = (x: number, z: number, s: number, level: number) => {
      // how high and low the ground goes in here
      let lo = -40,
        hi = 1500;
      if (level >= 0 && Math.abs(x + s / 2) < WIDE / 2 && Math.abs(z + s / 2) < WIDE / 2) {
        const l = Math.min(level, this.lowHigh.length - 1),
          w = (NEAR / 16) >> l,
          c = WIDE / w,
          k =
            Math.min(w - 1, Math.max(0, Math.floor((z + s / 2 + WIDE / 2) / c))) * w +
            Math.min(w - 1, Math.max(0, Math.floor((x + s / 2 + WIDE / 2) / c)));
        lo = this.lowHigh[l].lo[k] - 40;
        hi = this.lowHigh[l].hi[k] + 60;
      }
      const dx = Math.max(x - eye[0], 0, eye[0] - x - s),
        dz = Math.max(z - eye[2], 0, eye[2] - z - s),
        flat = dx * dx + dz * dz,
        sink = flat * 6.83e-8;
      for (const p of sides) {
        const a = (p[0] > 0 ? x + s : x) - eye[0],
          b = (p[1] > 0 ? hi : lo - sink * 1.6 - s * 0.02) - eye[1],
          c = (p[2] > 0 ? z + s : z) - eye[2];
        if (p[0] * a + p[1] * b + p[2] * c + p[3] < 0) return;
      }
      const dy = Math.max(lo - eye[1], 0, eye[1] - hi),
        d = Math.sqrt(flat + dy * dy);
      if (s > 160 && d < s * sharp) {
        const h = s / 2;
        visit(x, z, h, level - 1);
        visit(x + h, z, h, level - 1);
        visit(x, z + h, h, level - 1);
        visit(x + h, z + h, h, level - 1);
        return;
      }
      if (n >= 4096) return;
      out[n * 4] = x;
      out[n * 4 + 1] = z;
      out[n * 4 + 2] = s;
      out[n * 4 + 3] = s * 2 * sharp;
      n++;
    };
    // squares of 40.96 km, six by six; the middle four are the map of the region
    const S = WIDE / 2;
    for (let j = -3; j < 3; j++) for (let i = -3; i < 3; i++) visit(i * S, j * S, S, 6);
    return n;
  }

  draw() {
    const g = this.gpu,
      gl = g.gl,
      p = this.p,
      w = this.weather,
      cam = this.cam;
    if (this.job?.next().done) this.job = null;
    this.relight();
    cam.aspect = this.size.w / this.size.h;
    cam.update();
    const n = this.choose(),
      planes = [cam.near, cam.far],
      t = this.time,
      clouds = [w.cover, 2900, t * 9, t * 3.5],
      light = {
        uShade: this.shade[0],
        uShadeLocal: this.local[0],
        uLocal: this.localBox,
        uSunDir: this.light,
        uSun: this.power,
        uClouds: clouds,
        uNoise: this.noise,
      },
      where = { uNear: this.near, uFar: this.farMap, uFine: this.fine, "uBoxs[0]": this.boxs, uEye: cam.eye },
      fire = [...this.fireAt, this.fire * (0.88 + 0.12 * Math.sin(t * 13) * Math.sin(t * 7.3 + 1))];

    // the land
    g.into(this.smooth ?? this.sceneTarget);
    gl.depthMask(true);
    gl.clearDepth(1);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    g.fill(p.heaven, this.smooth ?? this.sceneTarget, {
      uNoise: this.noise, uThrough: this.through, uSky: this.skyMap, uGlow: this.glow, uEye: cam.eye, uSunAt: this.sun, uMoonAt: this.moon, uSun: this.power, uRays: cam.rays,
      uPower: [20, 0], uHaze: 0.8 + w.haze * 0.9 + w.grey * 2, uHigh: [w.high, t * 22, t * 9, w.grey], uNight: this.night,
    }); // prettier-ignore
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    p.ground.set({
      ...light, ...where, uView: cam.view, uGlow: this.glow, uSky: this.skyMap, uDress: this.dress, uDressNear: this.dressNear, uWater: this.water,
      uWood: this.wood, uField: this.field, uFire: fire, uNight: this.night, uWet: w.rain, uTime: t, "uTowns[0]": this.towns,
    }); // prettier-ignore
    gl.bindVertexArray(this.grid.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.grid.nodes);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.nodes, 0, n * 4);
    gl.drawElementsInstanced(gl.TRIANGLES, this.grid.count, gl.UNSIGNED_SHORT, 0, n);
    const there = this.at.filter((f) => f !== null);
    this.things.draw(there, { ...light, ...where, uView: cam.view, uGlow: this.glow, uDress: this.dress, uFire: fire, uTime: t });
    this.things.burn(this.fires, {
      uView: cam.view,
      uEye: cam.eye,
      uNoise: this.noise,
      uTime: t,
      uExposure: this.exposure,
      uDot: (2 * Math.tan((cam.fov * Math.PI) / 360)) / this.size.h,
    });
    if (this.smooth) {
      const { w: W, h: H } = this.size;
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.smooth.f);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.sceneTarget.f);
      gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    }

    // the air
    const sea = [w.sea, 420, w.sea < 260 ? 0 : w.closed, w.wild],
      drift = [t * 5, -t * 2.4, t * 0.00035, 0],
      [narrow, broad] = [10000, 170000],
      snap = (v: number) => Math.round(v / 1328) * 1328,
      mid = [snap(cam.eye[0]), snap(cam.eye[2])];
    if (sea[2] > 0) {
      this.sea.forEach((s, i) =>
        g.fill(p.seamap, this.tex(s), { uNoise: this.noise, uSea: sea, uSeaAt: drift, uMap: [mid[0], mid[1], i ? broad : narrow] }),
      );
      g.mips(...this.sea);
    }
    g.fill(p.mist, this.mistTarget, {
      ...light, ...where, uDepth: this.depth, uGlow: this.glow, uSky: this.skyMap, uRays: cam.rays, uPlanes: planes, uFire: fire,
      uSea: sea, uSeaAt: drift, uSeaNear: this.sea[0], uSeaFar: this.sea[1], uSeaBox: [mid[0], mid[1], narrow, broad],
      uVeil: [w.haze * 3.2e-5, w.thin, w.patchy, w.rain],
    }); // prettier-ignore

    g.fill(p.soften, this.softTarget, { uFrom: this.mist, uDepth: this.depth, uPlanes: planes });

    // the glow round bright things
    let from = this.scene;
    this.bloom.forEach((b, i) => {
      g.fill(i ? p.blur : p.bright, b.f, { uFrom: from, uExposure: this.exposure, uUp: 0 });
      from = b.t;
    });
    gl.enable(gl.BLEND);
    for (let i = this.bloom.length - 1; i > 0; i--) {
      const f = this.bloom[i - 1].f;
      g.into(f);
      p.blur.set({ uFrom: this.bloom[i].t, uUp: 1 });
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.BLEND);

    g.fill(p.final, this.lastTarget, {
      uScene: this.scene, uDepth: this.depth, uMist: this.soft, uBloom: this.bloom[0].t, uSky: this.skyMap, uGlow: this.glow, uEye: cam.eye, uRays: cam.rays, uPlanes: planes,
      uHaze: 0.8 + w.haze * 0.9 + w.grey * 2, uExposure: this.exposure, uNight: this.night, uRain: w.rain, uTime: t,
    }); // prettier-ignore
    g.fill(p.smooth, null, { uFrom: this.last });
  }
}
