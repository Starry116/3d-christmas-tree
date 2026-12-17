import * as THREE from 'three';
import particleFrag from '../shaders/particle.frag?raw';
import particleVert from '../shaders/particle.vert?raw';
import type { ParticleBuffers } from './layout';

export interface ParticleUniformSet {
  [uniform: string]: THREE.IUniform;
  uTime: { value: number };
  uMotion: { value: number };
  uPixelRatio: { value: number };
  uSizeScale: { value: number };
  uKind: { value: number };
}

function createMaterial(kind: number, blending: THREE.Blending): {
  material: THREE.ShaderMaterial;
  uniforms: ParticleUniformSet;
} {
  const uniforms: ParticleUniformSet = {
    uTime: { value: 0 },
    uMotion: { value: 1 },
    uPixelRatio: { value: 1 },
    uSizeScale: { value: 1 },
    uKind: { value: kind },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: particleVert,
    fragmentShader: particleFrag,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending,
    toneMapped: false,
  });
  return { material, uniforms };
}

export class ParticleTree {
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
    const created = createMaterial(0, THREE.NormalBlending);
    this.uniforms = created.uniforms;
    this.points = new THREE.Points(geometry, created.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 2;
    this.max = data.count;
    this.setCount(data.count);
  }

  setCount(count: number): void {
    const next = Math.max(0, Math.min(this.max, count | 0));
    this.points.geometry.setDrawRange(0, next);
    const scale = Math.sqrt(this.max / Math.max(1, next));
    this.uniforms.uSizeScale.value = Math.min(1.2, Math.max(1, scale));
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

export { createMaterial as createParticleMaterial };
