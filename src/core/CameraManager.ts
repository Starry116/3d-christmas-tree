import * as THREE from 'three';
import { clampPitch, clampZoom } from '../interaction/gestures';

export class CameraManager {
  readonly camera = new THREE.PerspectiveCamera(38, 1, 0.1, 180);
  readonly target = new THREE.Vector3(0, 2.05, 0.1);
  private zoom = 1;
  private pitch = -0.04;
  private baseRadius = 8.8;
  private fov = 38;

  constructor() {
    this.update();
  }

  setAspect(aspect: number): void {
    this.camera.aspect = Math.max(0.2, aspect);
    if (aspect > 1.05) {
      this.fov = 32;
      this.baseRadius = 14.2;
    } else if (aspect < 0.52) {
      this.fov = 43;
      this.baseRadius = 9.5;
    } else {
      this.fov = 38;
      this.baseRadius = 8.75;
    }
    this.camera.fov = this.fov;
    this.update();
  }

  drag(dy: number): void {
    this.pitch = clampPitch(this.pitch - dy * 0.0032);
  }

  nudgePitch(delta: number): void {
    this.pitch = clampPitch(this.pitch + delta);
  }

  zoomBy(factor: number): void {
    if (!Number.isFinite(factor) || factor <= 0) return;
    this.zoom = clampZoom(this.zoom * factor);
  }

  update(): void {
    const radius = this.baseRadius * this.zoom;
    this.camera.position.set(0, this.target.y + Math.sin(this.pitch) * radius, Math.cos(this.pitch) * radius);
    this.camera.lookAt(this.target);
    this.camera.updateProjectionMatrix();
  }
}
