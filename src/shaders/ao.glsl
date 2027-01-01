// for the map of the region: how much sky each place sees, and whether it lies in a hollow
in vec2 uv;
out vec4 o;
uniform sampler2D uNear;
float h(ivec2 i) { return texelFetch(uNear, clamp(i, 0, 2047), 0).r; }
void main() {
  ivec2 i = ivec2(gl_FragCoord.xy) * 2 + 1;
  float me = h(i), open = 0.;
  for (int k = 0; k < 8; k++) {
    float a = 6.2831853 * (float(k) + .5) / 8., top = 0.;
    vec2 d = vec2(cos(a), sin(a));
    for (float r = 1.5; r < 60.; r *= 2.2) top = max(top, (h(i + ivec2(round(d * r))) - me) / (r * 40.));
    open += 1. - top / sqrt(1. + top * top);
  }
  float ring = 0.;
  for (int k = 0; k < 8; k++) {
    float a = 6.2831853 * float(k) / 8.;
    vec2 d = vec2(cos(a), sin(a));
    ring += h(i + ivec2(round(d * 3.))) * .5 + h(i + ivec2(round(d * 8.))) * .5;
  }
  o = vec4(open / 8., clamp((ring / 8. - me) / 90. + .5, 0., 1.), 0, 1);
}
