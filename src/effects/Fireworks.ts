/**
 * OWNER: agent-b.
 * Side bursts during the fireworks shot. The pool is fixed.
 * After the last cue, nothing new launches, so idle stays snow, stars, and aurora.
 */

import * as THREE from 'three'
import fireworksFrag from '../shaders/fireworks.frag?raw'
import fireworksVert from '../shaders/fireworks.vert?raw'
import { SHOTS } from '../app/shots'
import { StubVisualModule } from '../core/stubModule'
import { PALETTE } from '../core/palette'
import { MAX_CONCURRENT_FIREWORKS } from '../performance/QualityProfiles'
import { clamp01, effectGlow, mulberry32, readViewFrame } from './StarField'
import type { ShotId, IntroTimeline } from '../types/experience'
import type { SceneContext } from '../types/modules'
import type { QualityProfile } from '../types/performance'

export const MAX_FIREWORK_SLOTS = 2
export const MAX_FIREWORK_PARTICLES = 400

const fireworkShot = SHOTS.find((shot) => shot.id === 'fireworks-showcase')
export const FIREWORK_SHOT_SECONDS = fireworkShot
  ? (fireworkShot.endUs - fireworkShot.startUs) / 1_000_000
  : 8.816667

export interface FireworkCue {
  id: number
  at: number
  side: -1 | 1
  life: number
}

/**
 * Progress is inside fireworks-showcase (11.2s to the container end).
 * Shells: left ~11.5s, right ~12.7s, last shell ~15.7s, particles done by ~17.5s.
 * Low tier keeps the windows from overlapping. High tier may overlap a pair.
 */
export function fireworkCues(concurrent: number): FireworkCue[] {
  if (concurrent >= 2) {
    return [
      { id: 0, at: 0.034, side: -1, life: 0.2 },
      { id: 1, at: 0.17, side: 1, life: 0.22 },
      { id: 2, at: 0.45, side: -1, life: 0.18 },
      { id: 3, at: 0.51, side: 1, life: 0.2 },
    ]
  }
  return [
    { id: 0, at: 0.034, side: -1, life: 0.134 },
    { id: 1, at: 0.17, side: 1, life: 0.168 },
    { id: 2, at: 0.348, side: -1, life: 0.158 },
    { id: 3, at: 0.51, side: 1, life: 0.2 },
  ]
}

export function cueWindow(progress: number, cue: FireworkCue): 'before' | 'live' | 'after' {
  if (progress === Number.POSITIVE_INFINITY) return 'after'
  if (!Number.isFinite(progress)) return 'before'
  if (progress < cue.at) return 'before'
  if (progress > cue.at + cue.life) return 'after'
  return 'live'
}

export function fireworkActiveCounts(profile: QualityProfile): { slots: number; perSlot: number } {
  const perSlot = Number.isFinite(profile.fireworkParticleCount)
    ? Math.max(0, Math.min(MAX_FIREWORK_PARTICLES, Math.floor(profile.fireworkParticleCount)))
    : 0
  return { slots: MAX_CONCURRENT_FIREWORKS[profile.name], perSlot }
}

export interface FireworkPool {
  slots: number
  perSlot: number
  capacity: number
  live: Uint8Array
  age: Float32Array
  life: Float32Array
  side: Int8Array
  cueOfSlot: Int16Array
  positions: Float32Array
  velocities: Float32Array
  enabled: Float32Array
}

export function createFireworkPool(
  slots = MAX_FIREWORK_SLOTS,
  perSlot = MAX_FIREWORK_PARTICLES,
): FireworkPool {
  const capacity = slots * perSlot
  const cueOfSlot = new Int16Array(slots)
  cueOfSlot.fill(-1)
  return {
    slots,
    perSlot,
    capacity,
    live: new Uint8Array(slots),
    age: new Float32Array(slots),
    life: new Float32Array(slots),
    side: new Int8Array(slots),
    cueOfSlot,
    positions: new Float32Array(capacity * 3),
    velocities: new Float32Array(capacity * 3),
    enabled: new Float32Array(capacity),
  }
}

export function resetFireworkPool(pool: FireworkPool): void {
  pool.live.fill(0)
  pool.age.fill(0)
  pool.life.fill(0)
  pool.side.fill(0)
  pool.cueOfSlot.fill(-1)
  pool.enabled.fill(0)
  pool.velocities.fill(0)
}

