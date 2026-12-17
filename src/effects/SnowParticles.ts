/**
 * OWNER: agent-b.
 * Faint flakes. The fireworks shot forces them on; tree reveal eases them in earlier.
 * Idle keeps the same pool falling. No geometry is allocated per step.
 */

import * as THREE from 'three'
import snowFrag from '../shaders/snow.frag?raw'
import snowVert from '../shaders/snow.vert?raw'
import { StubVisualModule } from '../core/stubModule'
import { PALETTE } from '../core/palette'
import { clamp01, effectGlow, mulberry32, readViewFrame } from './StarField'
import type { ShotId, IntroTimeline } from '../types/experience'
import type { SceneContext } from '../types/modules'
import type { QualityProfile } from '../types/performance'

export const SNOW_CAPACITY = 450

export interface SnowPool {
  capacity: number
  positions: Float32Array
  speed: Float32Array
  phase: Float32Array
  size: Float32Array
}

export function createSnowPool(capacity: number): SnowPool {
  return {
    capacity,
    positions: new Float32Array(capacity * 3),
    speed: new Float32Array(capacity),
    phase: new Float32Array(capacity),
    size: new Float32Array(capacity),
  }
}

export function snowBudget(profile: QualityProfile): number {
  if (!Number.isFinite(profile.snowParticleCount)) return 0
  return Math.max(0, Math.min(SNOW_CAPACITY, Math.floor(profile.snowParticleCount)))
}

export function seedSnowPool(
  pool: SnowPool,
  alive: number,
  frame: { lookY: number; halfW: number; halfH: number },
  seed: number,
): void {
  const rand = mulberry32(seed)
  const count = Math.min(Math.max(alive, 0), pool.capacity)
  for (let i = 0; i < count; i += 1) {
    const o = i * 3
    pool.positions[o] = (rand() * 2 - 1) * frame.halfW * 0.96
    pool.positions[o + 1] = frame.lookY + (rand() * 2 - 1) * frame.halfH * 0.92
    pool.positions[o + 2] = -0.35 + rand() * 1.5
    pool.speed[i] = Math.max(frame.halfH, 0.2) * (0.07 + rand() * 0.11)
    pool.phase[i] = rand()
    pool.size[i] = 0.45 + rand() * 1.1
  }
}

export function integrateSnowPool(
  pool: SnowPool,
  alive: number,
  dt: number,
  top: number,
  bottom: number,
  halfW: number,
): number {
  if (!(dt > 0) || alive <= 0) return 0
  const step = dt > 0.05 ? 0.05 : dt
  const count = Math.min(alive, pool.capacity)
  const limit = Math.max(halfW, 0.1)
  let recycled = 0
  for (let i = 0; i < count; i += 1) {
    const o = i * 3
    let x = pool.positions[o] + Math.sin(pool.phase[i] * Math.PI * 2 + pool.positions[o + 1]) * 0.05 * step
    let y = pool.positions[o + 1] - pool.speed[i] * step
    if (y < bottom) {
      y = top
      recycled += 1
    }
    if (x > limit) x = -limit
    else if (x < -limit) x = limit
    pool.positions[o] = x
    pool.positions[o + 1] = y
  }
  return recycled
}

export class SnowParticles extends StubVisualModule {
  private context: SceneContext | null = null
  private profile: QualityProfile | null = null
  private points: THREE.Points | null = null
  private geometry: THREE.BufferGeometry | null = null
  private material: THREE.ShaderMaterial | null = null
  private positionAttr: THREE.BufferAttribute | null = null
  private pool: SnowPool | null = null
  private alive = 0
  private glow = 0.8
  private shotGate = 0
  private revealGate = 0
  private seededAspect = -1
  private released = false
  private tracked = false

  constructor() {
    super('snow-particles')
  }

