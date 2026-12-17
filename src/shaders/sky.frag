varying vec3 vDir;

void main() {
  vec3 dir = normalize(vDir);
  float height = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 top = vec3(0.015, 0.025, 0.06);
  vec3 mid = vec3(0.05, 0.075, 0.14);
  vec3 horizon = vec3(0.1, 0.12, 0.17);
  vec3 color = mix(horizon, mid, smoothstep(0.0, 0.42, height));
  color = mix(color, top, smoothstep(0.38, 1.0, height));
  float veil = sin(dir.x * 3.0 + dir.z * 2.2) * sin(dir.y * 4.0 + 0.6);
  color += vec3(0.025, 0.035, 0.07) * smoothstep(0.0, 1.0, veil) * 0.4;
  float ground = smoothstep(0.08, -0.4, dir.y);
  color += vec3(0.09, 0.055, 0.02) * ground * 0.28;
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
