// puts the land, the sky and the air together, and turns light into colours
in vec2 uv;
out vec4 o;
#include air
#include sky
uniform sampler2D uScene, uDepth, uMist, uBloom;
uniform vec3 uEye;
uniform mat4 uRays;
uniform vec2 uPlanes;
uniform float uExposure, uNight, uRain, uTime;
uniform sampler2D uGlow;
float far(float z) { return uPlanes.x * uPlanes.y / (uPlanes.y - z * (uPlanes.y - uPlanes.x)); }
float mean(float a, float b, float H) { // how thick the air is on the way from one height to another
  float d = b - a;
  return abs(d) < 1. ? exp(-a / H) : H * (exp(-a / H) - exp(-b / H)) / d;
}
void main() {
  float z = texture(uDepth, uv).r;
  vec4 r = uRays * vec4(uv * 2. - 1., 1, 1);
  vec3 d = r.xyz / r.w;
  float len = length(d);
  d /= len;
  vec3 c = texture(uScene, uv).rgb;
  float dist = far(z) * len;
  if (z < 1.) {
    float y1 = uEye.y + d.y * dist + 6.83e-8 * dist * dist, H = 1200.;
    vec3 t = exp(-dist * (RAY * mean(uEye.y, y1, 8000.) + 8.396e-6 * uHaze * mean(uEye.y, y1, H)));
    vec3 behind = sky(normalize(vec3(d.x, max(d.y, .008), d.z)));
    c = c * t + behind * (1. - t);
  }

  // the mist was drawn smaller: take the neighbours that lie as far away as this point
  vec2 px = 1. / vec2(textureSize(uMist, 0));
  vec2 q = uv / px - .5, i = floor(q), f = q - i;
  vec4 m = vec4(0);
  float sum = 0., me = far(z);
  for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) {
    vec2 at = (i + vec2(x, y) + .5) * px;
    float dz = far(textureLod(uDepth, at, 0.).r);
    float w = (x == 0 ? 1.02 - f.x : f.x + .02) * (y == 0 ? 1.02 - f.y : f.y + .02) / (.01 + abs(dz - me) / me);
    m += textureLod(uMist, at, 0.) * w;
    sum += w;
  }
  m /= sum;
  c = c * m.a + m.rgb;
  c += texture(uBloom, uv).rgb;

  if (uRain > 0.) {
    // streaks of rain, in three layers
    float fall = 0.;
    vec2 s = uv * vec2(textureSize(uScene, 0)) / float(textureSize(uScene, 0).y);
    for (int k = 0; k < 3; k++) {
      float n = 1. + float(k) * .8;
      vec2 g = vec2(s.x + s.y * .07, s.y + uTime * (1.9 - .25 * float(k))) * vec2(75. * n, 3.2 * n);
      vec2 id = floor(g);
      float h = fract(sin(dot(vec2(id.x, floor(g.y + fract(sin(id.x * 91.7) * 437.5))), vec2(127.1, 311.7))) * 43758.5453);
      float y = fract(g.y + fract(sin(id.x * 91.7) * 437.5));
      fall += step(.86, h) * smoothstep(.5, .1, abs(fract(g.x) - .5)) * smoothstep(0., .5, y) * smoothstep(1., .5, y) / n;
    }
    c += fall * uRain * texelFetch(uGlow, ivec2(0), 0).rgb * .13;
  }

  c *= uExposure;
  // film: soft shoulder, colours lose a little strength in the light
  float l = dot(c, vec3(.2126, .7152, .0722));
  c = mix(c, l * vec3(.62, .84, 1.24), uNight * .62 * (1. - smoothstep(.12, .9, l)) * (1. - smoothstep(1.15, 2., c.r / (c.b + 1e-4))));
  c = mix(c, vec3(l), uRain * .16); // eyes see little colour in the dark
  c = mix(c, vec3(l), .12 * smoothstep(.5, 4., l));
  c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14);
  c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
  c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.;
  o = vec4(c, 1);
}
