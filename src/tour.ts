import { type Fort, Land } from "./land/land";
import { PLACES } from "./places";
import type { Camera } from "./draw/camera";

const wrap = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;
const ease = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);
export const bearing = (a: Fort, b: Fort) => (Math.atan2(b.x - a.x, -(b.z - a.z)) * 180) / Math.PI;
export const apart = (a: Fort, b: Fort) => Math.hypot(a.x - b.x, a.z - b.z);

/** Where you are and which way you look. You always stand a little behind and above a fort, and fly from one to the next. */
export class Tour {
  heading: number;
  tilt = -7;
  /** The tilt you start and land with. A low window looks further up, so that the names fit over the horizon. */
  level = -7;
  fov = 38;
  /** Speeds left over from a drag, in degrees a second. */
  spin = 0;
  private want: { heading?: number; fov: number };
  flight: { from: Fort; to: Fort; t: number; long: number; h0: number; turn: number; tilt0: number; high: number } | null = null;
  /** Called half way through a flight, and at its end. */
  onHalf?: (to: Fort) => void;
  onLand?: (at: Fort) => void;
  /** Narrow screens stand further back. */
  back = 1;

  constructor(
    public at: Fort,
    private land: Land,
  ) {
    this.heading = PLACES[at.id].heading;
    this.want = { fov: this.fov };
  }

  look(dx: number, dy: number) {
    this.want.heading = undefined;
    this.heading += dx;
    this.tilt = Math.max(-26, Math.min(9, this.tilt + dy));
  }
  /** Turns by itself towards a heading. */
  turnTo(heading: number) {
    this.spin = 0;
    this.want.heading = heading;
  }
  zoom(k: number) {
    this.want.fov = Math.max(11, Math.min(46, this.want.fov * k));
  }

  fly(to: Fort) {
    if (this.flight || to === this.at) return false;
    const d = apart(this.at, to),
      way = bearing(this.at, to);
    // look at the ground on the way: the path has to clear every ridge
    let high = 380 + d * 0.03;
    const a = this.stand(this.at),
      b = this.stand(to);
    for (let k = 1; k < 40; k++) {
      const t = k / 40,
        g = this.land.at(this.at.x + (to.x - this.at.x) * t, this.at.z + (to.z - this.at.z) * t) + 260,
        y = a.y + (b.y - a.y) * t;
      high = Math.max(high, (g - y) / (4 * t * (1 - t)));
    }
    this.flight = {
      from: this.at,
      to,
      t: 0,
      long: Math.min(9.5, 4.2 + d / 9000),
      h0: this.heading,
      turn: wrap(way - this.heading),
      tilt0: this.tilt,
      high: Math.min(high, 1500),
    };
    this.want = { fov: 38 };
    this.spin = 0;
    return true;
  }

  /** At once, for people who don't want things to move. */
  jump(to: Fort) {
    const way = bearing(this.at, to);
    this.at = to;
    this.heading = way;
    this.tilt = this.level;
    this.onHalf?.(to);
    this.onLand?.(to);
  }

  private stand(f: Fort) {
    const p = PLACES[f.id];
    return { back: p.back * this.back, y: f.y + p.above * (0.55 + 0.45 * this.back) };
  }

  step(dt: number) {
    this.fov += (this.want.fov - this.fov) * (1 - Math.exp(-dt * 6));
    const f = this.flight;
    if (f) {
      const was = f.t;
      f.t = Math.min(1, f.t + dt / f.long);
      this.heading = f.h0 + f.turn * ease(Math.min(1, f.t / 0.55));
      this.tilt = f.tilt0 + (this.level - f.tilt0) * ease(Math.min(1, f.t * 1.6)) - 9 * Math.sin(Math.PI * f.t) ** 2;
      if (was < 0.5 && f.t >= 0.5) this.onHalf?.(f.to);
      if (f.t >= 1) {
        this.at = f.to;
        this.flight = null;
        this.onLand?.(this.at);
      }
      return;
    }
    if (this.want.heading !== undefined) {
      const d = wrap(this.want.heading - this.heading);
      this.heading += d * (1 - Math.exp(-dt * 4.5));
      if (Math.abs(d) < 0.05) this.want.heading = undefined;
    } else if (Math.abs(this.spin) > 0.05) {
      this.heading += this.spin * dt;
      this.spin *= Math.exp(-dt * 3.2);
    }
  }
  /** Is anything about the view still changing? */
  get moving() {
    return !!this.flight || this.want.heading !== undefined || Math.abs(this.spin) > 0.05 || Math.abs(this.want.fov - this.fov) > 0.02;
  }

  place(cam: Camera) {
    const f = this.flight,
      a = this.stand(f ? f.from : this.at);
    let { back, y } = a,
      x = (f ? f.from : this.at).x,
      z = (f ? f.from : this.at).z;
    if (f) {
      const b = this.stand(f.to),
        e = ease(f.t);
      back += (b.back - back) * e;
      y += (b.y - y) * e + 4 * e * (1 - e) * f.high;
      x += (f.to.x - x) * e;
      z += (f.to.z - z) * e;
    }
    const h = (this.heading * Math.PI) / 180;
    // looking up or down also moves you down or up a little, so that the fort stays in the picture
    y -= Math.max(-90, Math.min(60, (this.tilt - this.level) * 9));
    const ex = x - Math.sin(h) * back,
      ez = z + Math.cos(h) * back;
    cam.eye = [ex, Math.max(y, this.land.at(ex, ez) + 55), ez];
    cam.heading = this.heading;
    // closer up, the horizon stays where it was
    cam.tilt = this.tilt * Math.min(1, this.fov / 38);
    cam.fov = this.fov;
  }
}
