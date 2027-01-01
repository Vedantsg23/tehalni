// the last step: looks for edges that still have steps in them and blurs along them (after Timothy Lottes' FXAA)
in vec2 uv;
out vec4 o;
uniform sampler2D uFrom;
float luma(vec3 c) { return dot(c, vec3(.299, .587, .114)); }
void main() {
  vec2 px = 1. / vec2(textureSize(uFrom, 0));
  vec3 m = texture(uFrom, uv).rgb;
  float nw = luma(texture(uFrom, uv + vec2(-.5, -.5) * px).rgb), ne = luma(texture(uFrom, uv + vec2(.5, -.5) * px).rgb);
  float sw = luma(texture(uFrom, uv + vec2(-.5, .5) * px).rgb), se = luma(texture(uFrom, uv + vec2(.5, .5) * px).rgb), l = luma(m);
  float lo = min(l, min(min(nw, ne), min(sw, se))), hi = max(l, max(max(nw, ne), max(sw, se)));
  if (hi - lo < max(.03, hi * .09)) { o = vec4(m, 1); return; }
  vec2 d = vec2((sw + se) - (nw + ne), (nw + sw) - (ne + se));
  float least = max((nw + ne + sw + se) * .03, .008);
  d = clamp(d / (min(abs(d.x), abs(d.y)) + least), -8., 8.) * px;
  vec3 a = .5 * (texture(uFrom, uv - d / 6.).rgb + texture(uFrom, uv + d / 6.).rgb);
  vec3 b = a * .5 + .25 * (texture(uFrom, uv - d * .5).rgb + texture(uFrom, uv + d * .5).rgb);
  float q = luma(b);
  o = vec4(q < lo || q > hi ? a : b, 1);
}
