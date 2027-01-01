// The heights are 40 m apart. This fills in what lies between them, once for each box:
// gullies that run down the slope, and the steps the old lava flows left in the hillsides.
in vec2 uv;
out vec4 o;
#include land
#include hash
uniform sampler2D uNoise;
uniform vec4 uBox;    // the box to fill
uniform float uFineness; // metres between its samples
uniform vec4 uNeedle; // Lingana: where, how high
uniform vec4 uRims[96]; // where the walls stand: x, z, height
uniform float uCorners;

vec4 w(float t) { return .5 * vec4(((2. - t) * t - 1.) * t, (3. * t - 5.) * t * t + 2., ((4. - 3. * t) * t + 1.) * t, (t - 1.) * t * t); }
vec4 dw(float t) { return .5 * vec4((4. - 3. * t) * t - 1., (9. * t - 10.) * t, (8. - 9. * t) * t + 1., (3. * t - 2.) * t); }
float tap(ivec2 i) { return texelFetch(uNear, clamp(i, 0, 2047), 0).r; }
vec3 cubic(vec2 p) {
  vec2 q = p / CELL + NEAR * .5 - .5, i = floor(q), f = q - i;
  vec4 wx = w(f.x), dx = dw(f.x), wz = w(f.y), dz = dw(f.y);
  vec3 s = vec3(0);
  ivec2 b = ivec2(i);
  for (int j = 0; j < 4; j++) {
    vec4 r = vec4(tap(b + ivec2(-1, j - 1)), tap(b + ivec2(0, j - 1)), tap(b + ivec2(1, j - 1)), tap(b + ivec2(2, j - 1)));
    float a = dot(r, wx);
    s += vec3(a * wz[j], dot(r, dx) * wz[j], a * dz[j]);
  }
  return vec3(s.x, s.yz / CELL);
}

// Waves that run across a slope, so that their troughs run down it. Each cell of a grid has a small patch of its own.
// Where patches overlap, every one points with an arrow at where it is in its wave, and the sum of the arrows decides.
vec3 gullies(vec2 p, vec2 across) {
  vec2 corner = floor(p) - 1., arrow = vec2(0);
  float all = 0.;
  for (int k = 0; k < 9; k++) {
    vec2 cell = corner + vec2(k % 3, k / 3), off = p - cell - .15 - .7 * hash2(ivec2(cell));
    float w = max(0., 1. - dot(off, off) / 1.32);
    w *= w * w;
    float turn = 6.2831853 * dot(off, across);
    arrow += w * vec2(cos(turn), sin(turn));
    all += w;
  }
  arrow /= sqrt(length(arrow) * all) + 1e-4;
  return vec3(arrow.x, -arrow.y * across); // how high, and how steep (for 2 pi)
}
float n01(vec2 p, float size, int c) { return textureLod(uNoise, p / size, 0.)[c]; }

