// trees round a fort, one card each, where the land says there is a wood, and a few on their own
#include land
#include hash
uniform sampler2DArray uDress;
uniform sampler2D uNoise;
uniform mat4 uView;
uniform vec3 uEye;
uniform vec2 uFort;
uniform sampler2D uGlow;
out vec3 P;
out vec3 card;
flat out vec4 tree;
flat out vec3 up, near, away, low;
const int SIDE = 150;
const float STEP = 21.;
void main() {
  ivec2 i = ivec2(gl_InstanceID % SIDE, gl_InstanceID / SIDE);
  vec2 h = hash2(i + 91), g = hash2(i + 1291);
  vec2 p = uFort + (vec2(i) - float(SIDE) * .5 + h) * STEP;
  gl_Position = vec4(0, 0, 2, 1);
  P = vec3(0); card = vec3(0); tree = vec4(0);
  up = near = away = low = vec3(0);
  int k = boxAt(p);
  if (k < 0) return;
  vec4 q = texelFetch(uDress, ivec3(ivec2(inBox(p, k) * float(textureSize(uFine, 0).x)), k), 0);
  vec2 n = q.xy * 2. - 1.;
  float y = sqrt(max(1. - dot(n, n), .02)), slope = length(n) / y, hollow = (q.w - .5) * 2., here = height(p);
  vec4 a = textureLod(uNoise, p / 2300., 0.), b = textureLod(uNoise, p / 390., 0.);
  float wood = smoothstep(.02, .3, hollow * 1.15 + (a.y - .5) * 1.3 + (b.y - .5) * .7 - .06 + smoothstep(1000., 600., here) * .12) * smoothstep(1.5, .95, slope);
  float scrub = smoothstep(.5, .62, textureLod(uNoise, p / 233. + .4, 0.).z) * smoothstep(9e5, 2.5e5, dot(p - uFort, p - uFort));
  if (g.x > wood * .85 + .03 + scrub * .3) return;
  float size = mix(3.2, 6.4, g.y * g.y) * mix(.5, 1.1, smoothstep(0., .6, wood));
  vec2 c = vec2(gl_VertexID == 1 || gl_VertexID == 2 || gl_VertexID == 4 ? 1. : -1., gl_VertexID == 2 || gl_VertexID == 4 || gl_VertexID == 5 ? 1. : -1.);
  vec3 mid = vec3(p.x, here + size * .62, p.y), look = normalize(uEye - mid), r = normalize(vec3(look.z, 0, -look.x)), u = cross(look, r);
  if (distance(uEye, mid) > 2600.) return;
  card = vec3(c, 0);
  P = mid + (r * c.x + u * c.y * .92) * size;
  tree = vec4(g, h.x, size);
  vec2 d = P.xz - uEye.xz;
  gl_Position = uView * vec4(d.x, P.y - dot(d, d) * 6.83e-8 - uEye.y, d.y, 1);
  up = texelFetch(uGlow, ivec2(0, 0), 0).rgb;
  near = texelFetch(uGlow, ivec2(1, 0), 0).rgb;
  away = texelFetch(uGlow, ivec2(2, 0), 0).rgb;
  low = texelFetch(uGlow, ivec2(3, 0), 0).rgb;
}