export function findFreeFireworkSlot(pool: FireworkPool, activeSlots: number): number {
  const n = Math.min(Math.max(activeSlots, 0), pool.slots)
  for (let i = 0; i < n; i += 1) {
    if (pool.live[i] === 0) return i
  }
  return -1
}

export function releaseFireworkSlot(pool: FireworkPool, slot: number): void {
  if (slot < 0 || slot >= pool.slots) return
  pool.live[slot] = 0
  pool.cueOfSlot[slot] = -1
  pool.age[slot] = 0
  const base = slot * pool.perSlot
  for (let i = 0; i < pool.perSlot; i += 1) pool.enabled[base + i] = 0
}

export function launchFireworkSlot(
  pool: FireworkPool,
  slot: number,
  cueId: number,
  side: -1 | 1,
  life: number,
  originX: number,
  originY: number,
  originZ: number,
  speed: number,
  seed: number,
  count: number,
): void {
  const rand = mulberry32(seed)
  const n = Math.min(Math.max(count, 0), pool.perSlot)
  pool.live[slot] = 1
  pool.age[slot] = 0
  pool.life[slot] = life
  pool.side[slot] = side
  pool.cueOfSlot[slot] = cueId
  const base = slot * pool.perSlot
  for (let i = 0; i < pool.perSlot; i += 1) {
    const o = (base + i) * 3
    const enabled = i < n
    pool.enabled[base + i] = enabled ? 1 : 0
    pool.positions[o] = originX
    pool.positions[o + 1] = originY
    pool.positions[o + 2] = originZ
    if (!enabled) {
      pool.velocities[o] = 0
      pool.velocities[o + 1] = 0
      pool.velocities[o + 2] = 0
      continue
    }
    const theta = rand() * Math.PI * 2
    const sp = speed * (0.18 + rand() * 1.05)
    const vx = Math.cos(theta) * sp
    const vy = Math.sin(theta) * sp
    const vz = (rand() - 0.5) * sp * 0.15
    const kick = 0.05 + rand() * 0.07
    pool.velocities[o] = vx
    pool.velocities[o + 1] = vy
    pool.velocities[o + 2] = vz
    pool.positions[o] = originX + vx * kick
    pool.positions[o + 1] = originY + vy * kick
    pool.positions[o + 2] = originZ + vz * kick
  }
}

export function integrateFireworkSlot(
  pool: FireworkPool,
  slot: number,
  perSlot: number,
  dt: number,
  gravity: number,
): void {
  if (!(dt > 0) || pool.live[slot] !== 1) return
  const step = dt > 0.05 ? 0.05 : dt
  pool.age[slot] += step
  const base = slot * pool.perSlot
  const count = Math.min(Math.max(perSlot, 0), pool.perSlot)
  const pull = gravity * step
  for (let i = 0; i < count; i += 1) {
    const o = (base + i) * 3
    pool.velocities[o + 1] -= pull
    pool.positions[o] += pool.velocities[o] * step
    pool.positions[o + 1] += pool.velocities[o + 1] * step
    pool.positions[o + 2] += pool.velocities[o + 2] * step
  }
}

export function integrateFireworkPool(
  pool: FireworkPool,
  activeSlots: number,
  perSlot: number,
  dt: number,
  gravity: number,
): void {
  const slots = Math.min(Math.max(activeSlots, 0), pool.slots)
  for (let slot = 0; slot < slots; slot += 1) {
    integrateFireworkSlot(pool, slot, perSlot, dt, gravity)
  }
}

export function liveFireworkCount(pool: FireworkPool, activeSlots: number): number {
  const slots = Math.min(Math.max(activeSlots, 0), pool.slots)
  let count = 0
  for (let i = 0; i < slots; i += 1) if (pool.live[i] === 1) count += 1
  return count
}

const GRAVITY = 0.32

const LEFT_COLORS = rgbList([
  PALETTE.particle.roseGold,
  PALETTE.particle.gold,
  PALETTE.particle.champagne,
  PALETTE.particle.silver,
])
const RIGHT_COLORS = rgbList([
  PALETTE.particle.silver,
  PALETTE.particle.champagne,
  PALETTE.particle.gold,
  PALETTE.aurora.cyan,
])

function rgbList(hexes: readonly string[]): Array<[number, number, number]> {
  return hexes.map((hex) => {
    const color = new THREE.Color(hex)
    return [color.r, color.g, color.b]
  })
}

