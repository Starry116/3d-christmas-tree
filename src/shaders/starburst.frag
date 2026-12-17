// OWNER: agent-b
uniform float uVisibility;
uniform float uTime;
uniform float uGlow;
varying vec3 vColor;
varying float vSeed;
varying float vEnd;

void main() {
  float spark = 0.78 + 0.22 * sin(uTime * 7.0 + vSeed * 18.0 + vEnd * 8.0);
  float alpha = uVisibility * spark * (0.32 + 0.68 * vEnd);
  if (alpha < 0.01) discard;
  vec3 color = vColor * uGlow;
  gl_FragColor = vec4(color * alpha, alpha);
}
