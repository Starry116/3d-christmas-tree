// OWNER: agent-b
uniform float uTime;
uniform float uGlow;
uniform vec3 uTeal;
uniform vec3 uCyan;
uniform vec3 uViolet;
uniform vec3 uGold;

varying vec2 vUv;

void main() {
  vec2 uv = vUv;
  float lift = smoothstep(0.02, 0.46, uv.y) * (1.0 - smoothstep(0.94, 1.0, uv.y));
  float flow = uTime * 0.22;
  float foldL = sin(uv.y * 7.2 + flow) * 0.05 + sin(uv.y * 16.0 - flow * 1.35) * 0.02;
  float foldR = sin(uv.y * 6.0 - flow * 0.8 + 1.5) * 0.055 + sin(uv.y * 14.0 + flow) * 0.02;
  float leftA = exp(-pow((uv.x - 0.08 - foldL) * 2.7, 2.0));
  float leftB = exp(-pow((uv.x - 0.2 - foldL * 1.2) * 3.8, 2.0));
  float rightA = exp(-pow((uv.x - 0.92 - foldR) * 2.7, 2.0));
  float rightB = exp(-pow((uv.x - 0.78 + foldR) * 3.8, 2.0));
  float vein = exp(-pow((uv.x - 0.46 - sin(uv.y * 9.0 + flow * 1.5) * 0.03) * 18.0, 2.0));
  float gutter = mix(0.28, 1.0, smoothstep(0.02, 0.2, abs(uv.x - 0.5)));
  vec3 color = uTeal * (leftA * 0.9 + leftB * 0.28) + uCyan * leftB * 0.55;
  color += uViolet * (rightA * 0.85 + rightB * 0.36);
  color += uGold * vein * 0.34 * lift;
  color *= lift * gutter * uGlow;
  float alpha = clamp(max(color.r, max(color.g, color.b)) * 1.35, 0.0, 0.8);
  gl_FragColor = vec4(color, alpha);
}
