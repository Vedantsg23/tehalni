in vec3 P;
in vec2 at;
flat in vec3 up, near, away, low;
out vec4 o;
uniform float uPole;
#include lamp
void main() {
  // two tails
  if (uPole < .5 && at.x > .5 + abs(at.y - .5) * 1. + .0) discard;
  vec3 n = normalize(cross(dFdx(P), dFdy(P)));
  if (dot(n, uEye - P) < 0.) n = -n;
  vec3 c = uPole > .5 ? vec3(.12, .09, .06) : vec3(.95, .2, .008);
  o = vec4(shine(P, n, c, 1., uPole > .5 ? 0. : .7, up, near, away, low), 1);
}
