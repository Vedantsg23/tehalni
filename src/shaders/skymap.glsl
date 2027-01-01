// The sky in every direction: left to right once round, bottom to top. Most of its rows lie near the horizon.
in vec2 uv;
out vec4 o;
#include air
uniform sampler2D uThrough, uBounce;
uniform vec3 uSunAt, uMoonAt;
uniform vec2 uPower; // of the sun and of the moon
uniform vec4 uOver;  // the grey of a closed sky, and how closed it is
vec3 through(float r, float mu) { return texture(uThrough, vec2(mu * .5 + .5, sqrt(max(r - RG, 0.) / (RT - RG)))).rgb; }
vec3 bounced(float r, float mu) { return texture(uBounce, vec2(mu * .5 + .5, sqrt(max(r - RG, 0.) / (RT - RG)))).rgb; }
void main() {
  float a = (uv.x - .5) * 6.2831853, v = uv.y * 2. - 1., alt = sign(v) * v * v * 1.5707963;
  vec3 d = vec3(sin(a) * cos(alt), sin(alt), -cos(a) * cos(alt));
  float r = RG + 1300., ground = d.y < 0. ? sphere(r, d.y, RG) : -1., t = ground > 0. ? ground : sphere(r, d.y, RT);
  vec3 L = vec3(0), T = vec3(1);
  const int n = 32;
  float was = 0.;
  for (int i = 0; i < n; i++) {
    float x = (float(i) + 1.) / float(n), now = t * x * x, dt = now - was;
    vec3 p = vec3(0, r, 0) + d * (was + dt * .5), ray, lost;
    was = now;
    float rr = length(p), mie;
    medium(rr - RG, ray, mie, lost);
    vec3 step = exp(-lost * dt), in1 = T * (1. - step) / max(lost, 1e-9);
    for (int k = 0; k < 2; k++) {
      vec3 s = k == 0 ? uSunAt : uMoonAt;
      float mu = dot(p, s) / rr, c = dot(d, s), pw = k == 0 ? uPower.x : uPower.y;
      if (pw > 0.) L += pw * in1 * ((ray * rayPhase(c) + mie * miePhase(c)) * through(rr, mu) + (ray + mie) * bounced(rr, mu));
    }
    T *= step;
  }
  o = vec4(mix(L, uOver.rgb * (.62 + .38 * max(d.y, 0.) + .1 * min(d.y, 0.)), uOver.a), 1);
}
