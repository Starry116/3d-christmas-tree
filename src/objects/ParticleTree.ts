/**
 * OWNER: agent-a.
 * Particle crown. tree-forming gathers the cloud; tree-reveal fills the inner layers.
 * Intro timing stays in IntroDirector. update() only drifts and twinkles.
 */

import * as THREE from 'three'
import { StubVisualModule } from '../core/stubModule'
import { TREE_METRICS } from '../core/composition'
import { PALETTE } from '../core/palette'
import particleFragment from '../shaders/particle-tree.frag?raw'
import particleVertex from '../shaders/particle-tree.vert?raw'
import type { IntroTimeline, ShotId } from '../types/experience'
import type { SceneContext } from '../types/modules'
import type { QualityProfile } from '../types/performance'

export const TREE_TIER_COUNT = 8

const TIER_WEIGHTS = [1.35, 1.25, 1.15, 1.05, 0.95, 0.85, 0.75, 0.65] as const
const TIER_WEIGHT_TOTAL = TIER_WEIGHTS.reduce((sum, weight) => sum + weight, 0)

/** High-tier budget used only to keep fewer points large enough to hold the crown. */
const POINT_SCALE_REFERENCE = 9000

const COLOR_STOPS: ReadonlyArray<{ until: number; color: THREE.Color }> = [
  { until: 0.4, color: new THREE.Color(PALETTE.particle.gold) },
  { until: 0.66, color: new THREE.Color(PALETTE.particle.champagne) },
  { until: 0.84, color: new THREE.Color(PALETTE.particle.silver) },
  { until: 0.94, color: new THREE.Color(PALETTE.particle.roseGold) },
  { until: 1, color: new THREE.Color(PALETTE.ribbon.red) },
]

export interface TreePoint {
  x: number
  y: number
  z: number
  scatterX: number
  scatterY: number
  scatterZ: number
  r: number
  g: number
  b: number
  size: number
  phase: number
  detail: number
  tier: number
}

interface ParticleUniforms {
  uFormation: { value: number }
  uReveal: { value: number }
  uTime: { value: number }
  uPointScale: { value: number }
  uPixelRatio: { value: number }
  uIntensity: { value: number }
}

export function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0
  if (value <= 0) return 0
  if (value >= 1) return 1
  return value
}

