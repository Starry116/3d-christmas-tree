/**
 * OWNER: agent-a.
 * Instanced baubles inside the crown. No ornament shader file is owned, so the
 * GLSL lives here. tree-reveal brings them in. update() only shimmers.
 */

import * as THREE from 'three'
import { StubVisualModule } from '../core/stubModule'
import { TREE_METRICS } from '../core/composition'
import { PALETTE } from '../core/palette'
import { clampUnit, hashUnit, treeOuterRadius } from './ParticleTree'
import type { IntroTimeline, ShotId } from '../types/experience'
import type { SceneContext } from '../types/modules'
import type { QualityProfile } from '../types/performance'

const ORNAMENT_VERTEX = /* glsl */ `
varying vec3 vNormalW;
varying vec3 vColor;
varying vec3 vWorld;
uniform float uReveal;

void main() {
  vec3 scaled = position * max(uReveal, 0.0);
  vec4 world = modelMatrix * instanceMatrix * vec4(scaled, 1.0);
  vWorld = world.xyz;
  vColor = instanceColor;
  mat3 instanceNormal = mat3(instanceMatrix);
  vNormalW = normalize(mat3(modelMatrix) * instanceNormal * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

const ORNAMENT_FRAGMENT = /* glsl */ `
varying vec3 vNormalW;
varying vec3 vColor;
varying vec3 vWorld;
uniform float uTime;
uniform float uSpec;

