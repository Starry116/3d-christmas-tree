attribute float aSize;
attribute float aPhase;
attribute float aStyle;
attribute vec3 aColor;

uniform float uTime;
uniform float uMotion;
uniform float uPixelRatio;
uniform float uSizeScale;
uniform float uKind;

varying vec3 vColor;
varying float vAlpha;
varying float vStyle;

void main() {
  vec3 pos = position;
  if (uKind < 0.5) {
    float motion = clamp(uMotion, 0.0, 1.0);
    float breath = 1.0 + sin(uTime * 0.9 + aPhase) * 0.02 * motion;
    float sway = sin(uTime * 0.32 * motion + position.y * 0.55) * 0.015 * motion;
    pos.xz *= breath;
    pos.x += sway;
    pos.y *= 1.0 + sin(uTime * 0.9) * 0.008 * motion;
  } else {
    float radius = max(0.001, length(position.xz));
    float ang = aPhase + uTime * aStyle * uMotion;
    float y = position.y + sin(uTime * 0.65 + aPhase) * 0.07 * uMotion;
    pos = vec3(cos(ang) * radius, y, sin(ang) * radius);
  }

  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  float depth = max(0.25, -mvPosition.z);
  float sparkle = uKind < 0.5 ? mix(1.0, 1.45, aStyle) : 1.0;
  gl_PointSize = clamp(aSize * sparkle * uSizeScale * uPixelRatio * (12.0 / depth), 1.4, 13.0);
  vColor = aColor;
  float twinkleSpeed = (uKind < 0.5 && aStyle > 0.5) ? 3.4 : 1.5;
  vAlpha = 0.8 + 0.2 * sin(uTime * twinkleSpeed + aPhase);
  vStyle = aStyle;
}
