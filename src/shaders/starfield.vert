attribute float aSize;
attribute float aPhase;
attribute float aSpeed;
attribute vec3 aColor;

uniform float uTime;
uniform float uMotion;
uniform float uPixelRatio;

varying vec3 vColor;
varying float vAlpha;

void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  gl_PointSize = clamp(aSize * uPixelRatio * (28.0 / max(0.25, -mvPosition.z)), 1.0, 5.5);
  float twinkle = 0.35 + 0.65 * abs(sin(uTime * aSpeed * max(uMotion, 0.2) + aPhase));
  vAlpha = twinkle;
  vColor = aColor;
}