export class Fireworks extends StubVisualModule {
  private context: SceneContext | null = null
  private profile: QualityProfile | null = null
  private points: THREE.Points | null = null
  private geometry: THREE.BufferGeometry | null = null
  private material: THREE.ShaderMaterial | null = null
  private positionAttr: THREE.BufferAttribute | null = null
  private enabledAttr: THREE.BufferAttribute | null = null
  private colorAttr: THREE.BufferAttribute | null = null
  private pool = createFireworkPool()
  private cues = fireworkCues(1)
  private spent = [false, false, false, false, false, false, false, false]
  private progress = 0
  private activeSlots = 1
  private perSlot = 100
  private glow = 0.8
  private released = false
  private tracked = false

  constructor() {
    super('fireworks')
  }

  mount(context: SceneContext): void {
    this.release()
    this.released = false
    super.mount(context)
    if (!context.scene) return
    this.context = context
    const profile = this.profile ?? context.getQuality()
    this.applyProfile(profile)
    const colors = new Float32Array(this.pool.capacity * 3)
    const slots = new Float32Array(this.pool.capacity)
    const sizes = new Float32Array(this.pool.capacity)
    const rand = mulberry32(0xf17e)
    for (let s = 0; s < this.pool.slots; s += 1) {
      for (let i = 0; i < this.pool.perSlot; i += 1) {
        const index = s * this.pool.perSlot + i
        slots[index] = s
        sizes[index] = 0.8 + rand() * 1.7
      }
    }
    this.geometry = new THREE.BufferGeometry()
    this.positionAttr = new THREE.BufferAttribute(this.pool.positions, 3)
    this.positionAttr.setUsage(THREE.DynamicDrawUsage)
    this.enabledAttr = new THREE.BufferAttribute(this.pool.enabled, 1)
    this.enabledAttr.setUsage(THREE.DynamicDrawUsage)
    this.colorAttr = new THREE.BufferAttribute(colors, 3)
    this.colorAttr.setUsage(THREE.DynamicDrawUsage)
    this.geometry.setAttribute('position', this.positionAttr)
    this.geometry.setAttribute('aEnabled', this.enabledAttr)
    this.geometry.setAttribute('aColor', this.colorAttr)
    this.geometry.setAttribute('aSlot', new THREE.BufferAttribute(slots, 1))
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    this.material = new THREE.ShaderMaterial({
      name: 'Fireworks',
      vertexShader: fireworksVert,
      fragmentShader: fireworksFrag,
      uniforms: {
        uScale: { value: this.pointScale() },
        uAge0: { value: 0 },
        uAge1: { value: 0 },
        uLife0: { value: 1 },
        uLife1: { value: 1 },
        uLive0: { value: 0 },
        uLive1: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
    this.points = new THREE.Points(this.geometry, this.material)
    this.points.name = 'fireworks'
    this.points.frustumCulled = false
    this.points.renderOrder = 15
    this.points.visible = false
    this.geometry.setDrawRange(0, this.activeSlots * MAX_FIREWORK_PARTICLES)
    context.scene.add(this.points)
    this.track(context)
    this.syncUniforms()
  }

  update(timeSeconds: number, deltaSeconds: number): void {
    super.update(timeSeconds, deltaSeconds)
    if (!this.material || !this.positionAttr || !this.points) return
    this.material.uniforms.uScale.value = this.pointScale()
    const live = liveFireworkCount(this.pool, this.activeSlots)
    if (live === 0) {
      this.points.visible = false
      this.syncUniforms()
      return
    }
    integrateFireworkPool(this.pool, this.activeSlots, this.perSlot, deltaSeconds, GRAVITY)
    for (let slot = 0; slot < this.activeSlots; slot += 1) {
      if (this.pool.live[slot] === 1 && this.pool.age[slot] >= this.pool.life[slot]) {
        releaseFireworkSlot(this.pool, slot)
        if (this.enabledAttr) this.enabledAttr.needsUpdate = true
      }
    }
    this.positionAttr.needsUpdate = true
    this.points.visible = liveFireworkCount(this.pool, this.activeSlots) > 0
    this.syncUniforms()
  }

  setQuality(profile: QualityProfile): void {
    super.setQuality(profile)
    const previousSlots = this.activeSlots
    this.applyProfile(profile)
    if (this.material) this.material.uniforms.uScale.value = this.pointScale()
    if (this.activeSlots < previousSlots) {
      for (let slot = this.activeSlots; slot < previousSlots; slot += 1) {
        releaseFireworkSlot(this.pool, slot)
      }
      if (this.enabledAttr) this.enabledAttr.needsUpdate = true
    }
    this.syncUniforms()
  }

  setProgress(progress: number, shotId: ShotId): void {
    super.setProgress(progress, shotId)
    if (shotId !== 'fireworks-showcase') return
    this.sync(clamp01(progress))
  }

  applyTimeline(timeline: IntroTimeline): void {
    super.applyTimeline(timeline)
    this.sync(clamp01(timeline.fireworkTrigger))
  }

  dispose(): void {
    this.release()
    super.dispose()
  }

  private applyProfile(profile: QualityProfile): void {
    this.profile = profile
    this.glow = effectGlow(profile)
    const counts = fireworkActiveCounts(profile)
    this.activeSlots = counts.slots
    this.perSlot = counts.perSlot
    this.cues = fireworkCues(counts.slots)
    this.geometry?.setDrawRange(0, this.activeSlots * MAX_FIREWORK_PARTICLES)
  }

  private sync(progress: number): void {
    if (progress < this.progress - 0.0001) {
      resetFireworkPool(this.pool)
      this.spent.fill(false)
      if (this.enabledAttr) this.enabledAttr.needsUpdate = true
    }
    this.progress = progress
    const frame = this.context ? readViewFrame(this.context.camera) : null
    for (const cue of this.cues) {
      const window = cueWindow(progress, cue)
      if (window === 'after') {
        this.spent[cue.id] = true
        const existing = this.slotForCue(cue.id)
        if (existing >= 0) {
          releaseFireworkSlot(this.pool, existing)
          if (this.enabledAttr) this.enabledAttr.needsUpdate = true
        }
        continue
      }
      if (window !== 'live' || this.spent[cue.id]) continue
      const slot = findFreeFireworkSlot(this.pool, this.activeSlots)
      if (slot < 0 || !frame) continue
      const life = cue.life * FIREWORK_SHOT_SECONDS
      launchFireworkSlot(
        this.pool,
        slot,
        cue.id,
        cue.side,
        life,
        cue.side * frame.halfW * 0.58,
        frame.lookY + frame.halfH * 0.22,
        0.35,
        frame.halfW * 0.3,
        0x4100 + cue.id * 97 + (cue.side < 0 ? 1 : 2),
        this.perSlot,
      )
      this.paint(slot, cue.side)
      const age = ((progress - cue.at) / cue.life) * life
      let left = age
      while (left > 0.0001) {
        const step = Math.min(0.05, left)
        integrateFireworkSlot(this.pool, slot, this.perSlot, step, GRAVITY)
        left -= step
      }
      this.spent[cue.id] = true
      if (this.positionAttr) this.positionAttr.needsUpdate = true
      if (this.enabledAttr) this.enabledAttr.needsUpdate = true
      if (this.colorAttr) this.colorAttr.needsUpdate = true
    }
    if (this.points) this.points.visible = liveFireworkCount(this.pool, this.activeSlots) > 0
    this.syncUniforms()
  }

  private paint(slot: number, side: -1 | 1): void {
    if (!this.colorAttr) return
    const colors = side < 0 ? LEFT_COLORS : RIGHT_COLORS
    const rand = mulberry32(0x90 + slot + (side < 0 ? 3 : 9))
    const base = slot * this.pool.perSlot
    for (let i = 0; i < this.pool.perSlot; i += 1) {
      const color = colors[Math.floor(rand() * colors.length)]
      this.colorAttr.setXYZ(base + i, color[0], color[1], color[2])
    }
  }

  private slotForCue(cueId: number): number {
    for (let i = 0; i < this.pool.slots; i += 1) {
      if (this.pool.live[i] === 1 && this.pool.cueOfSlot[i] === cueId) return i
    }
    return -1
  }

  private syncUniforms(): void {
    if (!this.material) return
    const u = this.material.uniforms
    u.uAge0.value = this.pool.age[0]
    u.uAge1.value = this.pool.age[1]
    u.uLife0.value = this.pool.life[0] || 1
    u.uLife1.value = this.pool.life[1] || 1
    u.uLive0.value = this.pool.live[0]
    u.uLive1.value = this.pool.live[1]
  }

  private pointScale(): number {
    const cap = this.profile?.pixelRatioCap ?? 1
    const dpr = this.context?.renderer.getPixelRatio() || cap
    return 2.4 * Math.max(this.glow, 0.85) * Math.max(0.75, Math.min(dpr, cap))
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
    this.enabledAttr = null
    this.colorAttr = null
  }
}
