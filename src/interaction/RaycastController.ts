import * as THREE from 'three';

export class RaycastController {
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();

  constructor(private readonly camera: THREE.Camera) {
    this.raycaster.layers.set(1);
  }

  hitsGift(canvas: HTMLCanvasElement, clientX: number, clientY: number, target: THREE.Object3D): boolean {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    return this.raycaster.intersectObject(target, true).length > 0;
  }
}
