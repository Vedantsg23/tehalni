uniform sampler2D uSky;
vec2 skyUv(vec3 d) {
  float alt = asin(clamp(d.y, -1., 1.));
  return vec2(atan(d.x, -d.z) / 6.2831853 + .5, clamp(.5 + .5 * sign(alt) * sqrt(abs(alt) / 1.5707963), .004, .996));
}
vec3 sky(vec3 d) { return textureLod(uSky, skyUv(d), 0.).rgb; }