void main() {
  vec3 normal = normalize(vNormalW);
  vec3 viewDir = normalize(cameraPosition - vWorld);
  vec3 lightDir = normalize(vec3(0.28, 0.9, 0.36));
  float lambert = clamp(dot(normal, lightDir), 0.0, 1.0);
  float rim = pow(1.0 - clamp(dot(normal, viewDir), 0.0, 1.0), 2.1);
  vec3 halfDir = normalize(lightDir + viewDir);
  float spec = pow(clamp(dot(normal, halfDir), 0.0, 1.0), 28.0);
  float shimmer = 0.96 + 0.04 * sin(uTime * 1.25 + vWorld.y * 7.0 + vWorld.x * 4.0);
  vec3 color = vColor * (0.4 + 0.6 * lambert) * shimmer;
  color += vec3(1.0, 0.95, 0.86) * spec * uSpec;
  color += vColor * rim * 0.28;
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
`

export interface OrnamentPlacement {
  x: number
  y: number
  z: number
  size: number
  colorHex: string
}

interface OrnamentUniforms {
  uReveal: { value: number }
  uTime: { value: number }
  uSpec: { value: number }
}

export function ornamentBudget(profile: QualityProfile): number {
  switch (profile.name) {
    case 'low':
      return 18
    case 'balanced':
      return 36
    case 'high':
      return 64
    case 'ultra':
      return 84
  }
}

export function ornamentSegments(profile: QualityProfile): { width: number; height: number } {
  if (profile.name === 'low') return { width: 8, height: 6 }
  return { width: 12, height: 9 }
}

export function ornamentSpec(profile: QualityProfile): number {
  if (profile.enableExtraGlow || profile.enableBloom) return 0.85
  return 0.5
}

/** Full size before the reveal window is halfway through, still hidden at 0. */
export function ornamentReveal(progress: number): number {
  const value = clampUnit(progress)
  const sped = value >= 0.55 ? 1 : value / 0.55
  return sped * sped * (3 - 2 * sped)
}

export function ornamentPlacement(index: number, count: number): OrnamentPlacement {
  const total = Math.max(1, count)
  const height01 = 0.05 + 0.82 * ((index + 0.5) / total)
  const depth = 0.5 + 0.34 * hashUnit(index, 4)
  const radius = treeOuterRadius(height01) * depth
  const angle = index * 2.399963229728653 + (hashUnit(index, 5) - 0.5) * 0.35
  const yJitter = (hashUnit(index, 6) - 0.5) * TREE_METRICS.height * 0.018
  let y = TREE_METRICS.baseY + height01 * TREE_METRICS.height + yJitter
  const minY = TREE_METRICS.baseY + TREE_METRICS.height * 0.04
  const maxY = TREE_METRICS.baseY + TREE_METRICS.height * 0.9
  if (y < minY) y = minY
  if (y > maxY) y = maxY
  const roll = hashUnit(index, 7)
  const colorHex = roll < 0.34 ? PALETTE.ornament.red : roll < 0.67 ? PALETTE.ornament.gold : PALETTE.particle.silver
  return {
    x: Math.cos(angle) * radius,
    y,
    z: Math.sin(angle) * radius,
    size: 0.022 + hashUnit(index, 8) * 0.02,
    colorHex,
  }
}

export class Ornaments extends StubVisualModule {
  private context: SceneContext | null = null
  private profile: QualityProfile | null = null
  private group: THREE.Group | null = null
  private mesh: THREE.InstancedMesh | null = null
  private geometry: THREE.BufferGeometry | null = null
  private material: THREE.ShaderMaterial | null = null
  private uniforms: OrnamentUniforms | null = null
  private revealScale = 0
  private count = 0
  private qualityKey = ''

  constructor() {
    super('ornaments')
  }

  getReveal(): number {
    return this.revealScale
  }

  getCount(): number {
    return this.mesh ? this.count : 0
  }

  mount(context: SceneContext): void {
    if (this.mounted) this.release()
    super.mount(context)
    this.context = context
    if (!this.profile && typeof context.getQuality === 'function') this.profile = context.getQuality()
    if (!context.scene || typeof context.scene.add !== 'function') return
    this.group = new THREE.Group()
    this.group.name = 'ornaments'
    context.scene.add(this.group)
    this.rebuild()
  }

  update(timeSeconds: number, deltaSeconds: number): void {
    super.update(timeSeconds, deltaSeconds)
    if (!this.uniforms || this.disposed) return
    this.uniforms.uTime.value = timeSeconds
  }

  setQuality(profile: QualityProfile): void {
    super.setQuality(profile)
    this.profile = profile
    if (!this.mounted || this.disposed) return
    const nextKey = `${profile.name}:${profile.enableExtraGlow ? 1 : 0}:${profile.enableBloom ? 1 : 0}`
    if (nextKey !== this.qualityKey) this.rebuild()
    else this.syncUniforms()
  }

  setProgress(progress: number, shotId: ShotId): void {
    if (this.disposed) return
    super.setProgress(progress, shotId)
    if (shotId !== 'tree-reveal') return
    this.revealScale = ornamentReveal(progress)
    this.syncUniforms()
  }

  applyTimeline(timeline: IntroTimeline): void {
    if (this.disposed) return
    super.applyTimeline(timeline)
    this.revealScale = ornamentReveal(timeline.treeRevealProgress)
    this.syncUniforms()
  }

  dispose(): void {
    if (this.disposed) return
    this.release()
    super.dispose()
  }

  private rebuild(): void {
    if (!this.group || !this.context || !this.profile) return
    const count = ornamentBudget(this.profile)
    const segments = ornamentSegments(this.profile)
    this.disposeMesh()
    this.qualityKey = `${this.profile.name}:${this.profile.enableExtraGlow ? 1 : 0}:${this.profile.enableBloom ? 1 : 0}`
    this.count = count
    if (count <= 0) return
    this.uniforms = {
      uReveal: { value: this.revealScale },
      uTime: { value: 0 },
      uSpec: { value: ornamentSpec(this.profile) },
    }
    this.geometry = new THREE.SphereGeometry(1, segments.width, segments.height)
    this.material = new THREE.ShaderMaterial({
      name: 'ornaments',
      uniforms: this.uniforms as unknown as { [uniform: string]: THREE.IUniform },
      vertexShader: ORNAMENT_VERTEX,
      fragmentShader: ORNAMENT_FRAGMENT,
      transparent: false,
      depthWrite: true,
      depthTest: true,
      side: THREE.FrontSide,
    })
    this.context.resources.track(this.geometry)
    this.context.resources.track(this.material)
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, count)
    this.mesh.name = 'ornament-spheres'
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 1
    const dummy = new THREE.Object3D()
    const color = new THREE.Color()
    for (let index = 0; index < count; index += 1) {
      const placement = ornamentPlacement(index, count)
      dummy.position.set(placement.x, placement.y, placement.z)
      dummy.scale.setScalar(placement.size)
      dummy.rotation.set(0, 0, 0)
      dummy.updateMatrix()
      this.mesh.setMatrixAt(index, dummy.matrix)
      color.set(placement.colorHex)
      this.mesh.setColorAt(index, color)
    }
    this.mesh.instanceMatrix.needsUpdate = true
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
    this.mesh.computeBoundingSphere()
    this.group.add(this.mesh)
    this.syncUniforms()
  }

  private syncUniforms(): void {
    if (!this.uniforms) return
    this.uniforms.uReveal.value = this.revealScale
    if (this.profile) this.uniforms.uSpec.value = ornamentSpec(this.profile)
    if (this.mesh) this.mesh.visible = this.revealScale > 0.001
  }

  private disposeMesh(): void {
    if (this.mesh) {
      this.mesh.removeFromParent()
      this.mesh.dispose()
    }
    this.geometry?.dispose()
    this.material?.dispose()
    this.mesh = null
    this.geometry = null
    this.material = null
    this.uniforms = null
  }

  private release(): void {
    this.disposeMesh()
    this.count = 0
    this.qualityKey = ''
    this.group?.removeFromParent()
    this.group = null
    this.context = null
    this.revealScale = 0
  }
}
