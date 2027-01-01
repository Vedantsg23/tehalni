// light on things that are not the land itself
#include light
uniform vec3 uEye, uSun;
uniform vec4 uFire;
vec3 shine(vec3 P, vec3 N, vec3 col, float ao, float leaf, vec3 up, vec3 near, vec3 away, vec3 low) {
  vec3 V = normalize(uEye - P);
  vec3 sun = uSun * hills(P + vec3(0, 3, 0)) * clouds(P);
  vec3 side = mix(away, near, dot(N.xz, normalize(uSunDir.xz + 1e-4)) * .5 + .5);
  vec3 amb = (mix(low * .7, up, N.y * .5 + .5) * .8 + side * .35) * 3.1416 * ao;
  vec3 o = col * (sun * mix(max(dot(N, uSunDir), 0.), max(dot(N, uSunDir) * .6 + .4, 0.), leaf) + amb);
  o += col * sun * leaf * .8 * pow(max(dot(-V, uSunDir), 0.), 3.) * ao;
  vec3 F = uFire.xyz - P;
  float d2 = dot(F, F);
  return o + col * vec3(1., .36, .08) * uFire.w * 190. / (d2 + 160.) * (max(dot(N, F / sqrt(d2)), 0.) * .8 + .2);
}
