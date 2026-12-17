// OWNER: agent-b
attribute float aAlong;
attribute float aAcross;
attribute vec3 aColor;
varying float vAlong;
varying float vAcross;
varying vec3 vColor;

void main() {
  vAlong = aAlong;
  vAcross = aAcross;
  vColor = aColor;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
