in vec2 uv;
out vec4 o;
uniform sampler2D uFrom;
uniform float uExposure;
void main() {
  vec2 e = .5 / vec2(textureSize(uFrom, 0));
  vec3 c = (texture(uFrom, uv + e * vec2(-1, -1)).rgb + texture(uFrom, uv + e * vec2(1, -1)).rgb + texture(uFrom, uv + e * vec2(-1, 1)).rgb + texture(uFrom, uv + e).rgb) * .25;
  float l = max(c.r, max(c.g, c.b)) * uExposure;
  o = vec4(min(c * smoothstep(1.2, 3.5, l) * .06, 40.), 1);
}
