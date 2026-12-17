import * as THREE from 'three';
import type { ParticleBuffers } from './layout';
import { createParticleMaterial, type ParticleUniformSet } from './ParticleTree';

export class GoldenParticles {
  readonly points: THREE.Points;
  readonly uniforms: ParticleUniformSet;
  private readonly max: number;

  constructor(data: ParticleBuffers) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
    geometry.setAttribute('aColor', new THREE.BufferAttribute(data.colors, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(data.sizes, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(data.phases, 1));
    geometry.setAttribute('aStyle', new THREE.BufferAttribute(data.style, 1));
    geometry.computeBoundingSphere();
    const created = createParticleMaterial(1, THREE.AdditiveBlending);
    this.uniforms = created.uniforms;
    this.points = new THREE.Points(geometry, created.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 3;
    this.max = data.count;
    this.setCount(data.count);
  }

  setCount(count: number): void {
    const next = Math.max(0, Math.min(this.max, count | 0));
    this.points.geometry.setDrawRange(0, next);
    this.uniforms.uSizeScale.value = 1;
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
