// OWNER: agent-a
// Gold star with a soft fresnel. Halo mode draws a radial glow.

varying vec3 vNormal;
varying vec3 vWorld;
varying vec2 vUv;

uniform float uTime;
uniform float uOpacity;
uniform float uHalo;
uniform float uGlow;
uniform vec3 uGold;
uniform vec3 uChampagne;

void main() {
  if (uOpacity <= 0.001) discard;
  if (uHalo > 0.5) {
    vec2 p = vUv * 2.0 - 1.0;
    float d = length(p);
    if (d > 1.0) discard;
    float aura = pow(1.0 - d, 1.7) * uOpacity;
    float shimmer = 0.92 + 0.08 * sin(uTime * 1.35);
    gl_FragColor = vec4(uChampagne * aura * shimmer * (0.65 + 0.35 * uGlow), aura);
  } else {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(cameraPosition - vWorld);
    float facing = abs(dot(normal, viewDir));
    float fresnel = pow(1.0 - clamp(facing, 0.0, 1.0), 1.55);
    vec3 lightDir = normalize(vec3(0.2, 0.92, 0.32));
    float shade = 0.42 + 0.58 * clamp(dot(normal, lightDir), 0.0, 1.0);
    float shimmer = 0.95 + 0.05 * sin(uTime * 1.5 + vWorld.y * 6.0);
    vec3 color = mix(uGold, uChampagne, fresnel * 0.7) * shade * shimmer;
    color += uChampagne * fresnel * (0.4 + 0.45 * uGlow);
    color += uGold * 0.18;
    gl_FragColor = vec4(color, uOpacity);
  }
  #include <colorspace_fragment>
}
