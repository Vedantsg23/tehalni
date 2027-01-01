// the land itself: grass, woods, fields, bare rock and water
in vec3 P;
flat in vec3 up, near, away, low;
out vec4 o;
#include land
#include light
#include sky
uniform sampler2DArray uDress;
uniform sampler2D uDressNear, uWater, uWood, uField;
uniform vec3 uEye, uSun;
uniform vec4 uFire;   // where, how bright
uniform float uNight, uWet, uTime;
uniform vec4 uTowns[24];
float hash1(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.y); }

// a texture laid against the face of a cliff: along it, and up
vec4 face(vec2 size, vec2 off, float lift, vec2 w) {
  return texture(uNoise, vec2(P.z, P.y + lift) / size + off) * w.x + texture(uNoise, vec2(P.x, P.y + lift) / size + off + .37) * w.y;
}

void main() {
  vec2 p = P.xz, dx = dFdx(p), dy = dFdy(p);
  vec3 V = uEye - P;
  float D = length(V);
  V /= D;
  int k = boxAt(p);
  vec4 q;
  if (k >= 0) {
    float s = 1. / (2. * uBoxs[k].z);
    q = textureGrad(uDress, vec3(inBox(p, k), float(k)), dx * s, dy * s);
  } else q = texture(uDressNear, p / (CELL * NEAR) + .5);
  float out_ = smoothstep(37000., 40400., max(abs(p.x), abs(p.y)));
  if (out_ > 0.) {
    vec3 f = normalize(cross(dFdy(P), dFdx(P)));
    q = mix(q, vec4((f.y < 0. ? -f : f).xz * .5 + .5, .9, .5), out_);
  }
  vec3 N = vec3(q.x * 2. - 1., 0, q.y * 2. - 1.);
  N.y = sqrt(max(1. - dot(N.xz, N.xz), .02));
  N = normalize(N);
  float ao = q.z, hollow = (q.w - .5) * 2., slope = length(N.xz) / N.y;

  vec4 a = texture(uNoise, p / 2300.), b = texture(uNoise, p / 390.), c = texture(uNoise, p / 71.), d = texture(uNoise, p.yx / 17.);
  float grain = 1. - smoothstep(700., 2600., D);

  // rock where it is too steep for anything to hold on
  float rock = smoothstep(.86, 1.3, slope + (b.z - .5) * .7 + (c.w - .5) * .7 * grain - hollow * .2);
  // grass, yellower on the ridges and deeper in the hollows
  vec3 grass = mix(vec3(.036, .078, .016), vec3(.088, .118, .029), clamp(a.x * 1.5 - .3 - hollow * .8 + (b.y - .5) * .9, 0., 1.));
  vec4 e = texture(uNoise, p / 5.3);
  grass *= .66 + .62 * mix(.5, c.w, .8) * mix(1., .42 + d.w * .75 + e.w * .45, grain);
  float bush = smoothstep(.6, .72, b.w * .3 + c.w * .36 + d.z * .42) * (1. - smoothstep(1200., 5000., D) * .6);
  grass = mix(grass, vec3(.026, .05, .013) * (.6 + d.z), bush * .55);
  grass = mix(grass, vec3(.1, .078, .048), smoothstep(.66, .8, c.x * .6 + b.x * .5) * .35);
  // trodden paths and scrub round a fort
  vec2 toFort = p - uLocal.xy;
  float close_ = smoothstep(9e5, 2.5e5, dot(toFort, toFort));
  if (close_ > 0.) {
    vec4 m = texture(uNoise, p / 610.), m2 = texture(uNoise, p / 233. + .4);
    float way = 1. - smoothstep(.004, .02, abs(m.y + (c.x - .5) * .06 - .5)), side = 1. - smoothstep(.006, .026, abs(m2.x + (c.y - .5) * .08 - .47));
    grass = mix(grass, vec3(.098, .071, .043) * (.7 + .6 * d.w), max(way, side * .55) * close_ * smoothstep(.55, .3, slope) * .75);
    float scrub = smoothstep(.52, .64, m2.z * .6 + c.z * .42);
    grass = mix(grass, vec3(.018, .036, .01) * (.6 + .9 * d.z), scrub * close_ * .7);
  }
  // woods keep to the gullies and the feet of the hills
  float wood = smoothstep(.02, .3, hollow * 1.15 + (a.y - .5) * 1.3 + (b.y - .5) * .7 - .06 + smoothstep(1000., 600., P.y) * .12) * smoothstep(1.7, 1.1, slope);
  // fields where it is flat
  float flat_ = smoothstep(.15, .06, slope + (b.w - .5) * .05) * smoothstep(860., 760., P.y);
  wood *= 1. - flat_ * .82;
  vec4 f = texture(uField, p / 1750.);
  vec3 crop = f.x < .42 ? vec3(.105, .2, .026) : f.x < .72 ? vec3(.066, .135, .02) : f.x < .88 ? vec3(.15, .16, .045) : vec3(.1, .072, .045);
  crop = mix(vec3(.082, .14, .026), crop * (.8 + .4 * f.y), 1. - smoothstep(6000., 26000., D));
  crop *= mix(1., f.w * .55 + .45, 1. - smoothstep(2500., 9000., D));
  vec3 col = mix(grass, crop, flat_);

  vec3 M = normalize(N + vec3(d.x - .5, 0, d.y - .5) * .7 * grain + vec3(c.x - .5, 0, c.y - .5) * .5);
  float leaf = 1.;
  if (wood > 0.) {
    vec4 w1 = texture(uWood, p / 176.), w2 = texture(uWood, mat2(.8, .6, -.6, .8) * p / 291.);
    vec4 w = w2.z > w1.z * 1.12 ? w2 : w1;
    float has = smoothstep(.0, .22, wood * 1.25 - (1. - w.z) * .42);
    vec3 crown = mix(vec3(.02, .042, .01), vec3(.05, .083, .018), w.w * .8 + (b.x - .5));
    crown *= mix(.35, 1.15, smoothstep(0., .55, w.z));
    col = mix(col, crown, has);
    M = normalize(M + vec3(w.x * 2. - 1., 0, w.y * 2. - 1.) * .95 * has);
    ao *= mix(1., .55 + .45 * smoothstep(0., .5, w.z), has);
  }
  if (rock > 0.) {
    vec2 w = pow(abs(N.xz) + .01, vec2(5.));
    w /= w.x + w.y;
    float lift = (a.x - .5) * 50. + (b.y - .5) * 10.;
    float bands = texture(uNoise, vec2((P.y + lift) / 190., a.y * .3)).x * .6 + texture(uNoise, vec2((P.y + lift) / 47., b.x * .2 + .3)).w * .4;
    vec4 rough = face(vec2(36., 52.), vec2(0), lift, w), fluted = face(vec2(27., 210.), vec2(.2, .6), 0., w), fine_ = face(vec2(8., 10.), vec2(.7, .1), 0., w);
    vec3 stone = mix(vec3(.015, .0145, .0145), vec3(.036, .031, .026), smoothstep(.25, .8, bands * .7 + rough.x * .45 - .1));
    stone *= .72 + .36 * rough.z + (fine_.w - .5) * .8 * grain;
    stone = mix(stone, vec3(.012, .012, .012), smoothstep(.45, .85, fluted.w) * .5); // where water runs down
    stone = mix(stone, vec3(.046, .073, .019), smoothstep(.42, .72, c.y * .6 + rough.y * .4 + (1.5 - slope) * .3) * .8); // moss and grass in the cracks
    col = mix(col, stone, rock);
    leaf -= rock;
    ao *= mix(1., .62 + .6 * rough.z, rock);
    vec2 t = normalize(vec2(-N.z, N.x) + 1e-4);
    M = normalize(M + (vec3(t.x, 0, t.y) * (fluted.x - .5) * 2.3 + vec3(0, (rough.y - .5) * 1.8 + (fine_.x - .5) * .8 * grain, 0) + N * .2) * rock);
  }

  float lit = hills(P) * clouds(P);
  float nl = max(dot(M, uSunDir), 0.);
  vec3 sun = uSun * lit;
  vec3 sideways = mix(away, near, dot(M.xz, normalize(uSunDir.xz + 1e-4)) * .5 + .5);
  vec3 amb = (mix(low * .55 + grass * up * .6, up, M.y * .5 + .5) * .8 + sideways * .35 * (1. - M.y * .5)) * 3.1416 * ao;
  o.rgb = col * (sun * nl + amb);
  o.rgb += col * sun * leaf * (.55 * pow(max(dot(-V, uSunDir), 0.), 4.) + .07) * ao; // light through leaves
  vec3 H = normalize(V + uSunDir);
  float shine = pow(1. - max(dot(M, V), 0.), 5.);
  o.rgb += sun * nl * (uWet * .16 + rock * .02) * pow(max(dot(M, H), 0.), 24.);
  o.rgb += sideways * shine * (.03 + .1 * uWet) * ao;

  float wet = texture(uWater, p / (CELL * NEAR) + .5).r * (1. - out_);
  if (wet > .01) {
    float s = smoothstep(.42, .58, wet + (c.w - .5) * .1);
    float calm = 1. / (1. + D / 1400.);
    vec2 rip = (texture(uNoise, p / 130. + uTime * .012).xy + texture(uNoise, p.yx / 47. - uTime * .02).xy - 1.) * .06 * calm;
    float wind = texture(uNoise, p / vec2(3100., 1700.) + uTime * .002).x;
    vec3 W = normalize(vec3(rip.x, 1, rip.y) * vec3(1. + uWet, 1, 1. + uWet)), R = reflect(-V, W);
    R = normalize(R + vec3(0, (1. - calm) * .1 * smoothstep(.35, .65, wind), 0));
    R.y = abs(R.y) + .004;
    float F = .02 + .98 * pow(1. - max(dot(W, V), 0.), 5.);
    // the hills on the far shore
    float seen = 1.;
    for (float t = 60.; t < 6000.; t *= 1.75) if (region(p + R.xz * t) > P.y + R.y * t + 2.) { seen = clamp(t / 6000., 0., 1.) * .3; break; }
    vec3 deep = vec3(.05, .055, .03) * (sun * max(uSunDir.y, 0.) + up * 3.1416);
    vec3 glint = uSun * lit * pow(max(dot(R, uSunDir), 0.), 700.) * 60.;
    vec3 mirror = mix(vec3(.02, .04, .015) * (up * 3.1416 + sun * .3), sky(R), seen);
    o.rgb = mix(o.rgb, mix(deep, mirror, F) + glint * seen, s);
  }

  if (uNight > 0.) {
    // the lamps of the towns
    float many = 0.;
    for (int i = 0; i < 24; i++) {
      vec2 r = (p - uTowns[i].xy) / uTowns[i].z;
      many += uTowns[i].w * exp(-dot(r, r) * 1.6);
    }
    many *= smoothstep(.5, .1, slope) * (1. - wet) * (.3 + 1.4 * a.x * a.x);
    if (many > .004) {
      // one lamp to a square, and squares never smaller than a few pixels, so that the lamps stay round
      float foot = max(length(dx), length(dy)), cell = 30. * exp2(ceil(log2(max(foot * 2.5 / 30., 1.))));
      vec2 g = p / cell, id = floor(g), u = fract(g) - .5;
      float r = hash1(id), on = step(1. - clamp(many * cell / 34., 0., .93), r);
      vec2 at = vec2(hash1(id + 7.), hash1(id + 13.)) - .5;
      vec2 px = inverse(mat2(dx, dy) / cell + mat2(1e-6, 0, 0, 1e-6)) * (u - at * .5);
      float dot_ = exp(-dot(px, px) * .9);
      vec3 lamp = mix(vec3(1., .52, .2), vec3(1., .86, .66), step(.6, hash1(id + 3.)));
      o.rgb += uNight * lamp * (on * dot_ * (.16 + r * r * r) * .085 + many * .0026);
    }
    vec3 F = uFire.xyz - P;
    float d2 = dot(F, F);
    o.rgb += col * vec3(1., .36, .08) * uFire.w * 190. / (d2 + 160.) * (max(dot(M, F / sqrt(d2)), 0.) * .8 + .2);
  }
  o.a = 1.;
}
