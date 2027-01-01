// Below which height does a place lie in the shadow of the hills? And how far away is the hill that throws it?
// Looking 1, 2, 4, 8 ... steps towards the sun finds the answer for the whole map in ten passes.
in vec2 uv;
out vec4 o;
uniform sampler2D uFrom;
uniform vec4 uStep; // how far to look, as a part of the map; how much a shadow sinks on the way; metres
#ifdef FIRST
#include land
uniform vec4 uBox;
uniform vec3 uSunDir;
uniform sampler2D uShadeFar;
void main() {
  vec2 p = uBox.xy + (uv * 2. - 1.) * uBox.z;
#ifdef LOCAL
  vec2 far = texture(uShadeFar, p / 81920. + .5).xy;
  float h = height(p) - 1.5;
  o = h > far.x ? vec4(h, 0, 0, 1) : vec4(far, 0, 1);
#else
  o = vec4(region(p) - 12., 0, 0, 1);
#endif
}
#else
void main() {
  vec2 me = texture(uFrom, uv).xy, q = uv + uStep.xy;
  vec2 up = q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1. ? vec2(-1e4, 0) : texture(uFrom, q).xy - vec2(uStep.z, 0);
  o = up.x > me.x ? vec4(up.x, up.y + uStep.w, 0, 1) : vec4(me, 0, 1);
}
#endif