export function hashUnit(index: number, salt: number): number {
  let n = Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(salt + 1, 0x85ebca6b)
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

export function particleBudget(profile: QualityProfile): number {
  const count = profile.treeParticleCount
  if (!Number.isFinite(count) || count <= 0) return 0
  return Math.floor(count)
}

export function pointScaleForCount(count: number): number {
  if (!Number.isFinite(count) || count <= 0) return 1
  const scale = Math.sqrt(POINT_SCALE_REFERENCE / count)
  if (scale < 0.7) return 0.7
  if (scale > 2.4) return 2.4
  return scale
}

export function particleIntensity(profile: QualityProfile): number {
  let value = 0.9
  if (profile.enableExtraGlow) value *= 1.14
  if (profile.enableBloom) value *= 1.16
  return value
}

export function tierForIndex(index: number, count: number): number {
  const total = count > 0 ? count : 1
  const t = (Math.max(0, index) + 0.5) / total
  let acc = 0
  for (let tier = 0; tier < TIER_WEIGHTS.length; tier += 1) {
    acc += TIER_WEIGHTS[tier] / TIER_WEIGHT_TOTAL
    if (t <= acc) return tier
  }
  return TIER_WEIGHTS.length - 1
}

/** Outer hem of the layered crown at a 0–1 height. Stays inside the shared tree radius. */
export function treeOuterRadius(height01: number): number {
  const h = clampUnit(height01)
  const scaled = Math.min(h * TREE_TIER_COUNT, TREE_TIER_COUNT - 0.0001)
  const tier = Math.floor(scaled)
  const local = scaled - tier
  const cone = TREE_METRICS.baseRadius * Math.pow(1 - h, 0.8)
  const tuck = 0.76
  let flare = 1 - local * (1 - tuck)
  if (h > 0.88) flare *= 1 - ((h - 0.88) / 0.12) * 0.62
  return Math.max(0.012, cone * flare)
}

export function treePoint(index: number, count: number): TreePoint {
  const tier = tierForIndex(index, count)
  const local = Math.pow(hashUnit(index, 1), 0.48)
  const height01 = Math.min(0.995, (tier + local) / TREE_TIER_COUNT)
  const outer = treeOuterRadius(height01)
  const shellRoll = hashUnit(index, 2)
  const shell = shellRoll > 0.18
  const edge = shell ? 0.72 + 0.28 * Math.pow(hashUnit(index, 3), 0.42) : 0.1 + shellRoll * 0.55
  const theta = hashUnit(index, 4) * Math.PI * 2
  const branch = 0.93 + 0.07 * Math.sin(theta * (4 + (tier % 3)) + tier * 1.4)
  const jag = 0.94 + hashUnit(index, 5) * 0.1
  let radius = outer * edge * branch * jag
  const maxRadius = TREE_METRICS.baseRadius * 1.03
  if (radius > maxRadius) radius = maxRadius
  let y = TREE_METRICS.baseY + height01 * TREE_METRICS.height
  if (local < 0.22) y -= (0.22 - local) * TREE_METRICS.height * 0.01
  if (y < TREE_METRICS.baseY) y = TREE_METRICS.baseY
  if (y > TREE_METRICS.baseY + TREE_METRICS.height) y = TREE_METRICS.baseY + TREE_METRICS.height

  const lift = hashUnit(index, 6) * 2 - 1
  const phi = hashUnit(index, 7) * Math.PI * 2
  const scatterRadius = 1.15 + hashUnit(index, 8) * 1.25
  const ring = Math.sqrt(Math.max(0, 1 - lift * lift))
  const centerY = TREE_METRICS.baseY + TREE_METRICS.height * 0.46
  const colorRoll = hashUnit(index, 9)
  let color = COLOR_STOPS[COLOR_STOPS.length - 1]?.color ?? COLOR_STOPS[0].color
  for (const stop of COLOR_STOPS) {
    if (colorRoll <= stop.until) {
      color = stop.color
      break
    }
  }
  const sizeRoll = hashUnit(index, 10)
  let size = 0.58 + hashUnit(index, 11) * 0.46
  if (sizeRoll > 0.95) size = 2.05
  else if (sizeRoll > 0.84) size = 1.32
  if (!shell) size *= 0.78

  return {
    x: Math.cos(theta) * radius,
    y,
    z: Math.sin(theta) * radius,
    scatterX: Math.cos(phi) * ring * scatterRadius,
    scatterY: centerY + lift * scatterRadius * 0.9,
    scatterZ: Math.sin(phi) * ring * scatterRadius,
    r: color.r,
    g: color.g,
    b: color.b,
    size,
    phase: hashUnit(index, 12),
    detail: shell ? 0 : 1,
    tier,
  }
}

function buildGeometry(count: number): THREE.BufferGeometry {
  const positions = new Float32Array(count * 3)
  const scatter = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const sizes = new Float32Array(count)
  const phases = new Float32Array(count)
  const details = new Float32Array(count)
  for (let index = 0; index < count; index += 1) {
    const point = treePoint(index, count)
    positions[index * 3] = point.x
    positions[index * 3 + 1] = point.y
    positions[index * 3 + 2] = point.z
    scatter[index * 3] = point.scatterX
    scatter[index * 3 + 1] = point.scatterY
    scatter[index * 3 + 2] = point.scatterZ
    colors[index * 3] = point.r
    colors[index * 3 + 1] = point.g
    colors[index * 3 + 2] = point.b
    sizes[index] = point.size
    phases[index] = point.phase
    details[index] = point.detail
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('aScatter', new THREE.BufferAttribute(scatter, 3))
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))
  geometry.setAttribute('aDetail', new THREE.BufferAttribute(details, 1))
  geometry.computeBoundingSphere()
  if (geometry.boundingSphere) geometry.boundingSphere.radius = Math.max(geometry.boundingSphere.radius, 4.5)
  return geometry
}

export class ParticleTree extends StubVisualModule {
  private context: SceneContext | null = null
  private profile: QualityProfile | null = null
  private group: THREE.Group | null = null
  private points: THREE.Points | null = null
  private geometry: THREE.BufferGeometry | null = null
  private material: THREE.ShaderMaterial | null = null
  private uniforms: ParticleUniforms | null = null
  private formation = 0
  private reveal = 0
  private particleCount = 0

