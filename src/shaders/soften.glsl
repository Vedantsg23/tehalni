// evens out the grain in the mist, but not across the edge of a hill
in vec2 uv;
out vec4 o;
uniform sampler2D uFrom, uDepth;
uniform vec2 uPlanes;
float far(float z) { return uPlanes.x * uPlanes.y / (uPlanes.y - z * (uPlanes.y - uPlanes.x)); }
void main() {
  ivec2 i = ivec2(gl_FragCoord.xy), m = textureSize(uFrom, 0) - 1;
  vec2 s = 1. / vec2(m + 1);
  float me = far(textureLod(uDepth, uv, 0.).r), sum = 0.;
  vec4 c = vec4(0);
  for (int y = -1; y < 3; y++) for (int x = -1; x < 3; x++) {
    ivec2 at = clamp(i + ivec2(x, y), ivec2(0), m);
    float w = 1. / (.04 + abs(far(textureLod(uDepth, (vec2(at) + .5) * s, 0.).r) - me) / me);
    c += texelFetch(uFrom, at, 0) * w;
    sum += w;
  }
  o = c / sum;
}
