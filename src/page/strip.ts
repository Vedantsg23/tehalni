import type { Fort, Land } from "../land/land";
import { bearing } from "../tour";
import type { Mark } from "./names";

const N = 1440; // four lines of sight for each degree
const BANDS = [4500, 13000, 30000, 118000];
type Colour = [number, number, number];
const wrap = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;

/** The whole horizon of a fort, unrolled: what you would draw if you turned round once on its highest tower. */
export class Strip {
  private g: CanvasRenderingContext2D;
  private now: Float32Array[] = [];
  private then: Float32Array[] | null = null;
  private tall = [1, 1];
  private w = 0;
  private h = 0;
  private d = 1;
  /** Pixels for one degree. */
  per = 4;
  constructor(
    private c: HTMLCanvasElement,
    private land: Land,
  ) {
    this.g = c.getContext("2d")!;
  }
  resize() {
    this.d = Math.min(2, devicePixelRatio || 1);
    this.w = this.c.clientWidth;
    this.h = this.c.clientHeight;
    this.c.width = Math.round(this.w * this.d);
    this.c.height = Math.round(this.h * this.d);
    this.per = this.w > 640 ? this.w / 360 : 3.3;
  }
  private see(f: Fort) {
    const l = this.land.skyline(f.x, f.y + 8, f.z, N, BANDS),
      top = Math.max(1.4, ...l.slice(1).map((b) => b.reduce((a, v) => Math.max(a, v), -9)));
    return [l, top] as const;
  }
  set(f: Fort) {
    const [l, top] = this.see(f);
    this.now = l;
    this.then = null;
    this.tall = [top, top];
  }
  /** Works out the horizon of the next fort. `draw` then goes over from one to the other. */
  next(f: Fort) {
    const [l, top] = this.see(f);
    this.then = l;
    this.tall[1] = top;
  }
  private angle(band: number, deg: number, mix: number) {
    const at = ((((deg / 360) * N) % N) + N) % N,
      i = Math.floor(at),
      f = at - i,
      j = (i + 1) % N,
      a = this.now[band],
      v = a[i] * (1 - f) + a[j] * f;
    if (!this.then) return v;
    const b = this.then[band];
    return v * (1 - mix) + (b[i] * (1 - f) + b[j] * f) * mix;
  }
  private y(a: number, mix: number) {
    const top = this.tall[0] * (1 - mix) + this.tall[1] * mix;
    return this.h - 21 - ((a + 1.35) / (top + 1.35)) * 50;
  }

  draw(heading: number, wide: number, mix: number, fog: Colour, ink: Colour, sun: { a: number; e: number } | null, accent: string) {
    const { g, w, h, d, per } = this;
    if (!w || !this.now.length) return;
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, w, h);
    const tone = (k: number) => `rgb(${fog.map((v, i) => Math.round(v + (ink[i] - v) * k)).join()})`;
    if (sun && sun.e > -4) {
      // the sun on its way over the hills. It climbs much higher than this picture is tall, so it slows down
      const x = w / 2 + wrap(sun.a - heading) * per,
        y = this.y(0, mix) - (1 - Math.exp(-Math.max(sun.e, -4) / 22)) * (h - 84);
      g.fillStyle = accent;
      g.beginPath();
      g.arc(x, y, 6.5, 0, 7);
      g.fill();
    }
    for (let b = BANDS.length - 1; b >= 0; b--) {
      g.beginPath();
      g.moveTo(-2, h);
      const pts: [number, number][] = [];
      for (let x = -2; x <= w + 2; x += 1.5) {
        const y = this.y(this.angle(b, heading + (x - w / 2) / per, mix), mix);
        pts.push([x, Math.min(y, h + 4)]);
      }
      for (const [x, y] of pts) g.lineTo(x, y);
      g.lineTo(w + 2, h);
      g.closePath();
      g.fillStyle = tone([0.42, 0.27, 0.16, 0.08][b]);
      g.fill();
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.lineWidth = [1.1, 1, 0.9, 0.8][b];
      g.strokeStyle = tone([0.95, 0.8, 0.62, 0.45][b]);
      g.stroke();
    }
    // the winds, and the part that you see above
    g.fillStyle = tone(1);
    g.font = "600 13px Eczar, serif";
    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    for (const [a, t] of [
      [0, "N"],
      [45, "NE"],
      [90, "E"],
      [135, "SE"],
      [180, "S"],
      [225, "SW"],
      [270, "W"],
      [315, "NW"],
    ] as const) {
      const x = w / 2 + wrap(a - heading) * per;
      g.globalAlpha = t.length > 1 ? 0.62 : 1;
      g.fillText(t, x, h - 4.5);
    }
    g.globalAlpha = 1;
    const half = (wide / 2) * per;
    g.strokeStyle = tone(1);
    g.lineWidth = 1.25;
    for (const s of [-1, 1]) {
      const x = w / 2 + s * half;
      g.beginPath();
      g.moveTo(x - s * 7, h - 82);
      g.lineTo(x, h - 82);
      g.lineTo(x, h - 18);
      g.lineTo(x - s * 7, h - 18);
      g.stroke();
    }
  }

  /** Where the names go. */
  marks(at: Fort, seen: Fort[], heading: number): Mark[] {
    const out: Mark[] = [];
    for (const f of seen) {
      const a = bearing(at, f),
        x = this.w / 2 + wrap(a - heading) * this.per;
      if (x < -30 || x > this.w + 10) continue;
      const top = Math.max(...BANDS.map((_, b) => this.angle(b, a, 0)));
      out.push({ fort: f, x, y: this.y(top, 0) - 1 });
    }
    return out;
  }
}
