// what a surface needs to know about itself: which way it faces, how much sky it sees, whether it lies in a hollow
in vec2 uv;
out vec4 o;
#ifdef BOX
#include land
uniform vec4 uBox;
uniform float uLayer;
float at(vec2 p) {
  vec2 q = (p - uBox.xy) / (2. * uBox.z) + .5;
  int n = textureSize(uFine, 0).x;
  if (q.x > 0. && q.y > 0. && q.x < 1. && q.y < 1.) return texelFetch(uFine, ivec3(ivec2(q * float(n)), int(uLayer)), 0).r;
  return texelFetch(uNear, clamp(ivec2(p / CELL + NEAR * .5), 0, 2047), 0).r;
}
void main() {
  int n = textureSize(uFine, 0).x;
  float c = 2. * uBox.z / float(n);
  vec2 p = uBox.xy + (uv * 2. - 1.) * uBox.z;
  float me = at(p), l = at(p - vec2(c, 0)), r = at(p + vec2(c, 0)), u = at(p - vec2(0, c)), d = at(p + vec2(0, c));
  vec3 N = normalize(vec3(l - r, 2. * c, u - d));
  float open = 0., ring = 0.;
  for (int k = 0; k < 10; k++) {
    float a = 6.2831853 * (float(k) + .3) / 10., top = 0.;
    vec2 w = vec2(cos(a), sin(a));
    for (float s = c * 1.6; s < 1500.; s *= 2.1) top = max(top, (at(p + w * s) - me) / s);
    open += 1. - top / sqrt(1. + top * top);
    ring += at(p + w * 60.) * .4 + at(p + w * 190.) * .6;
  }
  o = vec4(N.xz * .5 + .5, open / 10., clamp((ring / 10. - me) / 70. + .5, 0., 1.));
}
#else
uniform sampler2D uNear, uAo;
float h(ivec2 i) { return texelFetch(uNear, clamp(i, 0, 2047), 0).r; }
void main() {
  ivec2 i = ivec2(gl_FragCoord.xy);
  // a slightly wider reach than one step, so the radar's noise does not show
  float x = (h(i + ivec2(1, 0)) - h(i - ivec2(1, 0))) * 2. + h(i + ivec2(1, 1)) - h(i + ivec2(-1, 1)) + h(i + ivec2(1, -1)) - h(i - ivec2(1, 1));
  float z = (h(i + ivec2(0, 1)) - h(i - ivec2(0, 1))) * 2. + h(i + ivec2(1, 1)) - h(i + ivec2(1, -1)) + h(i + ivec2(-1, 1)) - h(i - ivec2(1, 1));
  vec3 N = normalize(vec3(-x, 8. * 40., -z));
  o = vec4(N.xz * .5 + .5, texture(uAo, uv).xy);
}
#endif
