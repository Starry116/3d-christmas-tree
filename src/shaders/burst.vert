attribute vec3 aVelocity;
attribute float aLife;
attribute float aSize;
attribute vec3 aColor;

uniform float uTime;
uniform float uStart;
uniform float uPixelRatio;

varying vec3 vColor;
varying float vAlpha;

void main() {
  float age = uTime - uStart;
  float life = max(aLife, 0.001);
  float t = max(age, 0.0);
  vec3 pos = position + aVelocity * t;
  pos.y -= 0.9 * t * t;
  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
  float lifeT = clamp(t / life, 0.0, 1.0);
  vAlpha = age < 0.0 || age > life ? 0.0 : (1.0 - lifeT);
  vColor = aColor;
  gl_PointSize = vAlpha <= 0.0
    ? 0.0
    : clamp(aSize * uPixelRatio * (210.0 / max(0.25, -mvPosition.z)) * (1.0 - lifeT * 0.35), 0.0, 42.0);
  gl_Position = vAlpha <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mvPosition;
}
