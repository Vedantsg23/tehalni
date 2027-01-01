import type { V3 } from "./camera";

/** Where the sun stands over Pune on 20 September, by the clock there. The moon is nine hours behind it, so the evenings are bright. */
const LAT = (18.41 * Math.PI) / 180,
  DECLINATION = (1.0 * Math.PI) / 180,
  NOON = 12.47; // India's clock runs on 82.5 degrees east, and Pune is further west

function at(hour: number, declination: number): V3 {
  const h = ((hour - NOON) / 12) * Math.PI,
    y = Math.sin(LAT) * Math.sin(declination) + Math.cos(LAT) * Math.cos(declination) * Math.cos(h),
    x = -Math.cos(declination) * Math.sin(h),
    n = Math.cos(LAT) * Math.sin(declination) - Math.sin(LAT) * Math.cos(declination) * Math.cos(h);
  return [x, y, -n];
}
export const sunAt = (hour: number) => at(hour, DECLINATION);
export const moonAt = (hour: number) => at(hour - 9, (-12 * Math.PI) / 180);

/** What the air leaves of the light of the sun, 1.3 km up, in red, green and blue. */
export function sunlight(y: number, haze: number): V3 {
  const RG = 6360e3,
    RT = 6460e3,
    r = RG + 1300,
    mu = y;
  if (mu < 0 && r * r * (1 - mu * mu) < RG * RG) return [0, 0, 0];
  const b = r * mu,
    t = -b + Math.sqrt(b * b - r * r + RT * RT),
    n = 60,
    sum = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const s = ((i + 0.5) / n) ** 2 * t,
      ds = (((i + 1) / n) ** 2 - (i / n) ** 2) * t,
      h = Math.max(0, Math.sqrt(r * r + s * s + 2 * r * s * mu) - RG),
      ray = Math.exp(-h / 8000),
      mie = Math.exp(-h / 1200) * haze * 8.396e-6,
      ozone = Math.max(0, 1 - Math.abs(h - 25000) / 15000) * 1e-6;
    sum[0] += (5.802e-6 * ray + mie + 0.65 * ozone) * ds;
    sum[1] += (13.558e-6 * ray + mie + 1.881 * ozone) * ds;
    sum[2] += (33.1e-6 * ray + mie + 0.085 * ozone) * ds;
  }
  return sum.map((v) => Math.exp(-v)) as V3;
}
