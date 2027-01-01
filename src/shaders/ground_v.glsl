layout(location = 0) in vec2 aGrid;
layout(location = 1) in vec4 aNode; // corner, side, how far away the next coarser square begins
#include land
uniform mat4 uView;
uniform vec3 uEye;
uniform sampler2D uGlow;
out vec3 P;
flat out vec3 up, near, away, low;
const float N = 32.;
void main() {
  vec2 g = aGrid * N;
  vec2 p = aNode.xy + aGrid * aNode.z;
  float h = height(p), d = distance(vec3(p.x, h, p.y), uEye);
  // slide every second point onto its neighbour before the coarser square takes over
  float k = clamp((d / aNode.w - .72) / .24, 0., 1.);
  if (k > 0.) {
    p -= fract(g * .5) * 2. * aNode.z / N * k;
    h = height(p);
  }
  P = vec3(p.x, h, p.y);
  vec2 q = p - uEye.xz;
  gl_Position = uView * vec4(q.x, h - dot(q, q) * 6.83e-8 - uEye.y, q.y, 1); // the earth is round
  up = texelFetch(uGlow, ivec2(0, 0), 0).rgb;
  near = texelFetch(uGlow, ivec2(1, 0), 0).rgb;
  away = texelFetch(uGlow, ivec2(2, 0), 0).rgb;
  low = texelFetch(uGlow, ivec2(3, 0), 0).rgb;
}
