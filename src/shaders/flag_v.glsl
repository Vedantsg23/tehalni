layout(location = 0) in vec2 aUv;
#include land
uniform mat4 uView;
uniform vec3 uEye;
uniform vec2 uFort;
uniform float uPole, uTime;
uniform sampler2D uGlow;
out vec3 P;
out vec2 at;
flat out vec3 up, near, away, low;
const vec2 wind = vec2(.86, -.5);
vec3 cloth(vec2 u) {
  float f = u.x * (.5 + .5 * u.x);
  float w = sin(u.x * 7.5 - uTime * 6.1 + u.y * 1.1) * .55 + sin(u.x * 13. - uTime * 9.3 - u.y * 2.) * .2;
  float side = w * f * 1.15;
  return vec3(wind.x * u.x * 8.4 - wind.y * side, 13.6 - u.y * 5.2 - u.x * 1.1 - f * .9 + cos(u.x * 6. - uTime * 5.) * .18 * f, wind.y * u.x * 8.4 + wind.x * side);
}
void main() {
  at = aUv;
  vec3 v;
  if (uPole > .5) {
    float a = aUv.x * 6.2831853;
    v = vec3(cos(a) * .17, aUv.y * 14.4 - 2., sin(a) * .17);
  } else v = cloth(aUv);
  P = vec3(uFort.x, height(uFort), uFort.y) + v;
  vec2 q = P.xz - uEye.xz;
  gl_Position = uView * vec4(q.x, P.y - dot(q, q) * 6.83e-8 - uEye.y, q.y, 1);
  up = texelFetch(uGlow, ivec2(0, 0), 0).rgb;
  near = texelFetch(uGlow, ivec2(1, 0), 0).rgb;
  away = texelFetch(uGlow, ivec2(2, 0), 0).rgb;
  low = texelFetch(uGlow, ivec2(3, 0), 0).rgb;
}
