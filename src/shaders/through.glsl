// what is left of the light of the sun, by its height in the sky and yours above the ground
in vec2 uv;
out vec4 o;
#include air
void main() {
  float mu = uv.x * 2. - 1., r = RG + uv.y * uv.y * (RT - RG), t = sphere(r, mu, RT);
  if (mu < 0. && sphere(r, mu, RG) > 0. && r * r * (1. - mu * mu) < RG * RG) { o = vec4(0, 0, 0, 1); return; }
  vec3 sum = vec3(0), ray, lost;
  float mie;
  const int n = 40;
  for (int i = 0; i < n; i++) {
    float s = t * (float(i) + .5) / float(n);
    medium(sqrt(r * r + s * s + 2. * r * s * mu) - RG, ray, mie, lost);
    sum += lost;
  }
  o = vec4(exp(-sum * t / float(n)), 1);
}
