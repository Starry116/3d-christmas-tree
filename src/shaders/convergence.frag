// OWNER: agent-b
uniform float uIntensity;
uniform float uGlow;
uniform vec3 uWarm;
uniform vec3 uCool;
varying vec2 vUv;

void main() {
  vec2 p = (vUv - 0.5) * vec2(1.0, 1.0);
  float r = length(p);
  float core = exp(-r * r * 10.5);
  float halo = exp(-r * 3.4) * 0.38;
  float flareH = exp(-abs(p.y) * 22.0) * exp(-abs(p.x) * 1.7);
  float flareV = exp(-abs(p.x) * 22.0) * exp(-abs(p.y) * 1.7);
  float flare = (flareH + flareV) * 0.28;
  float alpha = clamp((core + halo + flare) * uIntensity * uGlow, 0.0, 0.68);
  vec3 color = mix(uWarm, uCool, core);
  gl_FragColor = vec4(color * alpha, alpha);
}
