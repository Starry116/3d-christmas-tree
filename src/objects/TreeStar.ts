/**
 * OWNER: agent-a.
 * Faceted gold star at the crown. star-reveal scales it in.
 * update() only breathes and shimmers.
 */

import * as THREE from 'three'
import { StubVisualModule } from '../core/stubModule'
import { TREE_METRICS } from '../core/composition'
import { PALETTE } from '../core/palette'
import { clampUnit } from './ParticleTree'
import starFragment from '../shaders/tree-star.frag?raw'
import starVertex from '../shaders/tree-star.vert?raw'
import type { IntroTimeline, ShotId } from '../types/experience'
import type { SceneContext } from '../types/modules'
import type { QualityProfile } from '../types/performance'

export const STAR_OUTER_RADIUS = 0.12
export const STAR_INNER_RADIUS = 0.046

interface StarUniforms {
  uTime: { value: number }
  uOpacity: { value: number }
  uHalo: { value: number }
  uGlow: { value: number }
  uGold: { value: THREE.Color }
  uChampagne: { value: THREE.Color }
}

export function starReveal(progress: number): number {
  const value = clampUnit(progress)
  return value * value * (3 - 2 * value)
}

export function starAnchorY(outerRadius = STAR_OUTER_RADIUS): number {
  const lowest = -outerRadius * Math.sin((54 * Math.PI) / 180)
  const tuck = outerRadius * 0.18
  return TREE_METRICS.baseY + TREE_METRICS.height - lowest - tuck
}

export function starGlow(profile: QualityProfile): number {
  if (profile.enableExtraGlow || profile.enableBloom) return 1
  return 0
}

function pushTriangle(
  positions: number[],
  normals: number[],
  uvs: number[],
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  c: readonly [number, number, number],
  outer: number,
): void {
  const abx = b[0] - a[0]
  const aby = b[1] - a[1]
  const abz = b[2] - a[2]
  const acx = c[0] - a[0]
  const acy = c[1] - a[1]
  const acz = c[2] - a[2]
  let nx = aby * acz - abz * acy
  let ny = abz * acx - abx * acz
  let nz = abx * acy - aby * acx
  const length = Math.hypot(nx, ny, nz) || 1
  nx /= length
  ny /= length
  nz /= length
  for (const point of [a, b, c]) {
    positions.push(point[0], point[1], point[2])
    normals.push(nx, ny, nz)
    uvs.push(point[0] / outer * 0.5 + 0.5, point[1] / outer * 0.5 + 0.5)
  }
}

export function createStarGeometry(
  outer = STAR_OUTER_RADIUS,
  inner = STAR_INNER_RADIUS,
  depth = outer * 0.34,
): THREE.BufferGeometry {
  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const corners: Array<[number, number]> = []
  for (let index = 0; index < 10; index += 1) {
    const angle = Math.PI / 2 + (index * Math.PI) / 5
    const radius = index % 2 === 0 ? outer : inner
    corners.push([Math.cos(angle) * radius, Math.sin(angle) * radius])
  }
  const front = depth
  const back = -depth * 0.72
  for (let index = 0; index < 10; index += 1) {
    const next = (index + 1) % 10
    const current = corners[index]
    const following = corners[next]
    if (!current || !following) continue
    pushTriangle(positions, normals, uvs, [0, 0, front], [current[0], current[1], 0], [following[0], following[1], 0], outer)
    pushTriangle(positions, normals, uvs, [0, 0, back], [following[0], following[1], 0], [current[0], current[1], 0], outer)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.computeBoundingSphere()
  return geometry
}

function createStarMaterial(halo: boolean, glow: number): { material: THREE.ShaderMaterial; uniforms: StarUniforms } {
  const uniforms: StarUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uHalo: { value: halo ? 1 : 0 },
    uGlow: { value: glow },
    uGold: { value: new THREE.Color(PALETTE.particle.gold) },
    uChampagne: { value: new THREE.Color(PALETTE.particle.champagne) },
  }
  const material = new THREE.ShaderMaterial({
    name: halo ? 'tree-star-halo' : 'tree-star',
    uniforms: uniforms as unknown as { [uniform: string]: THREE.IUniform },
    vertexShader: starVertex,
    fragmentShader: starFragment,
    transparent: true,
    depthWrite: !halo,
    depthTest: true,
    side: THREE.DoubleSide,
    blending: halo ? THREE.AdditiveBlending : THREE.NormalBlending,
  })
  return { material, uniforms }
}

export class TreeStar extends StubVisualModule {
  private context: SceneContext | null = null
  private profile: QualityProfile | null = null
  private group: THREE.Group | null = null
  private geometry: THREE.BufferGeometry | null = null
  private haloGeometry: THREE.BufferGeometry | null = null
  private bodyMaterial: THREE.ShaderMaterial | null = null
  private haloMaterial: THREE.ShaderMaterial | null = null
  private bodyUniforms: StarUniforms | null = null
  private haloUniforms: StarUniforms | null = null
  private halo: THREE.Mesh | null = null
  private revealScale = 0

