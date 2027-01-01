layout(location = 0) in vec3 aAt; // a point of the rim: x, z, height
layout(location = 1) in vec3 aOff;
layout(location = 2) in vec3 aNormal;
layout(location = 3) in vec2 aAlong;
uniform mat4 uView;
uniform vec3 uEye;
uniform vec2 uFort;
uniform sampler2D uGlow;
out vec3 P, N;
out vec2 face; // metres along the wall and above its foot
flat out vec3 up, near, away, low;
void main() {
  P = vec3(uFort.x + aAt.x + aOff.x, aAt.z + aOff.y, uFort.y + aAt.y + aOff.z);
  N = aNormal;
  face = vec2(dot(aAt.xy + aOff.xz, aAlong), aOff.y);
  vec2 q = P.xz - uEye.xz;
  gl_Position = uView * vec4(q.x, P.y - dot(q, q) * 6.83e-8 - uEye.y, q.y, 1);
  up = texelFetch(uGlow, ivec2(0, 0), 0).rgb;
  near = texelFetch(uGlow, ivec2(1, 0), 0).rgb;
  away = texelFetch(uGlow, ivec2(2, 0), 0).rgb;
  low = texelFetch(uGlow, ivec2(3, 0), 0).rgb;
}
