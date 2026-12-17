// OWNER: agent-a
// Soft point sprite. Additive energy, no texture sample.

varying vec3 vColor;
varying float vAlpha;

void main() {
  if (vAlpha <= 0.001) discard;
  vec2 centered = gl_PointCoord - vec2(0.5);
  float dist = length(centered);
  if (dist > 0.5) discard;
  float falloff = smoothstep(0.5, 0.02, dist);
  float energy = falloff * falloff * vAlpha;
  gl_FragColor = vec4(vColor * energy, energy);
  #include <colorspace_fragment>
}
