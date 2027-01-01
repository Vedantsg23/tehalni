// four kinds of noise that repeat without a seam: soft, soft again, billows, and fine grain
in vec2 uv;
out vec4 o;
#include hash
vec2 dir(ivec2 i, int n, int seed) {
  float a = 6.2831853 * hash2((i % n + n) % n + seed * 977).x;
  return vec2(cos(a), sin(a));
}
float soft(vec2 p, int n, int seed) {
  p *= float(n);
  ivec2 i = ivec2(floor(p));
  vec2 f = p - vec2(i), u = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(dot(dir(i, n, seed), f), dot(dir(i + ivec2(1, 0), n, seed), f - vec2(1, 0)), u.x),
             mix(dot(dir(i + ivec2(0, 1), n, seed), f - vec2(0, 1)), dot(dir(i + 1, n, seed), f - 1.), u.x), u.y);
}
float cells(vec2 p, int n, int seed) {
  p *= float(n);
  ivec2 i = ivec2(floor(p));
  float d = 9.;
  for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) {
    ivec2 c = i + ivec2(x, y);
    vec2 q = vec2(c) + hash2((c % n + n) % n + seed * 577) - p;
    d = min(d, dot(q, q));
  }
  return sqrt(d);
}
void main() {
  vec4 s = vec4(0);
  float a = .5;
  for (int k = 0; k < 6; k++) {
    int n = 4 << k;
    s.x += soft(uv, n, 1 + k) * a;
    s.y += soft(uv, n, 11 + k) * a;
    if (k < 4) s.z += (1. - cells(uv, 5 << k, 21 + k)) * a;
    if (k > 1) s.w += soft(uv, 8 << k, 31 + k) * a * 3.;
    a *= .5;
  }
  o = vec4(s.xy * .85 + .5, s.z / .93, s.w * .85 + .5);
}
