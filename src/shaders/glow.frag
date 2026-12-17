varying vec2 vUv;

uniform vec3 uColor;
uniform float uAlpha;
uniform float uPower;

void main() {
  vec2 point = vUv * 2.0 - 1.0;
  float dist = length(point);
  float falloff = pow(smoothstep(1.0, 0.0, dist), max(uPower, 0.2));
  gl_FragColor = vec4(uColor, falloff * uAlpha);
  #include <colorspace_fragment>
}
