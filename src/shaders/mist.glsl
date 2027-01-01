// The air between you and the land, at a lower resolution: haze with the shadows of the hills in it,
// and the clouds that fill the valleys. rgb: light it adds, a: how much of what lies behind still gets through
in vec2 uv;
out vec4 o;
#include land
#include light
#include sky
uniform sampler2D uDepth, uGlow;
uniform vec3 uEye, uSun;
uniform mat4 uRays;     // from the screen back to directions
uniform vec2 uPlanes;   // near and far
uniform vec4 uSea;      // the clouds in the valleys: height of their top, thickness, how closed, how wild
uniform vec4 uSeaAt;    // where they have drifted to
uniform vec4 uVeil;     // haze: how dense at 500 m, how fast it thins, patches, rain
uniform vec4 uFire;

float far(float z) { return uPlanes.x * uPlanes.y / (uPlanes.y - z * (uPlanes.y - uPlanes.x)); }

uniform sampler2D uSeaNear, uSeaFar; // the clouds, seen from above: how far their top is from its usual height
uniform vec4 uSeaBox;    // the middle of these two maps, and how wide they are
float top(vec2 p, float lod) {
  vec2 q = p - uSeaBox.xy, a = abs(q);
  float e = smoothstep(.42, .49, max(a.x, a.y) / uSeaBox.z), h = 0.;
  if (e < 1.) h += (1. - e) * textureLod(uSeaNear, q / uSeaBox.z + .5, max(lod - .9, 0.)).r;
  if (e > 0.) h += e * textureLod(uSeaFar, q / uSeaBox.w + .5, max(lod - 3.7, 0.)).r;
  return uSea.x + h;
}
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }

