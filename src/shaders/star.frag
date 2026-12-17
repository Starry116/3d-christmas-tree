varying vec3 vNormal;
varying vec3 vView;

uniform float uTime;
uniform float uMotion;

void main() {
  vec3 normal = normalize(vNormal);
  vec3 viewDir = normalize(vView);
  float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 1.7);
  float pulse = 0.9 + 0.1 * sin(uTime * 1.7) * clamp(uMotion, 0.0, 1.0);
  vec3 gold = vec3(1.0, 0.74, 0.22) * pulse;
  vec3 color = gold + vec3(1.0, 0.9, 0.55) * fresnel * 0.65;
  gl_FragColor = vec4(color, 1.0);
}