  constructor() {
    super('particle-tree')
  }

  getFormation(): number {
    return this.formation
  }

  getReveal(): number {
    return this.reveal
  }

  getParticleCount(): number {
    return this.points ? this.particleCount : 0
  }

  mount(context: SceneContext): void {
    if (this.mounted) this.release()
    super.mount(context)
    this.context = context
    if (!this.profile && typeof context.getQuality === 'function') this.profile = context.getQuality()
    if (!context.scene || typeof context.scene.add !== 'function') return
    this.group = new THREE.Group()
    this.group.name = 'particle-tree'
    context.scene.add(this.group)
    this.rebuild()
  }

  update(timeSeconds: number, deltaSeconds: number): void {
    super.update(timeSeconds, deltaSeconds)
    if (!this.uniforms || this.disposed) return
    this.uniforms.uTime.value = timeSeconds
    this.uniforms.uPixelRatio.value = this.pixelRatio()
  }

  setQuality(profile: QualityProfile): void {
    super.setQuality(profile)
    const previous = this.profile
    this.profile = profile
    if (!this.mounted || this.disposed) return
    if (!previous || particleBudget(previous) !== particleBudget(profile)) this.rebuild()
    else this.syncUniforms()
  }

  setProgress(progress: number, shotId: ShotId): void {
    if (this.disposed) return
    super.setProgress(progress, shotId)
    const next = clampUnit(progress)
    if (shotId === 'tree-forming') this.formation = next
    else if (shotId === 'tree-reveal') this.reveal = next
    else return
    this.syncUniforms()
  }

  applyTimeline(timeline: IntroTimeline): void {
    if (this.disposed) return
    super.applyTimeline(timeline)
    this.formation = clampUnit(timeline.treeFormationProgress)
    this.reveal = clampUnit(timeline.treeRevealProgress)
    this.syncUniforms()
  }

  dispose(): void {
    if (this.disposed) return
    this.release()
    super.dispose()
  }

  private rebuild(): void {
    if (!this.group || !this.context || !this.profile) return
    this.disposePoints()
    const count = particleBudget(this.profile)
    this.particleCount = count
    if (count <= 0) return
    this.uniforms = {
      uFormation: { value: this.formation },
      uReveal: { value: this.reveal },
      uTime: { value: 0 },
      uPointScale: { value: pointScaleForCount(count) },
      uPixelRatio: { value: this.pixelRatio() },
      uIntensity: { value: particleIntensity(this.profile) },
    }
    this.geometry = buildGeometry(count)
    this.material = new THREE.ShaderMaterial({
      name: 'particle-tree',
      uniforms: this.uniforms as unknown as { [uniform: string]: THREE.IUniform },
      vertexShader: particleVertex,
      fragmentShader: particleFragment,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
    })
    this.context.resources.track(this.geometry)
    this.context.resources.track(this.material)
    this.points = new THREE.Points(this.geometry, this.material)
    this.points.name = 'particle-tree-points'
    this.points.frustumCulled = false
    this.points.renderOrder = 2
    this.group.add(this.points)
    this.syncUniforms()
  }

  private syncUniforms(): void {
    if (!this.uniforms || !this.profile) return
    this.uniforms.uFormation.value = this.formation
    this.uniforms.uReveal.value = this.reveal
    this.uniforms.uPointScale.value = pointScaleForCount(this.particleCount)
    this.uniforms.uPixelRatio.value = this.pixelRatio()
    this.uniforms.uIntensity.value = particleIntensity(this.profile)
    if (this.points) this.points.visible = this.formation > 0.001
  }

  private pixelRatio(): number {
    const ratio = this.context?.renderer.getPixelRatio() ?? this.profile?.pixelRatioCap ?? 1
    if (!Number.isFinite(ratio) || ratio <= 0) return 1
    return ratio
  }

  private disposePoints(): void {
    this.points?.removeFromParent()
    this.geometry?.dispose()
    this.material?.dispose()
    this.points = null
    this.geometry = null
    this.material = null
    this.uniforms = null
  }

  private release(): void {
    this.disposePoints()
    this.particleCount = 0
    this.group?.removeFromParent()
    this.group = null
    this.context = null
  }
}
