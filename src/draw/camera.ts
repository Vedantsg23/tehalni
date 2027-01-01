/** Four by four matrices, column by column, as WebGL wants them. The camera always sits at the origin. */
export type V3 = [number, number, number];

export class Camera {
  eye: V3 = [0, 1000, 0];
  /** Where it looks: degrees from north, clockwise, and degrees up. */
  heading = 0;
  tilt = 0;
  fov = 38;
  near = 14;
  far = 260000;
  aspect = 1.6;
  /** Moves the middle of the picture up or down, as a part of its height. */
  shift = 0;
  readonly view = new Float32Array(16);
  readonly rays = new Float32Array(16);
  readonly right: V3 = [1, 0, 0];
  readonly up: V3 = [0, 1, 0];
  readonly ahead: V3 = [0, 0, -1];

  update() {
    const h = (this.heading * Math.PI) / 180,
      t = (this.tilt * Math.PI) / 180,
      { right: r, up: u, ahead: f } = this;
    f[0] = Math.sin(h) * Math.cos(t);
    f[1] = Math.sin(t);
    f[2] = -Math.cos(h) * Math.cos(t);
    r[0] = Math.cos(h);
    r[1] = 0;
    r[2] = Math.sin(h);
    u[0] = -Math.sin(h) * Math.sin(t);
    u[1] = Math.cos(t);
    u[2] = Math.cos(h) * Math.sin(t);
    const ty = Math.tan((this.fov * Math.PI) / 360),
      tx = ty * this.aspect,
      a = -(this.far + this.near) / (this.far - this.near),
      b = (-2 * this.far * this.near) / (this.far - this.near),
      s = this.shift * 2,
      v = this.view,
      q = this.rays;
    for (let i = 0; i < 3; i++) {
      v[i * 4] = r[i] / tx;
      v[i * 4 + 1] = u[i] / ty + s * f[i];
      v[i * 4 + 2] = -a * f[i];
      v[i * 4 + 3] = f[i];
    }
    v[12] = v[13] = v[15] = 0;
    v[14] = b;
    // a point (x, y) of the screen looks along  ahead + right * x * tx + up * (y - shift) * ty
    for (let i = 0; i < 3; i++) {
      q[i] = r[i] * tx;
      q[4 + i] = u[i] * ty;
      q[8 + i] = 0;
      q[12 + i] = f[i] - u[i] * ty * s;
    }
    q[3] = q[7] = q[11] = 0;
    q[15] = 1;
  }

  /** Where a point of the world lands on the screen, 0 to 1 from the top left, and how far away it is. Behind you: null. */
  spot(x: number, y: number, z: number): { x: number; y: number; d: number } | null {
    const dx = x - this.eye[0],
      dz = z - this.eye[2],
      dy = y - this.eye[1] - 6.83e-8 * (dx * dx + dz * dz),
      v = this.view,
      w = v[3] * dx + v[7] * dy + v[11] * dz;
    if (w < 1) return null;
    return {
      x: 0.5 + (0.5 * (v[0] * dx + v[4] * dy + v[8] * dz)) / w,
      y: 0.5 - (0.5 * (v[1] * dx + v[5] * dy + v[9] * dz)) / w,
      d: Math.hypot(dx, dy, dz),
    };
  }

  /** The five sides of what it sees, for leaving out what it doesn't. */
  sides() {
    const v = this.view,
      row = (i: number) => [v[i], v[i + 4], v[i + 8], v[i + 12]],
      w = row(3),
      out: number[][] = [];
    for (const [i, s] of [
      [0, 1],
      [0, -1],
      [1, 1],
      [1, -1],
    ]) {
      // prettier-ignore
      const r = row(i);
      out.push(w.map((a, k) => a + s * r[k]));
    }
    return out;
  }
}