void main() {
  vec2 p = uBox.xy + (uv * 2. - 1.) * uBox.z;
  vec3 h = cubic(p);
  float slope = length(h.yz);
  float steep = smoothstep(.12, .5, slope);

  // gullies, each finer one following the slope the coarser ones left
  float size = 250., deep = 12.;
  for (int k = 0; k < 6; k++) {
    if (size < uFineness * 5.) break;
    float s = length(h.yz);
    vec3 g = gullies(p / size, vec2(-h.z, h.y) / max(s, 1e-3));
    float a = deep * smoothstep(.1, .75, s) * (.35 + .9 * n01(p, 1700., 1));
    h += a * vec3(g.x - .2, g.yz * 6.2831853 / size);
    size *= .52;
    deep *= .5;
  }

  // The lava came in sheets, one over the other. The hard ones stand out as cliffs, with a ledge on top.
  // Most are soft and lie hidden under the grass, and even a hard one is broken here and there.
  float wave = (n01(p, 5200., 0) - .5) * 60. + (n01(p, 900., 1) - .5) * 22. + (n01(p, 210., 3) - .5) * 9.;
  float s = length(h.yz), hard = smoothstep(.3, .85, slope);
  for (int k = 0; k < 2; k++) {
    float thick = k == 0 ? 41. : 13.;
    if (thick < uFineness * 2.) break;
    float u = (h.x + wave) / thick, i = floor(u), f = u - i;
    vec2 r = hash2(ivec2(int(i), 7 + k)), r2 = hash2(ivec2(int(i), 57 + k));
    float whole = smoothstep(.40, .56, n01(p + i * 371., 1500., 0) * .55 + n01(p - i * 173., 340., 1) * .45);
    float at = .3 + .4 * r.x, w = mix(.13, .26, r2.x), strong = k == 0 ? smoothstep(.35, .7, r.y) : .55 * smoothstep(.3, .8, r.y);
    float to = (i + smoothstep(at - w, at + w, f)) * thick - wave;
    h.x = mix(h.x, to, hard * strong * mix(.12, .94, whole));
  }
  // loose ground
  h.x += (n01(p, 90., 3) - .5) * mix(.8, 3.4, steep) + (n01(p, 23., 3) - .5) * mix(.2, 1.1, steep);

  // the walls stand on an even rim, and the rock was cut steep below them
  int n = int(uCorners);
  if (n > 0) {
    float best = 1e12, y = 0.;
    bool inside = false;
    for (int i = 0, j = n - 1; i < n; j = i++) {
      vec3 a = uRims[j].xyz, b = uRims[i].xyz;
      vec2 e = b.xy - a.xy, v = p - a.xy;
      float t = clamp(dot(v, e) / max(dot(e, e), 1e-3), 0., 1.), d = dot(v - e * t, v - e * t);
      if (d < best) { best = d; y = mix(a.z, b.z, t); }
      if ((a.y > p.y) != (b.y > p.y) && p.x < e.x * (p.y - a.y) / e.y + a.x) inside = !inside;
    }
    float d = sqrt(best);
    if (inside) h.x = mix(y, max(h.x, y - 4.), smoothstep(5., 62., d));
    else {
      // sheer in one place, a steep bank in the next
      float sheer = smoothstep(.38, .62, n01(p, 610., 1) * .7 + n01(p, 230., 0) * .3), jag = (n01(p, 74., 3) - .5) * 9.;
      float cut = y - 1. - min(max(d - 2. - max(jag, 0.), 0.) * mix(1.1, 2.6, sheer), mix(9., 58., sheer * n01(p, 380., 0) * 1.6)) - max(d - 25., 0.) * .5;
      h.x = mix(cut, h.x, smoothstep(18., 95., d));
    }
  }

  // the needle NASA's radar did not see
  vec2 d = p - uNeedle.xy;
  if (dot(d, d) < 9e4) {
    float a = atan(d.y, d.x), r = length(d * vec2(1.32, .84)) * (1. + .3 * (n01(p, 210., 3) - .5) + .09 * sin(a * 3. + 1.) + .07 * abs(sin(a * 5.5 + .4)));
    r += 5.5 * sin(r / 8.5 + (n01(p, 130., 0) - .5) * 5.) * smoothstep(6., 30., r); // ledges
    float cone = uNeedle.z - 4. * smoothstep(0., 8., r) - 170. * pow(max(r - 7., 0.) / 84., .86);
    cone += (n01(vec2(cone * .4, a * 46.), 60., 3) - .5) * 13. * smoothstep(8., 40., r);
    h.x = max(h.x, cone);
  }
  // melt into the coarser land at the rim
  vec2 e = abs(uv * 2. - 1.);
  float rim = smoothstep(.86, .985, max(e.x, e.y));
  float under = uFineness < 8. ? height(p) : region(p);
  o = vec4(mix(h.x, under, rim), 0, 0, 1);
}
