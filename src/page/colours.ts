import type { V3 } from "../draw/camera";

/** The page takes the colour of the fog in the valley, by the height of the sun in degrees. */
const FOG: [number, V3][] = [
  [-14, [14, 21, 33]],
  [-7, [26, 32, 52]],
  [-3, [74, 60, 84]],
  [0, [201, 158, 146]],
  [3.5, [240, 212, 188]],
  [11, [230, 226, 212]],
  [24, [221, 231, 227]],
];
const mix = (a: V3, b: V3, t: number) => a.map((v, i) => v + (b[i] - v) * t) as V3;
export function fogAt(high: number, grey: number): V3 {
  let c = FOG[FOG.length - 1][1];
  for (let i = 0; i < FOG.length - 1; i++)
    if (high < FOG[i + 1][0]) {
      c = mix(FOG[i][1], FOG[i + 1][1], Math.max(0, (high - FOG[i][0]) / (FOG[i + 1][0] - FOG[i][0])));
      break;
    }
  const l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
  return mix(c, [l * 0.93, l * 0.96, l * 0.98], grey * 0.85);
}
/** How bright a colour looks, 0 to 1. */
export const light = (c: V3) => {
  const [r, g, b] = c.map((v) => (v /= 255) && (v <= 0.04 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const DARK: V3 = [19, 32, 29],
  PALE: V3 = [233, 238, 243];
export const css = (c: V3) => `rgb(${c.map((v) => Math.round(v)).join(" ")})`;
