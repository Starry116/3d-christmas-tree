attribute float aSize;
attribute float aPhase;
attribute float aSpeed;

uniform float uTime;
uniform float uMotion;
uniform float uPixelRatio;
uniform float uSpan;

varying float vAlpha;
varying float vShade;

void main() {
  float span = max(uSpan, 0.001);
  float y = mod(position.y - uTime * aSpeed * uMotion, span);
  float x = position.x + sin(uTime * 0.22 * uMotion + aPhase) * 0.42;
  float z = position.z + cos(uTime * 0.18 * uMotion + aPhase) * 0.28;
  vec4 mvPosition = modelViewMatrix * vec4(x, y, z, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  gl_PointSize = clamp(aSize * uPixelRatio * (8.0 / max(0.25, -mvPosition.z)), 1.0, 7.0);
  vAlpha = 0.28 + 0.22 * sin(uTime * 1.1 + aPhase);
  vShade = clamp((-mvPosition.z - 2.0) / 14.0, 0.35, 1.0);
}
