/**
 * OWNER: agent-c.
 * Short gold burst after the gift opens. The clock is gift-session elapsed, fed by update(dt).
 * This is an interaction beat, not an intro shot. Do not add setTimeout or setInterval.
 */

import * as THREE from 'three'
import { GIFT_ANCHOR } from '../core/composition'
import { PALETTE } from '../core/palette'
import { StubVisualModule } from '../core/stubModule'
import {
  GIFT_EXPLOSION_SECONDS,
  giftSessionElapsed,
  giftSessionOpened,
} from '../objects/GiftBox'
import type { QualityProfile, QualityProfileName } from '../types/performance'
import type { SceneContext } from '../types/modules'

const MAX_PARTICLES = 120

const BURST_COUNT: Record<QualityProfileName, number> = {
  low: 36,
  balanced: 56,
  high: 84,
  ultra: MAX_PARTICLES,
}

const GOLD = new THREE.Color(PALETTE.particle.gold)
const CHAMPAGNE = new THREE.Color(PALETTE.particle.champagne)

export class GiftExplosion extends StubVisualModule {
  private context: Partial<SceneContext> | null = null
  private points: THREE.Points | null = null
  private geometry: THREE.BufferGeometry | null = null
  private material: THREE.PointsMaterial | null = null
  private readonly positions = new Float32Array(MAX_PARTICLES * 3)
  private readonly velocities = new Float32Array(MAX_PARTICLES * 3)
  private count = BURST_COUNT.low
  private attached = false

  constructor() {
    super('gift-explosion')
    for (let index = 0; index < MAX_PARTICLES; index += 1) {
      const angle = (index / MAX_PARTICLES) * Math.PI * 2
      const speed = 0.22 + (index % 5) * 0.035
      this.velocities[index * 3] = Math.cos(angle) * speed
      this.velocities[index * 3 + 1] = 0.42 + (index % 4) * 0.06
      this.velocities[index * 3 + 2] = Math.sin(angle) * speed * 0.85
    }
  }

  override mount(context: SceneContext): void {
    super.mount(context)
    this.context = context
    const quality = typeof context.getQuality === 'function' ? context.getQuality() : null
    if (quality) this.count = BURST_COUNT[quality.name]
    if (context.scene) this.build()
  }

  override update(timeSeconds: number, deltaSeconds: number): void {
    super.update(timeSeconds, deltaSeconds)
    this.renderBurst()
  }

  override setQuality(profile: QualityProfile): void {
    super.setQuality(profile)
    this.count = BURST_COUNT[profile.name]
    this.geometry?.setDrawRange(0, this.count)
  }

  override dispose(): void {
    this.detach()
    this.geometry?.dispose()
    this.material?.dispose()
    this.geometry = null
    this.material = null
    this.points = null
    this.context = null
    super.dispose()
  }

  isInScene(): boolean {
    return this.attached
  }

  private build(): void {
    if (this.points) return
    this.geometry = new THREE.BufferGeometry()
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3))
    const colors = new Float32Array(MAX_PARTICLES * 3)
    for (let index = 0; index < MAX_PARTICLES; index += 1) {
      const color = index % 3 === 0 ? CHAMPAGNE : GOLD
      colors[index * 3] = color.r
      colors[index * 3 + 1] = color.g
      colors[index * 3 + 2] = color.b
    }
    this.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    this.geometry.setDrawRange(0, this.count)
    this.material = new THREE.PointsMaterial({
      size: 0.045,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    })
    this.points = new THREE.Points(this.geometry, this.material)
    this.points.name = 'gift-explosion'
    this.points.position.set(GIFT_ANCHOR.position.x, GIFT_ANCHOR.position.y + 0.12, GIFT_ANCHOR.position.z)
    this.points.frustumCulled = false
    this.context?.resources?.track(this.geometry)
    this.context?.resources?.track(this.material)
  }

  private renderBurst(): void {
    if (!this.points || !this.geometry || !this.material) return
    if (!giftSessionOpened()) {
      this.detach()
      return
    }
    const elapsed = giftSessionElapsed()
    const t = Math.min(1, Math.max(0, elapsed / GIFT_EXPLOSION_SECONDS))
    if (t >= 1) {
      this.detach()
      return
    }
    for (let index = 0; index < this.count; index += 1) {
      const vx = this.velocities[index * 3]
      const vy = this.velocities[index * 3 + 1]
      const vz = this.velocities[index * 3 + 2]
      this.positions[index * 3] = vx * elapsed
      this.positions[index * 3 + 1] = vy * elapsed - 0.4 * elapsed * elapsed
      this.positions[index * 3 + 2] = vz * elapsed
    }
    const position = this.geometry.getAttribute('position')
    position.needsUpdate = true
    this.material.opacity = 1 - t
    this.material.size = 0.05 * (1 - t * 0.45)
    this.attach()
  }

  private attach(): void {
    const scene = this.context?.scene
    if (!scene || !this.points || this.attached) return
    scene.add(this.points)
    this.attached = true
  }

  private detach(): void {
    if (!this.points || !this.attached) return
    this.points.parent?.remove(this.points)
    this.attached = false
    if (this.material) this.material.opacity = 0
  }
}
