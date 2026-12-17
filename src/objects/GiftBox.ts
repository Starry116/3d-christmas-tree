import * as THREE from 'three';
import glowFrag from '../shaders/glow.frag?raw';
import glowVert from '../shaders/glow.vert?raw';
import type { GiftPose } from '../interaction/AnimationController';

const BODY_W = 0.98;
const BODY_H = 0.66;
const BODY_D = 0.98;
const LID_H = 0.2;

export class GiftBox {
  readonly group = new THREE.Group();
  readonly hit: THREE.Mesh;
  private readonly lidPivot = new THREE.Group();
  private readonly inner: THREE.Mesh;
  private readonly innerLight: THREE.PointLight;
  private readonly burstAnchor = new THREE.Object3D();

  constructor() {
    const emerald = new THREE.MeshStandardMaterial({
      color: 0x1f8a4c,
      roughness: 0.46,
      metalness: 0.12,
      emissive: 0x0d5a32,
      emissiveIntensity: 0.85,
    });
    const gold = new THREE.MeshStandardMaterial({
      color: 0xffe3a6,
      metalness: 0.4,
      roughness: 0.28,
      emissive: 0xc4892d,
      emissiveIntensity: 0.7,
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(BODY_W, BODY_H, BODY_D), emerald);
    body.position.y = BODY_H / 2;

    const ribbonX = new THREE.Mesh(new THREE.BoxGeometry(0.12, BODY_H + 0.03, BODY_D + 0.02), gold);
    const ribbonZ = new THREE.Mesh(new THREE.BoxGeometry(BODY_W + 0.02, BODY_H + 0.03, 0.12), gold);
    ribbonX.position.y = BODY_H / 2;
    ribbonZ.position.y = BODY_H / 2;

    const lid = new THREE.Mesh(new THREE.BoxGeometry(BODY_W + 0.06, LID_H, BODY_D + 0.06), emerald);
    lid.position.set(0, LID_H / 2, BODY_D / 2);
    const lidRibbonX = new THREE.Mesh(new THREE.BoxGeometry(0.12, LID_H + 0.02, BODY_D + 0.08), gold);
    const lidRibbonZ = new THREE.Mesh(new THREE.BoxGeometry(BODY_W + 0.08, LID_H + 0.02, 0.12), gold);
    lidRibbonX.position.set(0, LID_H / 2, BODY_D / 2);
    lidRibbonZ.position.set(0, LID_H / 2, BODY_D / 2);

    const bowGeo = new THREE.TorusGeometry(0.16, 0.045, 12, 20, Math.PI * 1.35);
    const bowLeft = new THREE.Mesh(bowGeo, gold);
    const bowRight = new THREE.Mesh(bowGeo, gold);
    bowLeft.position.set(-0.12, LID_H + 0.08, BODY_D / 2);
    bowRight.position.set(0.12, LID_H + 0.08, BODY_D / 2);
    bowLeft.rotation.set(0.15, 0.35, 0.7);
    bowRight.rotation.set(0.15, -0.35, -0.7);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), gold);
    knot.position.set(0, LID_H + 0.05, BODY_D / 2);

    this.lidPivot.position.set(0, BODY_H, -BODY_D / 2);
    this.lidPivot.add(lid, lidRibbonX, lidRibbonZ, bowLeft, bowRight, knot);

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.86, 32),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.012;

    this.inner = new THREE.Mesh(
      new THREE.PlaneGeometry(0.86, 0.86),
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(1.0, 0.82, 0.4) },
          uAlpha: { value: 0 },
          uPower: { value: 1.4 },
        },
        vertexShader: glowVert,
        fragmentShader: glowFrag,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        side: THREE.DoubleSide,
      }),
    );
    this.inner.position.set(0, 0.78, 0.46);
    this.inner.visible = false;
    this.inner.renderOrder = 6;
    this.innerLight = new THREE.PointLight(0xffd78a, 0, 3.2, 2);
    this.innerLight.position.set(0, 0.72, 0.2);

    this.hit = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 2.3, 2.4),
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: false }),
    );
    this.hit.position.set(0, 0.7, 0.15);
    this.hit.layers.set(1);
    this.hit.name = 'gift-hit';

    this.burstAnchor.position.set(0, 0.86, 0.35);
    this.group.add(shadow, body, ribbonX, ribbonZ, this.lidPivot, this.inner, this.innerLight, this.hit, this.burstAnchor);
    this.group.position.set(0, 0, 2.45);
  }

  apply(pose: GiftPose): void {
    this.group.scale.setScalar(pose.scale);
    this.lidPivot.rotation.x = pose.lid;
    this.innerLight.intensity = pose.light;
    const material = this.inner.material as THREE.ShaderMaterial;
    material.uniforms.uAlpha.value = Math.min(0.9, pose.light / 2.2);
    this.inner.visible = pose.light > 0.02;
  }

  burstOrigin(target: THREE.Vector3): THREE.Vector3 {
    return this.burstAnchor.getWorldPosition(target);
  }

  dispose(): void {
    this.group.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const material = mesh.material;
      if (Array.isArray(material)) material.forEach((entry) => entry.dispose());
      else material?.dispose();
    });
  }
}
