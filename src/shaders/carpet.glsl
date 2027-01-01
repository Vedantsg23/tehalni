// two pictures the land is covered with. 0: a wood from above. 1: fields
in vec2 uv;
layout(location = 0) out vec4 wood;
layout(location = 1) out vec4 field;
#include hash
vec4 crowns(vec2 p, int n, int seed, float big) {
  p *= float(n);
  ivec2 i = ivec2(floor(p));
  vec4 best = vec4(0, 0, -1, 0);
  for (int y = -2; y < 3; y++) for (int x = -2; x < 3; x++) {
    ivec2 c = i + ivec2(x, y), w = (c % n + n) % n;
    vec2 h = hash2(w + seed), g = hash2(w + seed + 333);
    vec2 q = p - vec2(c) - h;
    float a = atan(q.y, q.x), r = (.45 + .5 * g.x * g.x) * big;
    r *= 1. + .1 * sin(a * 5. + g.y * 30.) + .06 * sin(a * 11. + g.x * 50.);
    float d = length(q) / r;
    if (d < 1.) {
      float z = r * sqrt(1. - d * d) + g.y * .25;
      if (z > best.z) best = vec4(q / r, z, g.y);
    }
  }
  return best;
}
void main() {
  vec4 a = crowns(uv, 15, 5, 1.05), b = crowns(uv, 31, 71, 1.);
  b.z = b.z * .5 - .1;
  vec4 c = a.z > b.z ? a : b;
  wood = c.z < 0. ? vec4(.5, .5, 0., .3) : vec4(c.xy * .5 + .5, clamp(c.z * .85, 0., 1.), c.w);

  const int n = 26;
  vec2 p = uv * float(n) + .35 * sin(uv.yx * 6.2831853 * 3. + vec2(0, 2)) + .2 * sin(uv * 6.2831853 * 7.);
  ivec2 i = ivec2(floor(p));
  float d1 = 9., d2 = 9.;
  ivec2 id = ivec2(0);
  for (int y = -2; y < 3; y++) for (int x = -2; x < 3; x++) {
    ivec2 k = i + ivec2(x, y);
    vec2 q = abs(vec2(k) + .15 + .7 * hash2((k % n + n) % n + 901) - p);
    float d = max(q.x, q.y) * .75 + (q.x + q.y) * .3;
    if (d < d1) { d2 = d1; d1 = d; id = (k % n + n) % n; } else d2 = min(d2, d);
  }
  vec2 h = hash2(id + 4001), g = hash2(id + 5003);
  field = vec4(h, g.x, smoothstep(.02, .1, d2 - d1));
}
