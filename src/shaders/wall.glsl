in vec3 P, N;
in vec2 face;
flat in vec3 up, near, away, low;
out vec4 o;
#include lamp
void main() {
  vec3 n = normalize(N);
  vec4 a = texture(uNoise, face / vec2(61., 23.)), b = texture(uNoise, face / vec2(9., 7.));
  // courses of dressed stone, dark with rain and green on top
  float row = abs(fract(face.y / .9) - .5), px = fwidth(face.y) / .9;
  vec3 c = mix(vec3(.03, .027, .023), vec3(.085, .072, .056), clamp(a.x * .9 + b.w * .5 - .2, 0., 1.));
  c *= mix(1., .72, smoothstep(.36, .48, row) * clamp(1. - px * 2., 0., 1.));
  c = mix(c, vec3(.03, .029, .027), smoothstep(.52, .75, texture(uNoise, vec2(face.x / 15., face.y / 160.)).w) * .55);
  c = mix(c, vec3(.055, .085, .024), clamp(smoothstep(.5, .75, a.y) * .55 + n.y * n.y * .8, 0., 1.));
  o = vec4(shine(P, n, c, mix(.55, 1., smoothstep(-2., 4., face.y)), 0., up, near, away, low), 1);
}
