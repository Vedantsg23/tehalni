uvec2 mixbits(uvec2 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * 1664525u;
  v.y += v.x * 1664525u;
  v ^= v >> 16u;
  v.x += v.y * 1664525u;
  v.y += v.x * 1664525u;
  return v ^ (v >> 16u);
}
vec2 hash2(ivec2 p) { return vec2(mixbits(uvec2(p + 40000)) >> 8u) / 16777216.; }
