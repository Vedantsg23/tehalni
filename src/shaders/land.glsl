// how high is the land here? Four fine boxes round the forts lie in the map of the region, which lies in a coarse one
uniform sampler2D uNear, uFar;
uniform sampler2DArray uFine;
uniform vec4 uBoxs[4]; // middle, half the side, is it there
const float CELL = 40., NEAR = 2048., FCELL = 320., FAR = 768.;
float bilinear(sampler2D t, vec2 q) {
  ivec2 m = textureSize(t, 0) - 1;
  vec2 i = floor(q), f = q - i;
  ivec2 a = clamp(ivec2(i), ivec2(0), m), b = min(a + 1, m);
  return mix(mix(texelFetch(t, a, 0).r, texelFetch(t, ivec2(b.x, a.y), 0).r, f.x), mix(texelFetch(t, ivec2(a.x, b.y), 0).r, texelFetch(t, b, 0).r, f.x), f.y);
}
float fine(vec2 q, int l) {
  int m = textureSize(uFine, 0).x - 1;
  vec2 i = floor(q), f = q - i;
  ivec2 a = clamp(ivec2(i), 0, m), b = min(a + 1, m);
  return mix(mix(texelFetch(uFine, ivec3(a, l), 0).r, texelFetch(uFine, ivec3(b.x, a.y, l), 0).r, f.x), mix(texelFetch(uFine, ivec3(a.x, b.y, l), 0).r, texelFetch(uFine, ivec3(b, l), 0).r, f.x), f.y);
}
float region(vec2 p) {
  float e = smoothstep(37000., 40400., max(abs(p.x), abs(p.y)));
  float h = e < 1. ? bilinear(uNear, p / CELL + NEAR * .5 - .5) : 0.;
  return e > 0. ? mix(h, bilinear(uFar, p / FCELL + FAR * .5 - .5), e) : h;
}
int boxAt(vec2 p) {
  for (int k = 0; k < 4; k++) {
    vec2 d = abs(p - uBoxs[k].xy);
    if (max(d.x, d.y) < uBoxs[k].z * uBoxs[k].w) return k;
  }
  return -1;
}
vec2 inBox(vec2 p, int k) { return (p - uBoxs[k].xy) / (2. * uBoxs[k].z) + .5; }
float height(vec2 p) {
  int k = boxAt(p);
  if (k < 0) return region(p);
  return fine(inBox(p, k) * float(textureSize(uFine, 0).x) - .5, k);
}
