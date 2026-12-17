import * as THREE from 'three';
import burstFrag from '../shaders/burst.frag?raw';
import burstVert from '../shaders/burst.vert?raw';

export class GiftExplosion {
  readonly points: THREE.Points;
  private readonly max: number;
  private readonly velocities: Float32Array;
  private readonly lives: Float32Array;
  private readonly colors: Float32Array;
  private readonly velocityAttr: THREE.BufferAttribute;
  private readonly lifeAttr: THREE.BufferAttribute;
  private readonly colorAttr: THREE.BufferAttribute;
  private readonly uniforms = {
    uTime: { value: 0 },
    uStart: { value: -10 },
    uPixelRatio: { value: 1 },
  };
  private hideAt = 0;

  constructor(maxCount: number) {
    this.max = maxCount;
    const positions = new Float32Array(maxCount * 3);
    this.velocities = new Float32Array(maxCount * 3);
    this.lives = new Float32Array(maxCount);
    this.colors = new Float32Array(maxCount * 3);
    const sizes = new Float32Array(maxCount);
    for (let index = 0; index < maxCount; index += 1) sizes[index] = 10 + (index % 7) * 1.6;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.velocityAttr = new THREE.BufferAttribute(this.velocities, 3);
    this.lifeAttr = new THREE.BufferAttribute(this.lives, 1);
    this.colorAttr = new THREE.BufferAttribute(this.colors, 3);
    geometry.setAttribute('aVelocity', this.velocityAttr);
    geometry.setAttribute('aLife', this.lifeAttr);
    geometry.setAttribute('aColor', this.colorAttr);
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: burstVert,
      fragmentShader: burstFrag,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 7;
    this.points.visible = false;
    this.randomize();
  }

  setCount(count: number): void {
    this.points.geometry.setDrawRange(0, Math.max(0, Math.min(this.max, count | 0)));
  }

  setPixelRatio(pixelRatio: number): void {
    this.uniforms.uPixelRatio.value = pixelRatio;
  }

  setTime(time: number): void {
    this.uniforms.uTime.value = time;
    if (this.points.visible && time > this.hideAt) this.points.visible = false;
  }

  trigger(time: number, origin: THREE.Vector3): void {
    this.randomize();
    this.points.position.copy(origin);
    this.uniforms.uStart.value = time;
    this.points.visible = true;
    this.hideAt = time + 1.8;
  }

  private randomize(): void {
    for (let index = 0; index < this.max; index += 1) {
      const theta = Math.random() * Math.PI * 2;
      const spread = 0.35 + Math.random() * 1.7;
      this.velocities[index * 3] = Math.cos(theta) * spread;
      this.velocities[index * 3 + 1] = 0.7 + Math.random() * 2.5;
      this.velocities[index * 3 + 2] = Math.sin(theta) * spread;
      this.lives[index] = 0.65 + Math.random() * 0.85;
      const warm = Math.random();
      this.colors[index * 3] = 1;
      this.colors[index * 3 + 1] = 0.7 + warm * 0.28;
      this.colors[index * 3 + 2] = 0.28 + warm * 0.45;
    }
    this.velocityAttr.needsUpdate = true;
    this.lifeAttr.needsUpdate = true;
    this.colorAttr.needsUpdate = true;
  }

  dispose(): void {
    this.points.geometry.dispose();
    (this.points.material as THREE.Material).dispose();
  }
}
