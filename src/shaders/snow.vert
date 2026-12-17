// OWNER: agent-b
attribute float aSize;
attribute float aPhase;
uniform float uScale;
uniform float uAlpha;
varying float vAlpha;
varying float vPhase;

void main() {
  vPhase = aPhase;
  vAlpha = uAlpha;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = clamp(aSize * uScale * (70.0 / max(-mvPosition.z, 0.2)), 1.0, 8.0);
  gl_Position = projectionMatrix * mvPosition;
}
