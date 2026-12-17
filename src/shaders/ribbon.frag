// OWNER: agent-a
// Red band with gold edges. uDraw reveals from the top downward.

varying float vAlong;
varying float vAcross;

uniform float uDraw;
uniform float uTime;
uniform float uGlow;
uniform vec3 uRed;
uniform vec3 uGold;

void main() {
  if (uDraw <= 0.0001) discard;
  float shown = 1.0 - smoothstep(uDraw, uDraw + 0.02, vAlong);
  if (shown <= 0.001) discard;
  float edge = smoothstep(0.22, 0.92, abs(vAcross));
  float sheen = smoothstep(0.42, 0.0, abs(vAcross));
  vec3 color = mix(uRed, uGold, edge);
  color += uGold * sheen * (0.1 + 0.32 * uGlow);
  float flow = 0.88 + 0.12 * sin(uTime * 0.65 - vAlong * 8.0);
  float aa = 1.0 - smoothstep(0.9, 1.0, abs(vAcross));
  float alpha = shown * aa;
  gl_FragColor = vec4(color * flow, alpha);
  #include <colorspace_fragment>
}
