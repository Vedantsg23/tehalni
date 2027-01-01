// the top of the sea of cloud, seen from above
in vec2 uv;
out vec4 o;
uniform sampler2D uNoise;
uniform vec4 uSea;    // height of the top, thickness, how closed, how wild
uniform vec4 uSeaAt;  // where the clouds have drifted to, time
uniform vec3 uMap;    // the middle of this map and its width
void main() {
  vec2 q = uMap.xy + (uv - .5) * uMap.z + uSeaAt.xy;
  float cell = uMap.z / 1024., l = log2(cell);
  float a = textureLod(uNoise, q / 26000., max(l - 5.6, 0.)).x;
  vec4 b = textureLod(uNoise, q / 6800. + uSeaAt.z * vec2(.7, .2), max(l - 3.7, 0.));
  vec4 c = textureLod(uNoise, q.yx / 2100. - uSeaAt.z * vec2(.3, .9), max(l - 2., 0.));
  vec4 e = textureLod(uNoise, q / 640. - uSeaAt.z * vec2(1.3, .4), max(l - .3, 0.));
  float h = (a - .5) * 270. + (b.x - .5) * 130. + (b.z - .45) * 150. + (c.z - .5) * 78. + (c.x - .5) * 40. + (e.z - .5) * 24.;
  float far = length((uv - .5) * uMap.z);
  h *= uSea.w / (1. + smoothstep(14000., 60000., far) * 3.); // far away it is only a line
  o = vec4(h - (1. - uSea.z) * 420. * smoothstep(.35, .75, a * .5 + b.y * .6), 0, 0, 1);
}
