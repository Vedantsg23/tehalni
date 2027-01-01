/** Opens land.bin. tools/terrain.py closes it, and says how. */

export const NEAR = 2048,
  CELL = 40,
  FAR = 768,
  FAR_CELL = 320;

export type Packed = { near: Float32Array; far: Float32Array; water: Uint8Array };

export function unpack(file: ArrayBuffer): Packed {
  const sizes = new Uint32Array(file, 0, 3),
    part = (i: number) => {
      let at = 12;
      for (let k = 0; k < i; k++) at += sizes[k];
      return new Uint8Array(file, at, sizes[i]);
    };
  return { near: heights(part(0), NEAR), far: heights(part(1), FAR), water: picture(part(2), NEAR * NEAR) };
}

/** Every height was guessed from its neighbours to the left and above, and only the mistake was written down. */
function heights(b: Uint8Array, n: number) {
  const out = new Float32Array(n * n);
  let pos = 0,
    up = new Int32Array(n + 2),
    now = new Int32Array(n + 2);
  for (let y = 0, i = 0; y < n; y++) {
    for (let x = 0; x < n; x++, i++) {
      const a = x ? out[i - 1] : y ? out[i - n] : 0,
        t = y ? out[i - n] : a,
        c = x && y ? out[i - n - 1] : t,
        hi = a > t ? a : t,
        lo = a > t ? t : a,
        guess = c >= hi ? lo : c <= lo ? hi : a + t - c,
        near = y ? now[x] * 2 + up[x + 1] + up[x + 2] : now[x] * 4;
      let k = 0;
      while (4 << k <= near && k < 12) k++;
      let ones = 0;
      while (ones < 24 && b[pos >> 3] & (128 >> (pos & 7))) {
        ones++;
        pos++;
      }
      let u = 0,
        more = k;
      if (ones === 24) more = 16;
      else {
        pos++;
        u = ones;
      }
      for (; more; more--, pos++) u = (u << 1) | ((b[pos >> 3] >> (7 - (pos & 7))) & 1);
      const e = u & 1 ? -((u + 1) >> 1) : u >> 1;
      out[i] = guess + e;
      now[x + 1] = e < 0 ? -e : e;
    }
    now[0] = now[1];
    now[n + 1] = now[n];
    [up, now] = [now, up];
  }
  return out;
}

/** Black and white, as the lengths of its runs. */
function picture(b: Uint8Array, n: number) {
  const out = new Uint8Array(n);
  let at = 0;
  for (let i = 0, on = 0; i < b.length; i += 2, on ^= 1) {
    const run = b[i] | (b[i + 1] << 8);
    if (on) out.fill(255, at, at + run);
    at += run;
  }
  return out;
}
