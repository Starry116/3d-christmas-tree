varying vec3 vColor;
varying float vAlpha;
varying float vStyle;

uniform float uKind;

void main() {
  vec2 point = gl_PointCoord - vec2(0.5);
  float dist = length(point);
  if (dist > 0.5) discard;

  float core = smoothstep(0.5, 0.0, dist);
  float edge = smoothstep(0.48, 0.12, dist);
  vec3 color = vColor;
  float alpha = edge * vAlpha;

  if (uKind < 0.5) {
    if (vStyle > 0.5) {
      color = min(vColor * 1.45, vec3(1.0, 0.9, 0.55));
      alpha = core * 0.9;
    } else {
      color = min(vColor * 1.25, vec3(0.22, 0.78, 0.36));
      alpha = mix(edge, core, 0.75) * 0.88;
    }
  } else {
    color = min(vColor * 1.15, vec3(1.0, 0.86, 0.45));
    alpha = core * 0.42 * vAlpha;
  }

  gl_FragColor = vec4(color, alpha);
}
