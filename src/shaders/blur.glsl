in vec2 uv;
out vec4 o;
uniform sampler2D uFrom;
uniform float uUp;
void main() {
  vec2 e = 1. / vec2(textureSize(uFrom, 0));
  if (uUp > .5) {
    vec3 c = texture(uFrom, uv).rgb * 4.;
    for (int k = 0; k < 4; k++) {
      vec2 s = vec2(k < 2 ? -1. : 1., (k & 1) == 0 ? -1. : 1.);
      c += texture(uFrom, uv + s * e).rgb + texture(uFrom, uv + (k < 2 ? vec2(s.y, 0) : vec2(0, s.y)) * e).rgb * 2.;
    }
    o = vec4(c / 16., 1);
  } else {
    vec3 c = texture(uFrom, uv).rgb * 4.;
    c += texture(uFrom, uv + e * vec2(1, 1)).rgb + texture(uFrom, uv + e * vec2(-1, 1)).rgb + texture(uFrom, uv + e * vec2(1, -1)).rgb + texture(uFrom, uv - e).rgb;
    o = vec4(c / 8., 1);
  }
}
