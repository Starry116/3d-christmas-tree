varying vec3 vColor;
varying float vAlpha;

void main() {
  vec2 point = gl_PointCoord - vec2(0.5);
  float dist = length(point);
  if (dist > 0.5) discard;
  float alpha = smoothstep(0.5, 0.0, dist) * vAlpha;
  gl_FragColor = vec4(vColor, alpha);
  #include <colorspace_fragment>
}
