// OWNER: agent-a
// Ribbon width is baked into position. along 0 is the top of the tree.

attribute float aAlong;
attribute float aAcross;

varying float vAlong;
varying float vAcross;

void main() {
  vAlong = aAlong;
  vAcross = aAcross;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
