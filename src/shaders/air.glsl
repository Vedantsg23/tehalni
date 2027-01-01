// how sunlight is scattered on its way through the air
const float RG = 6360e3, RT = 6460e3;
const vec3 RAY = vec3(5.802, 13.558, 33.1) * 1e-6;
uniform float uHaze;
void medium(float h, out vec3 ray, out float mie, out vec3 lost) {
  h = max(h, 0.);
  ray = RAY * exp(-h / 8000.);
  float m = exp(-h / 1200.) * uHaze;
  mie = 3.996e-6 * m;
  lost = ray + 8.396e-6 * m + vec3(.650, 1.881, .085) * 1e-6 * max(0., 1. - abs(h - 25000.) / 15000.);
}
float sphere(float r, float mu, float R) { // distance to a sphere round the middle of the earth, or -1
  float b = r * mu, d = b * b - r * r + R * R;
  if (d < 0.) return -1.;
  d = sqrt(d);
  return -b - d > 0. ? -b - d : -b + d;
}
float rayPhase(float c) { return .0596831 * (1. + c * c); }
float miePhase(float c) {
  const float g = .8;
  return .1193662 * (1. - g * g) * (1. + c * c) / ((2. + g * g) * pow(1. + g * g - 2. * g * c, 1.5));
}
