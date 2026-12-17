import * as THREE from 'three';
import glowFrag from '../shaders/glow.frag?raw';
import glowVert from '../shaders/glow.vert?raw';
import { TREE } from '../objects/layout';

function halo(color: THREE.Color, alpha: number, power: number): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: color },
      uAlpha: { value: alpha },
      uPower: { value: power },
    },
    vertexShader: glowVert,
    fragmentShader: glowFrag,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
}

export class GlowEffect {
  readonly group = new THREE.Group();
  private readonly starHalo: THREE.Mesh;
  private readonly midHalo: THREE.Mesh;
  private readonly ground: THREE.Mesh;

  constructor() {
    this.starHalo = halo(new THREE.Color(1.0, 0.82, 0.42), 0.55, 1.6);
    this.starHalo.scale.setScalar(2.6);
    this.starHalo.renderOrder = 4;
    this.midHalo = halo(new THREE.Color(0.45, 0.85, 0.5), 0.16, 1.8);
    this.midHalo.scale.setScalar(4.2);
    this.midHalo.position.y = TREE.height * 0.48;
    this.midHalo.renderOrder = 4;
    this.ground = halo(new THREE.Color(0.95, 0.78, 0.42), 0.22, 1.35);
    this.ground.scale.set(7.5, 7.5, 1);
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.y = 0.02;
    this.ground.renderOrder = 0;
    this.group.add(this.starHalo, this.midHalo, this.ground);
    this.setLevel(1);
  }

  setLevel(level: number): void {
    this.ground.visible = level >= 1;
    this.starHalo.visible = level >= 2;
    this.midHalo.visible = level >= 3;
  }

  update(starWorld: THREE.Vector3, camera: THREE.Camera): void {
    if (this.starHalo.visible) {
      this.starHalo.position.copy(starWorld);
      this.starHalo.lookAt(camera.position);
    }
    if (this.midHalo.visible) this.midHalo.lookAt(camera.position);
  }

  dispose(): void {
    this.group.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const material = mesh.material as THREE.Material | undefined;
      material?.dispose();
    });
  }
}