  mount(context: SceneContext): void {
    this.release()
    this.released = false
    super.mount(context)
    if (!context.scene) return
    this.context = context
    const profile = this.profile ?? context.getQuality()
    this.profile = profile
    this.glow = effectGlow(profile)
    this.alive = snowBudget(profile)
    this.pool = createSnowPool(SNOW_CAPACITY)
    this.geometry = new THREE.BufferGeometry()
    this.positionAttr = new THREE.BufferAttribute(this.pool.positions, 3)
    this.positionAttr.setUsage(THREE.DynamicDrawUsage)
    this.geometry.setAttribute('position', this.positionAttr)
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(this.pool.size, 1))
    this.geometry.setAttribute('aPhase', new THREE.BufferAttribute(this.pool.phase, 1))
    this.geometry.setDrawRange(0, 0)
    this.material = new THREE.ShaderMaterial({
      name: 'SnowParticles',
      vertexShader: snowVert,
      fragmentShader: snowFrag,
      uniforms: {
        uScale: { value: this.pointScale() },
        uAlpha: { value: 0 },
        uSilver: { value: new THREE.Color(PALETTE.particle.silver) },
        uChampagne: { value: new THREE.Color(PALETTE.particle.champagne) },
      },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
    this.points = new THREE.Points(this.geometry, this.material)
    this.points.name = 'snow-particles'
    this.points.frustumCulled = false
    this.points.renderOrder = 20
    context.scene.add(this.points)
    this.track(context)
    this.seed(readViewFrame(context.camera))
    this.applyGate()
  }

  update(timeSeconds: number, deltaSeconds: number): void {
    super.update(timeSeconds, deltaSeconds)
    if (!this.pool || !this.context || !this.material || !this.positionAttr || !this.points) return
    const frame = readViewFrame(this.context.camera)
    this.material.uniforms.uScale.value = this.pointScale()
    if (Math.abs(frame.aspect - this.seededAspect) > 0.2) this.seed(frame)
    const gate = this.gate()
    if (gate <= 0) return
    const top = frame.lookY + frame.halfH * 0.98
    const bottom = frame.lookY - frame.halfH * 1.05
    integrateSnowPool(this.pool, this.alive, deltaSeconds, top, bottom, frame.halfW * 0.98)
    this.positionAttr.needsUpdate = true
  }

  setQuality(profile: QualityProfile): void {
    super.setQuality(profile)
    this.profile = profile
    this.glow = effectGlow(profile)
    const next = snowBudget(profile)
    if (this.pool && this.context && next > this.alive) {
      this.seed(readViewFrame(this.context.camera))
    }
    this.alive = next
    if (this.material) this.material.uniforms.uScale.value = this.pointScale()
    this.applyGate()
  }

  setProgress(progress: number, shotId: ShotId): void {
    super.setProgress(progress, shotId)
    if (shotId !== 'fireworks-showcase') return
    this.shotGate = clamp01(progress)
    this.applyGate()
  }

  applyTimeline(timeline: IntroTimeline): void {
    super.applyTimeline(timeline)
    this.revealGate = Math.max(clamp01(timeline.treeRevealProgress), clamp01(timeline.fireworkTrigger))
    this.applyGate()
  }

  dispose(): void {
    this.release()
    super.dispose()
  }

  private gate(): number {
    return Math.max(this.shotGate, this.revealGate)
  }

  private applyGate(): void {
    if (!this.material || !this.geometry || !this.points) return
    const gate = this.gate()
    this.material.uniforms.uAlpha.value = gate * 0.28 * Math.max(this.glow, 0.75)
    this.geometry.setDrawRange(0, gate > 0 ? this.alive : 0)
    this.points.visible = gate > 0
  }

  private seed(frame: { lookY: number; halfW: number; halfH: number; aspect: number }): void {
    if (!this.pool || !this.positionAttr) return
    seedSnowPool(this.pool, SNOW_CAPACITY, frame, 0x5e0a)
    const sizeAttr = this.geometry?.getAttribute('aSize') as THREE.BufferAttribute | undefined
    const phaseAttr = this.geometry?.getAttribute('aPhase') as THREE.BufferAttribute | undefined
    if (sizeAttr) sizeAttr.needsUpdate = true
    if (phaseAttr) phaseAttr.needsUpdate = true
    this.positionAttr.needsUpdate = true
    this.seededAspect = frame.aspect
  }

  private pointScale(): number {
    const cap = this.profile?.pixelRatioCap ?? 1
    const dpr = this.context?.renderer.getPixelRatio() || cap
    return this.glow * Math.max(0.75, Math.min(dpr, cap))
  }

  private track(context: SceneContext): void {
    if (this.tracked) return
    this.tracked = true
    context.resources.track({ dispose: () => this.release() })
  }

  private release(): void {
    if (this.released) return
    this.released = true
    this.points?.removeFromParent()
    this.geometry?.dispose()
    this.material?.dispose()
    this.points = null
    this.geometry = null
    this.material = null
    this.positionAttr = null
    this.pool = null
  }
}
