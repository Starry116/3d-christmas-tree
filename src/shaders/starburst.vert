// OWNER: agent-b
uniform float uExpand;
uniform float uCurl;
uniform float uWidth;
uniform float uHalfW;
uniform float uHalfH;
uniform vec3 uOrigin;
attribute vec3 aDir;
attribute float aReach;
attribute float aArm;
attribute float aSeed;
attribute float aEnd;
attribute float aSide;
attribute vec3 aColor;
varying vec3 vColor;
varying float vSeed;
varying float vEnd;

void main() {
  vColor = aColor;
  vSeed = aSeed;
  vEnd = aEnd;
  float armAngle = aArm * 2.09439516 + aSeed * 0.4 + uCurl * (1.35 + aSeed * 1.6);
  float armRad = mix(0.14, 0.52, aSeed);
  vec3 arm = vec3(cos(armAngle) * uHalfW * armRad, sin(armAngle) * uHalfH * armRad * 0.78, 0.0);
  vec3 radial = vec3(aDir.x * uHalfW, aDir.y * uHalfH, aDir.z * 0.4) * aReach * uExpand;
  vec3 outerCenter = mix(radial, arm, uCurl);
  vec3 innerCenter = mix(radial * 0.06, arm * 0.62, uCurl);
  vec3 center = mix(innerCenter, outerCenter, aEnd);
  vec2 tangent = outerCenter.xy - innerCenter.xy;
  float span = length(tangent);
  vec2 normal = span > 0.0001 ? vec2(-tangent.y, tangent.x) / span : vec2(0.0, 1.0);
  center.xy += normal * aSide * uWidth;
  vec4 mvPosition = modelViewMatrix * vec4(center + uOrigin + position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
}