void main() {
  float z = texture(uDepth, uv).r;
  vec4 r = uRays * vec4(uv * 2. - 1., 1, 1);
  vec3 d = r.xyz / r.w;
  float len = length(d);
  d /= len;
  float end = z < 1. ? far(z) * len : 150000.;
  float jit = ign(gl_FragCoord.xy);
  vec3 up = texelFetch(uGlow, ivec2(0), 0).rgb, nearSun = texelFetch(uGlow, ivec2(1, 0), 0).rgb, away = texelFetch(uGlow, ivec2(2, 0), 0).rgb;
  float c = dot(d, uSunDir);
  float side = dot(normalize(d.xz + 1e-5), normalize(uSunDir.xz + 1e-5)) * .5 + .5;
  vec3 fromSky = mix(away, nearSun, side) * .5 + up * .5;
  float forward = .6 * .0796 * (1. - .7 * .7) / pow(1. + .7 * .7 - 1.4 * c, 1.5) + .4 * .0796 * (1. - .2 * .2) / pow(1. + .2 * .2 + .4 * c, 1.5);

  vec3 L = vec3(0);
  float T = 1.;

  // 1. the clouds: walk down to their surface, then a little way in
  float cloudAt = 1e9;
  vec4 cloud = vec4(0, 0, 0, 1);
  if (uSea.z > 0.) {
    float roof = uSea.x + 300. * uSea.w, floor_ = uSea.x - uSea.y;
    // the earth curves away under a long look, so a level one never comes down to them
    const float bend = 6.83e-8;
    float t = 0.;
    if (uEye.y > roof) {
      float disc = d.y * d.y - 4. * bend * (uEye.y - roof);
      t = d.y >= 0. || disc < 0. ? 1e9 : (-d.y - sqrt(disc)) / (2. * bend);
    }
    t = max(t, 30.);
    float limit = min(end, 140000.);
    bool hit = false;
    float gap = 0.;
    t += jit * 30.;
    for (int i = 0; i < 44; i++) {
      if (t > limit) break;
      vec3 p = uEye + d * t;
      p.y += bend * t * t * (1. - d.y * d.y); // the same place, on a flat earth
      float lod = log2(max(t, 1.) * .0016);
      gap = p.y - top(p.xz, lod);
      if (gap < 0.) { hit = true; break; }
      if (p.y > roof + 800. && d.y > 0.) break;
      t += max(gap * .62 / max(-d.y + .16, .16), 7. + t * .006);
    }
    if (!hit && t < limit && gap < 90. && t > 9000.) hit = true;
    if (!hit && uEye.y > roof && end > 40000. && end < 149000.) { // the last bit before the horizon
      vec3 p = uEye + d * end;
      if (p.y + bend * end * end < uSea.x) { hit = true; t = end; }
    }
    if (hit) {
      cloudAt = t;
      float lod = log2(max(t, 1.) * .0016);
      vec3 p0 = uEye + d * t;
      p0.y += bend * t * t * (1. - d.y * d.y);
      // which way the cloud faces, and how much of it stands in the way of the sun
      float e = 26. + t * .006, h0 = top(p0.xz, lod);
      vec3 N = normalize(vec3(h0 - top(p0.xz + vec2(e, 0), lod), e * .8, h0 - top(p0.xz + vec2(0, e), lod)));
      float sh = 0., e1 = 45. + t * .008;
      for (int j = 0; j < 4; j++) {
        vec3 s = p0 + uSunDir * e1;
        sh = max(sh, smoothstep(-6., 26. + e1 * .14, top(s.xz, lod + .6 * float(j)) - max(s.y, h0 - 10. + uSunDir.y * e1)));
        e1 *= 2.1;
      }
      float dips = clamp((h0 - top(p0.xz, lod + 4.5)) / 90. + .62, .25, 1.);
      float facing = clamp((dot(N, uSunDir) + .22) / 1.22, 0., 1.);
      float rim = .0796 * (1. - .64) / pow(1.64 - 1.6 * c, 1.5); // light that slips through the edges towards you
      vec3 fill = (up * (.5 + .5 * N.y) * .8 + fromSky * .34) * dips;
      vec3 skin = uSun * hills(p0) * (1. - .82 * sh) * (facing * 1.05 + rim + .06) + fill;
      if (t > 24000.) cloud = vec4(skin, 0);
      else {
      // inside: thin at the edge, thick a few steps further
      float dt = 8. + t * .005, seen = 1.;
      vec3 sum = vec3(0);
      t -= dt * (.5 + jit);
      float near_ = smoothstep(2600., 300., t);
      for (int i = 0; i < 12; i++) {
        t += dt;
        if (t > limit || seen < .02) break;
        vec3 p = uEye + d * t;
        p.y += bend * t * t * (1. - d.y * d.y);
        float deep = top(p.xz, lod) - p.y;
        if (deep < 0.) continue;
        float wisp = near_ > 0. ? textureLod(uNoise, (p.xz + p.y * .7 + uSeaAt.xy * 1.6) / 310., max(lod + 1., 0.)).z : .5;
        float dens = smoothstep(0., 36., deep - near_ * wisp * 26.) * smoothstep(floor_ - 60., floor_ + 40., p.y) * .036;
        if (dens <= 0.) continue;
        float lit = hills(p) * (1. - .82 * sh);
        vec3 S = uSun * lit * (facing * 1.05 + rim * exp(-deep * .05) * 1.3 + .06);
        S += fill;
        S += vec3(1., .42, .12) * uFire.w * 9. / (dot(uFire.xyz - p, uFire.xyz - p) + 9e3);
        float a = 1. - exp(-dens * dt);
        sum += seen * a * S;
        seen *= 1. - a;
      }
      sum = mix(skin, sum / max(1. - seen, 1e-3), smoothstep(0., .3, 1. - seen));
      cloud = vec4(sum, t <= limit ? 0. : seen); // where it does not end within our reach, nothing shows through
      }
    }
  }
  float reach = min(end, cloudAt);

  // 2. haze up to there
  const int n = 18;
  float was = 0.;
  float stop = min(reach, 60000.);
  for (int i = 0; i < n; i++) {
    float x = (float(i) + jit) / float(n), x1 = (float(i) + 1.) / float(n);
    float now = stop * x1 * x1, at = mix(was, now, jit), dt = now - was;
    was = now;
    vec3 p = uEye + d * at;
    p.y += 6.83e-8 * at * at;
    float dens = uVeil.x * exp(-max(p.y - 500., -300.) * uVeil.y);
    if (uVeil.z > 0.) {
      float m = textureLod(uNoise, (p.xz + uSeaAt.xy * 1.8) / 5200. + p.y / 2600., 1.).x * .6 + textureLod(uNoise, (p.xz + uSeaAt.xy * 2.3) / 1500. + p.y / 900., 1.).z * .4;
      dens *= mix(1., smoothstep(.36, .64, m) * 3.2, uVeil.z);
    }
    float a = 1. - exp(-dens * dt);
    if (a <= 0.) continue;
    vec3 S = uSun * hills(p) * clouds(p) * forward * 3.1416 * .8 + fromSky * .95;
    S += vec3(1., .42, .12) * uFire.w * 16. / (dot(uFire.xyz - p, uFire.xyz - p) + 4e3);
    L += T * a * S;
    T *= 1. - a;
  }
  L += T * cloud.rgb * (1. - cloud.a);
  T *= cloud.a;
  // nothing behind a cloud is seen through the clear air in front of it alone: the last step needs to know how far it is
  o = vec4(L, T);
}
