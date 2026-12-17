import * as THREE from 'three';
import type { OrnamentInstance } from './layout';

export class Ornaments {
  readonly gold: THREE.InstancedMesh;
  readonly green: THREE.InstancedMesh;
  private readonly items: OrnamentInstance[];
  private readonly dummy = new THREE.Object3D();
  private visibleCount = 0;

  constructor(items: OrnamentInstance[]) {
    this.items = items;
    const geometry = new THREE.SphereGeometry(1, 18, 14);
    const goldMaterial = new THREE.MeshStandardMaterial({
      color: 0xf3d48a,
      metalness: 0.72,
      roughness: 0.22,
      emissive: 0x8a5a16,
      emissiveIntensity: 0.65,
    });
    const greenMaterial = new THREE.MeshStandardMaterial({
      color: 0x157a45,
      metalness: 0.32,
      roughness: 0.28,
      emissive: 0x0c5a30,
      emissiveIntensity: 0.7,
    });
    const goldTotal = Math.max(1, items.filter((item) => item.gold).length);
    const greenTotal = Math.max(1, items.length - items.filter((item) => item.gold).length);
    this.gold = new THREE.InstancedMesh(geometry, goldMaterial, goldTotal);
    this.green = new THREE.InstancedMesh(geometry, greenMaterial, greenTotal);
    this.gold.count = 0;
    this.green.count = 0;
    this.gold.frustumCulled = false;
    this.green.frustumCulled = false;
    this.setCount(items.length);
  }

  setCount(count: number): void {
    this.visibleCount = Math.max(0, Math.min(this.items.length, count | 0));
  }

  update(time: number, motion: number): void {
    let goldIndex = 0;
    let greenIndex = 0;
    for (let index = 0; index < this.visibleCount; index += 1) {
      const item = this.items[index];
      const bob = Math.sin(time * 0.9 + item.phase) * 0.035 * motion;
      this.dummy.position.set(item.x, item.y + bob, item.z);
      this.dummy.scale.setScalar(item.scale);
      this.dummy.rotation.set(0, time * 0.25 * motion + item.phase, 0);
      this.dummy.updateMatrix();
      if (item.gold) this.gold.setMatrixAt(goldIndex, this.dummy.matrix);
      else this.green.setMatrixAt(greenIndex, this.dummy.matrix);
      if (item.gold) goldIndex += 1;
      else greenIndex += 1;
    }
    this.gold.count = goldIndex;
    this.green.count = greenIndex;
    this.gold.instanceMatrix.needsUpdate = true;
    this.green.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.gold.geometry.dispose();
    (this.gold.material as THREE.Material).dispose();
    (this.green.material as THREE.Material).dispose();
  }
}
