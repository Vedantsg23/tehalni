// the light the sky sends down, gathered into four numbers: from above, from the sun's side, from the other, from below
in vec2 uv;
out vec4 o;
#include sky
uniform vec3 uSunAt;
void main() {
  int k = int(gl_FragCoord.x);
  vec2 s = normalize(uSunAt.xz + 1e-4);
  vec3 sum = vec3(0);
  float n = 0.;
  for (int j = 0; j < 8; j++) for (int i = 0; i < 16; i++) {
    float c = (float(j) + .5) / 8., a = 6.2831853 * (float(i) + .5) / 16., q = sqrt(1. - c * c);
    vec3 d = vec3(cos(a) * q, k == 3 ? -c : c, sin(a) * q);
    float side = dot(d.xz, s);
    float w = k == 0 ? c : k == 3 ? 1. : max(0., (k == 1 ? side : -side)) * (1. - c * .7);
    sum += sky(d) * w;
    n += w;
  }
  o = vec4(sum / n, 1);
}
