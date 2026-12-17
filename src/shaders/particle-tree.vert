// OWNER: agent-a
// Gather aScatter into the tree position. Shot progress arrives as uniforms.

attribute vec3 aScatter;
attribute vec3 aColor;
attribute float aSize;
attribute float aPhase;
attribute float aDetail;

uniform float uFormation;
uniform float uReveal;
uniform float uTime;
uniform float uPointScale;
uniform float uPixelRatio;
uniform float uIntensity;

varying vec3 vColor;
varying float vAlpha;

void main() {
  float formation = clamp(uFormation, 0.0, 1.0);
  float reveal = clamp(uReveal, 0.0, 1.0);
  float gather = 1.0 - pow(1.0 - formation, 1.85);
  vec3 pos = mix(aScatter, position, gather);
  pos.x += sin(uTime * 0.65 + aPhase * 6.2831853) * 0.01 * gather;
  pos.y += cos(uTime * 0.52 + aPhase * 4.3) * 0.007 * gather;
  pos.z += sin(uTime * 0.48 + aPhase * 3.4) * 0.01 * gather;

  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPosition;

  float twinkle = 0.86 + 0.14 * sin(uTime * 1.65 + aPhase * 6.2831853);
  float fade = smoothstep(0.0, 0.14, formation);
  float detailFade = mix(1.0 - aDetail, 1.0, reveal);
  vAlpha = fade * detailFade * twinkle * uIntensity;
  vColor = aColor;

  float dist = max(-mvPosition.z, 0.35);
  float sized = aSize * uPointScale * (0.45 + 0.55 * gather) * twinkle;
  gl_PointSize = clamp(sized * uPixelRatio * 40.0 / dist, 0.0, 16.0);
}
