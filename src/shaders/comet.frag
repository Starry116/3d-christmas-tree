// OWNER: agent-b
uniform float uOpacity;
uniform float uTime;
uniform float uGlow;
varying float vAlong;
varying float vAcross;
varying vec3 vColor;

void main() {
  float edge = smoothstep(0.0, 0.48, vAcross) * smoothstep(1.0, 0.52, vAcross);
  edge = pow(max(edge, 0.0), 0.55);
  float along = clamp(vAlong, 0.0, 1.0);
  float body = 0.62 + 0.38 * pow(along, 0.75);
  float spark = 0.96 + 0.04 * sin(vAlong * 18.0 + uTime * 3.5);
  float alpha = edge * body * spark * uOpacity;
  vec3 color = vColor * (1.15 + along * along) * uGlow;
  gl_FragColor = vec4(color, alpha);
}
