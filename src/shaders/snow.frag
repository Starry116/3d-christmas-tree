// OWNER: agent-b
uniform vec3 uSilver;
uniform vec3 uChampagne;
varying float vAlpha;
varying float vPhase;

void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = dot(p, p);
  if (r > 1.0) discard;
  float soft = 1.0 - smoothstep(0.05, 1.0, r);
  vec3 color = mix(uSilver, uChampagne, vPhase);
  float alpha = soft * vAlpha;
  gl_FragColor = vec4(color, alpha);
}
