// OWNER: agent-b
varying vec3 vColor;
varying float vFade;

void main() {
  if (vFade < 0.01) discard;
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = dot(p, p);
  if (r > 1.0) discard;
  float alpha = (1.0 - smoothstep(0.0, 1.0, r)) * vFade;
  gl_FragColor = vec4(vColor * (0.75 + 0.7 * vFade), alpha);
}
