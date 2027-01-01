// is the sun up there? Hills and clouds may stand in its way
uniform sampler2D uShade, uShadeLocal, uNoise;
uniform vec4 uLocal;   // the box with the finer shadows
uniform vec3 uSunDir;
uniform vec4 uClouds;  // how much of the sky they cover, how high they are, where they have drifted to
float hills(vec3 P) {
  vec2 d = abs(P.xz - uLocal.xy);
  vec2 s = max(d.x, d.y) < uLocal.z * .985 ? texture(uShadeLocal, (P.xz - uLocal.xy) / (2. * uLocal.z) + .5).xy : texture(uShade, P.xz / 81920. + .5).xy;
  float soft = 3. + s.y * .012;
  return smoothstep(-soft, soft, P.y - s.x);
}
float cloudAt(vec2 p) {
  vec4 a = texture(uNoise, (p + uClouds.zw) / 21000.), b = texture(uNoise, (p + uClouds.zw * 1.3) / 5200.);
  return smoothstep(.62 - uClouds.x * .5, .86 - uClouds.x * .5, a.x * .72 + b.z * .34);
}
float clouds(vec3 P) {
  if (uClouds.x <= 0.) return 1.;
  vec2 p = P.xz + uSunDir.xz * (uClouds.y - P.y) / max(uSunDir.y, .08);
  vec2 d = P.xz - uLocal.xy; // the fort you stand on keeps the sun
  return 1. - .86 * cloudAt(p) * smoothstep(4e5, 6e6, dot(d, d));
}
