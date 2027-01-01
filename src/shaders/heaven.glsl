// what is behind everything: the sky, thin clouds far up, the sun, the moon and the stars
in vec2 uv;
out vec4 o;
#include air
#include sky
uniform sampler2D uNoise, uThrough, uGlow;
uniform vec3 uEye, uSunAt, uMoonAt, uSun;
uniform mat4 uRays;
uniform vec2 uPower;
uniform vec4 uHigh;    // high clouds: how many, where they have drifted to, how grey
uniform float uNight;
float star(vec3 d) {
  vec3 a = abs(d);
  vec2 q = a.x > a.y && a.x > a.z ? d.yz / d.x : a.y > a.z ? d.xz / d.y + 7. : d.xy / d.z + 13.;
  q *= 170.;
  vec2 i = floor(q), f = fract(q) - .5;
  vec3 h = fract(sin(vec3(dot(i, vec2(127.1, 311.7)), dot(i, vec2(269.5, 183.3)), dot(i, vec2(419.2, 371.9)))) * 43758.5453);
  vec2 at = (h.xy - .5) * .6;
  return smoothstep(.985, 1., h.z) * exp(-dot(f - at, f - at) * 110.) * (.3 + 2. * h.x * h.x);
}
vec3 above(vec3 d) {
  vec3 c = sky(normalize(vec3(d.x, max(d.y, .008), d.z))); // below the horizon there is only more haze
  vec3 up = texelFetch(uGlow, ivec2(0), 0).rgb, nearSun = texelFetch(uGlow, ivec2(1, 0), 0).rgb;
  float veil = 1. - uHigh.w;
  if (uHigh.w > 0.) { // low rain clouds: darker and lighter rags
    vec2 p = uEye.xz + d.xz * 900. / max(d.y + .06, .06) + uHigh.yz * 2.5;
    float a = texture(uNoise, p / 11000.).x * .6 + texture(uNoise, p / 3100.).x * .4;
    c *= mix(1., .55 + .95 * smoothstep(.3, .7, a), uHigh.w * smoothstep(-.02, .22, d.y));
  }
  if (d.y > .004 && uHigh.x > 0.) {
    // a thin layer six kilometres up
    float t = (6500. - uEye.y) / (d.y + .035);
    vec2 p = uEye.xz + d.xz * t + uHigh.yz;
    vec2 warp = (texture(uNoise, p / 90000.).xy - .5) * 14000.;
    float a = texture(uNoise, (p + warp) / vec2(52000., 34000.)).x, b = texture(uNoise, (p + warp * 1.4) / vec2(14000., 9000.)).z, e = texture(uNoise, p / 3800.).x;
    float m = smoothstep(.98 - uHigh.x * .62, 1.42 - uHigh.x * .62, a + b * .52 + (e - .5) * .16);
    vec2 s = normalize(uSunAt.xz + 1e-4) * 1500.;
    float thick = texture(uNoise, (p + s + warp * 1.4) / vec2(14000., 9000.)).z;
    float g = dot(d, uSunAt), ph = .35 + 2.6 * pow(max(g, 0.), 24.) + .55 * pow(max(g, 0.), 4.);
    vec3 lit = uSun * ph * (.55 + .8 * clamp(b - thick + .35, 0., 1.)) * .5 + mix(up, nearSun, .5) * .9;
    float fade = smoothstep(.0, .07, d.y);
    m *= fade * (.35 + .6 * uHigh.x) * (1. - uHigh.w);
    c = mix(c, lit, m * .85);
    veil *= 1. - m * .8;
  }
  vec3 T = texture(uThrough, vec2(uSunAt.y * .5 + .5, sqrt(1300. / (RT - RG)))).rgb;
  float s = acos(clamp(dot(d, uSunAt), -1., 1.));
  if (uSunAt.y > -.03) c += T * uPower.x * 90. * smoothstep(.0056, .0046, s) * veil;
  float m = acos(clamp(dot(d, uMoonAt), -1., 1.));
  if (uNight > 0.) {
    c += vec3(.95, .97, 1.) * uNight * smoothstep(.0068, .0058, m) * veil * .11 * (.75 + .5 * texture(uNoise, d.xy * 9.).x);
    c += uNight * star(d) * veil * smoothstep(-.02, .2, d.y) * .022;
  }
  return c;
}
void main() {
  vec4 r = uRays * vec4(uv * 2. - 1., 1, 1);
  o = vec4(above(normalize(r.xyz / r.w)), 1);
}
