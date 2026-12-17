// OWNER: agent-b
attribute float aSize;
attribute float aSlot;
attribute float aEnabled;
attribute vec3 aColor;
uniform float uScale;
uniform float uAge0;
uniform float uAge1;
uniform float uLife0;
uniform float uLife1;
uniform float uLive0;
uniform float uLive1;
varying vec3 vColor;
varying float vFade;

void main() {
  float slot = step(0.5, aSlot);
  float age = mix(uAge0, uAge1, slot);
  float life = max(mix(uLife0, uLife1, slot), 0.001);
  float live = mix(uLive0, uLive1, slot);
  float lifeT = clamp(age / life, 0.0, 1.0);
  vFade = aEnabled * live * pow(1.0 - lifeT, 0.45);
  vColor = aColor;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = clamp(aSize * uScale * (0.65 + 0.35 * vFade) * (160.0 / max(-mvPosition.z, 0.2)), 0.0, 9.0);
  gl_Position = projectionMatrix * mvPosition;
}
