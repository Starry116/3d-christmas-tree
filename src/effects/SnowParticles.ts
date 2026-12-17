import * as THREE from 'three';
import snowFrag from '../shaders/snow.frag?raw';
import snowVert from '../shaders/snow.vert?raw';
import { SNOW_SPAN, type ParticleBuffers } from '../objects/layout';

export class SnowParticles {
  readonly points: THREE.Points;
  private readonly uniforms = {
    uTime: { value: 0 },
    uMotion: { value: 1 },
    uPixelRatio: { value: 1 },
    uSpan: { value: SNOW_SPAN },
  };
  private readonly max: number;

  constructor(data: ParticleBuffers) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(data.sizes, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(data.phases, 1));
    geometry.setAttribute('aSpeed', new THREE.BufferAttribute(data.style, 1));
    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: snowVert,
      fragmentShader: snowFrag,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.NormalBlending,
      toneMapped: false,
    });
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 1;
    this.max = data.count;
    this.setCount(data.count);
  }

  setCount(count: number): void {
    this.points.geometry.setDrawRange(0, Math.max(0, Math.min(this.max, count | 0)));
  }

  setTime(time: number): void {
    this.uniforms.uTime.value = time;
  }

  setMotion(motion: number): void {
    this.uniforms.uMotion.value = motion;
  }

  setPixelRatio(pixelRatio: number): void {
    this.uniforms.uPixelRatio.value = pixelRatio;
  }

  dispose(): void {
    this.points.geometry.dispose();
    (this.points.material as THREE.Material).dispose();
  }
}
