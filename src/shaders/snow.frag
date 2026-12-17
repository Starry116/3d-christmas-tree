varying float vAlpha;
varying float vShade;

void main() {
  vec2 point = gl_PointCoord - vec2(0.5);
  float dist = length(point);
  if (dist > 0.5) discard;
  float alpha = smoothstep(0.5, 0.08, dist) * vAlpha * vShade;
  gl_FragColor = vec4(vec3(0.93, 0.96, 1.0), alpha);
  #include <colorspace_fragment>
}