  constructor() {
    super('tree-star')
  }

  getReveal(): number {
    return this.revealScale
  }

  mount(context: SceneContext): void {
    if (this.mounted) this.release()
    super.mount(context)
    this.context = context
    if (!this.profile && typeof context.getQuality === 'function') this.profile = context.getQuality()
    if (!context.scene || typeof context.scene.add !== 'function') return
    const glow = this.profile ? starGlow(this.profile) : 0
    this.group = new THREE.Group()
    this.group.name = 'tree-star'
    this.group.position.set(0, starAnchorY(), 0)
    this.geometry = createStarGeometry()
    const body = createStarMaterial(false, glow)
    this.bodyMaterial = body.material
    this.bodyUniforms = body.uniforms
    const mesh = new THREE.Mesh(this.geometry, this.bodyMaterial)
    mesh.name = 'tree-star-body'
    mesh.renderOrder = 7
    mesh.frustumCulled = false
    this.group.add(mesh)

    this.haloGeometry = new THREE.PlaneGeometry(STAR_OUTER_RADIUS * 6.4, STAR_OUTER_RADIUS * 6.4)
    const halo = createStarMaterial(true, glow)
    this.haloMaterial = halo.material
    this.haloUniforms = halo.uniforms
    this.halo = new THREE.Mesh(this.haloGeometry, this.haloMaterial)
    this.halo.name = 'tree-star-halo'
    this.halo.renderOrder = 6
    this.halo.frustumCulled = false
    this.halo.visible = this.profile?.enableExtraGlow ?? false
    this.group.add(this.halo)

    context.resources.track(this.geometry)
    context.resources.track(this.haloGeometry)
    context.resources.track(this.bodyMaterial)
    context.resources.track(this.haloMaterial)
    context.scene.add(this.group)
    this.applyReveal()
  }

  update(timeSeconds: number, deltaSeconds: number): void {
    super.update(timeSeconds, deltaSeconds)
    if (this.disposed || !this.group || !this.bodyUniforms) return
    this.bodyUniforms.uTime.value = timeSeconds
    if (this.haloUniforms) this.haloUniforms.uTime.value = timeSeconds
    if (this.revealScale <= 0.001) return
    const breathe = 1 + Math.sin(timeSeconds * 0.85) * 0.016
    const scale = this.revealScale * breathe
    this.group.scale.set(scale, scale, scale)
    if (this.halo?.visible) this.halo.quaternion.copy(this.context?.camera.quaternion ?? this.halo.quaternion)
  }

  setQuality(profile: QualityProfile): void {
    super.setQuality(profile)
    this.profile = profile
    if (!this.mounted || this.disposed) return
    const glow = starGlow(profile)
    if (this.bodyUniforms) this.bodyUniforms.uGlow.value = glow
    if (this.haloUniforms) this.haloUniforms.uGlow.value = glow
    if (this.halo) this.halo.visible = profile.enableExtraGlow && this.revealScale > 0.001
  }

  setProgress(progress: number, shotId: ShotId): void {
    if (this.disposed) return
    super.setProgress(progress, shotId)
    if (shotId !== 'star-reveal') return
    this.revealScale = starReveal(progress)
    this.applyReveal()
  }

  applyTimeline(timeline: IntroTimeline): void {
    if (this.disposed) return
    super.applyTimeline(timeline)
    this.revealScale = starReveal(timeline.starRevealProgress)
    this.applyReveal()
  }

  dispose(): void {
    if (this.disposed) return
    this.release()
    super.dispose()
  }

  private applyReveal(): void {
    if (!this.group || !this.bodyUniforms) return
    const visible = this.revealScale > 0.001
    this.group.visible = visible
    const scale = visible ? this.revealScale : 0.0001
    this.group.scale.set(scale, scale, scale)
    this.bodyUniforms.uOpacity.value = this.revealScale
    if (this.haloUniforms) this.haloUniforms.uOpacity.value = this.revealScale
    if (this.halo) this.halo.visible = visible && (this.profile?.enableExtraGlow ?? false)
  }

  private release(): void {
    this.group?.removeFromParent()
    this.geometry?.dispose()
    this.haloGeometry?.dispose()
    this.bodyMaterial?.dispose()
    this.haloMaterial?.dispose()
    this.group = null
    this.geometry = null
    this.haloGeometry = null
    this.bodyMaterial = null
    this.haloMaterial = null
    this.bodyUniforms = null
    this.haloUniforms = null
    this.halo = null
    this.context = null
    this.revealScale = 0
  }
}
