// a fire on a fort. From far away it stays big enough to be seen, as a real one does in the dark
layout(location = 0) in vec4 aFire; // where, how strong
uniform mat4 uView;
uniform vec3 uEye;
uniform float uDot;   // how large a pixel is at a distance of one metre
out vec2 at;
flat out vec2 fire;   // strength, seed
void main() {
  vec2 c = vec2(gl_VertexID == 1 || gl_VertexID == 2 || gl_VertexID == 4 ? 1. : -1., gl_VertexID == 2 || gl_VertexID == 4 || gl_VertexID == 5 ? 1. : -1.);
  float d = distance(uEye, aFire.xyz), size = max(13. * (.35 + .65 * aFire.w), d * uDot * 6.5);
  vec3 look = normalize(uEye - aFire.xyz), r = normalize(vec3(look.z, 0, -look.x));
  vec3 P = aFire.xyz + look * 6. + (r * c.x * 1.5 + vec3(0, c.y * 1.5 + .72, 0)) * size;
  at = c * 1.5;
  fire = vec2(aFire.w * min(1., .5 + 13. / (d * uDot * 6.5)), fract(aFire.x * .0137));
  vec2 q = P.xz - uEye.xz;
  gl_Position = aFire.w > 0. ? uView * vec4(q.x, P.y - dot(q, q) * 6.83e-8 - uEye.y, q.y, 1) : vec4(0, 0, 2, 1);
}
