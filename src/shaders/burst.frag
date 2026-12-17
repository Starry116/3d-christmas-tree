varying vec3 vColor;
varying float vAlpha;

void main() {
  if (vAlpha <= 0.01) discard;
  vec2 point = gl_PointCoord - vec2(0.5);
  float dist = length(point);
  if (dist > 0.5) discard;
  float alpha = smoothstep(0.5, 0.0, dist) * vAlpha;
  gl_FragColor = vec4(vColor * 1.3, alpha);
  #include <colorspace_fragment>
}
