// light that was scattered more than once, close enough
in vec2 uv;
out vec4 o;
#include air
uniform sampler2D uThrough;
vec3 through(float r, float mu) { return texture(uThrough, vec2(mu * .5 + .5, sqrt(max(r - RG, 0.) / (RT - RG)))).rgb; }
void main() {
  float mus = uv.x * 2. - 1., r = RG + 10. + uv.y * uv.y * (RT - RG - 20.);
  vec3 sun = vec3(sqrt(max(0., 1. - mus * mus)), mus, 0), L = vec3(0), f = vec3(0);
  for (int i = 0; i < 8; i++) for (int j = 0; j < 8; j++) {
    float a = 6.2831853 * (float(i) + .5) / 8., c = 1. - 2. * (float(j) + .5) / 8., s = sqrt(1. - c * c);
    vec3 d = vec3(s * cos(a), c, s * sin(a));
    float ground = c < 0. ? sphere(r, c, RG) : -1., t = ground > 0. ? ground : sphere(r, c, RT);
    vec3 T = vec3(1);
    const int n = 14;
    float dt = t / float(n);
    for (int k = 0; k < n; k++) {
      vec3 p = vec3(0, r, 0) + d * dt * (float(k) + .4), ray, lost;
      float rr = length(p), mie;
      medium(rr - RG, ray, mie, lost);
      vec3 sc = ray + mie, step = exp(-lost * dt), in1 = (1. - step) / max(lost, 1e-9);
      vec3 S = (ray * rayPhase(dot(d, sun)) + mie * miePhase(dot(d, sun))) * through(rr, dot(p, sun) / rr);
      L += T * S * in1;
      f += T * sc * in1;
      T *= step;
    }
    if (ground > 0.) L += T * through(RG + 5., mus) * max(mus, 0.) * .25 / 3.1416;
  }
  o = vec4(L / 64. / (1. - f / 64.), 1);
}
