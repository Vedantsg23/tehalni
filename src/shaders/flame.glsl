in vec2 at;
flat in vec2 fire;
out vec4 o;
uniform sampler2D uNoise;
uniform float uTime, uExposure;
void main() {
  float t = uTime * 1.1 + fire.y * 40.;
  vec2 q = at;
  float up = q.y * .5 + .5;
  q.x += (texture(uNoise, vec2(q.x * .12 + fire.y, q.y * .16 - t * .42)).x - .5) * 1.7 * up;
  q.x += (texture(uNoise, vec2(q.x * .3, q.y * .4 - t * .9)).y - .5) * .7 * up;
  float w = mix(.66, .1, pow(up, .75)) * smoothstep(0., .08, up);
  float body = (1. - smoothstep(w * .3, w, abs(q.x))) * step(abs(at.y), 1.);
  float lick = texture(uNoise, vec2(q.x * .35 + fire.y * 3., q.y * .3 - t * .7)).z;
  body *= smoothstep(up * .9 - .25, up * .9 + .2, lick + .12);
  vec3 c = mix(vec3(1., .13, .008), vec3(1., .47, .08), body * (1.1 - up * .8));
  float r = dot(at, at) / 2.25, halo = exp(-r * 5.) * max(0., 1. - r) * .2;
  o = vec4((c * body * 4.2 + vec3(1., .3, .05) * halo) * fire.x / uExposure, min(body * 1.4, 1.) * fire.x);
}
