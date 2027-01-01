in vec3 P;
in vec3 card;
flat in vec4 tree;
flat in vec3 up, near, away, low;
out vec4 o;
#include lamp
void main() {
  vec4 a = texture(uNoise, card.xy * .055 + tree.xy * 7.), b = texture(uNoise, card.xy * .16 + tree.yz * 5.);
  float r = length(card.xy) + (a.z - .5) * .75 + (b.x - .5) * .3;
  if (r > .86) discard;
  float z = sqrt(max(1. - min(r * r, 1.), 0.));
  vec3 look = normalize(uEye - P), right = normalize(vec3(look.z, 0, -look.x)), top = cross(look, right);
  vec2 lump = vec2(a.x - .5, a.y - .5) * 1.6 + vec2(b.y - .5, b.x - .5) * .9;
  vec3 n = normalize(right * (card.x + lump.x) + top * (card.y + .25 + lump.y) + look * (z + .15));
  vec3 c = mix(vec3(.013, .029, .008), vec3(.036, .058, .014), clamp(tree.z * .8 + (b.z - .4) * .9, 0., 1.));
  float ao = clamp(.35 + .75 * smoothstep(-.9, .6, card.y + (a.z - .5) * .8), 0., 1.);
  o = vec4(shine(P, n, c, ao, .55, up, near, away, low), 1);
}
