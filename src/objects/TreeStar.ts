import * as THREE from 'three';
import starFrag from '../shaders/star.frag?raw';
import starVert from '../shaders/star.vert?raw';
import { TREE } from './layout';

function starShape(outer: number, inner: number): THREE.Shape {
  const shape = new THREE.Shape();
  const spikes = 5;
  for (let index = 0; index < spikes * 2; index += 1) {
    const radius = index % 2 === 0 ? outer : inner;
    const angle = (index / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (index === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

export class TreeStar {
  readonly group = new THREE.Group();
  private readonly spin = new THREE.Group();
  private readonly uniforms = {
    uTime: { value: 0 },
    uMotion: { value: 1 },
  };
  private readonly material: THREE.ShaderMaterial;
  private readonly light: THREE.PointLight;
  private time = 0;

  constructor() {
    const geometry = new THREE.ExtrudeGeometry(starShape(0.56, 0.24), {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.028,
      bevelSegments: 2,
      curveSegments: 1,
    });
    geometry.translate(0, 0, -0.07);
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: starVert,
      fragmentShader: starFrag,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const front = new THREE.Mesh(geometry, this.material);
    const side = new THREE.Mesh(geometry, this.material);
    side.rotation.y = Math.PI / 2;
    this.spin.add(front, side);
    this.light = new THREE.PointLight(0xffe0a6, 1.5, 9, 2);
    this.group.add(this.spin, this.light);
    this.group.position.y = TREE.height + 0.02;
  }

  update(dt: number, motion: number): void {
    this.time += dt;
    this.spin.rotation.y += dt * 0.5 * motion;
    this.uniforms.uTime.value = this.time;
    this.uniforms.uMotion.value = motion;
    this.light.intensity = 1.15 + 0.5 * Math.sin(this.time * 1.6) * motion;
  }

  getWorldPosition(target: THREE.Vector3): THREE.Vector3 {
    return this.group.getWorldPosition(target);
  }

  dispose(): void {
    this.spin.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
    });
    this.material.dispose();
  }
}
