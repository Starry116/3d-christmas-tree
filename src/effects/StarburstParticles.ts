/**
 * OWNER: agent-b.
 * Radial streaks, then three loose arms that can hand off to the tree.
 * This module does not build a tree. Tree formation fades the arms.
 */

import * as THREE from 'three'
import starburstFrag from '../shaders/starburst.frag?raw'
import starburstVert from '../shaders/starburst.vert?raw'
import { StubVisualModule } from '../core/stubModule'
import { PALETTE } from '../core/palette'
import { clamp01, effectGlow, mulberry32, readViewFrame, smoothstep } from './StarField'
import type { ShotId, IntroTimeline } from '../types/experience'
import type { SceneContext } from '../types/modules'
import type { QualityProfile, QualityProfileName } from '../types/performance'

export const STARBURST_MAX = 1800

const BURST_COUNT: Record<QualityProfileName, number> = {
  low: 420,
  balanced: 760,
  high: 1200,
  ultra: 1800,
}

export function starburstBudget(profile: QualityProfile): number {
  return BURST_COUNT[profile.name]
}

export function starburstPhase(progress: number): { expand: number; curl: number } {
  const p = clamp01(progress)
  const expand = Math.pow(Math.min(1, p / 0.62), 0.5)
  const curlT = p <= 0.4 ? 0 : (p - 0.4) / 0.6
  return { expand, curl: smoothstep(curlT) }
}

/** Arms stay visible at the end of the burst until tree formation takes them away. */
export function starburstVisibility(progress: number, treeFormation: number): number {
  const p = clamp01(progress)
  const tree = clamp01(treeFormation)
  if (p <= 0) return 0
  const fadeIn = Math.min(1, p / 0.05)
  const settle = 1 - 0.15 * smoothstep(p <= 0.55 ? 0 : (p - 0.55) / 0.45)
  return fadeIn * settle * (1 - tree)
}

export class StarburstParticles extends StubVisualModule {
  private context: SceneContext | null = null
  private profile: QualityProfile | null = null
  private mesh: THREE.Mesh | null = null
  private geometry: THREE.BufferGeometry | null = null
  private material: THREE.ShaderMaterial | null = null
  private readonly origin = new THREE.Vector3()
  private progress = 0
  private tree = 0
  private glow = 0.8
  private released = false
  private tracked = false

  constructor() {
    super('starburst-particles')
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
    const verts = STARBURST_MAX * 6
    const positions = new Float32Array(verts * 3)
    const dirs = new Float32Array(verts * 3)
    const reach = new Float32Array(verts)
    const arms = new Float32Array(verts)
    const seeds = new Float32Array(verts)
    const ends = new Float32Array(verts)
    const sides = new Float32Array(verts)
    const colors = new Float32Array(verts * 3)
    const palette = burstColors()
    const rand = mulberry32(0xb457)
    const corner: Array<[number, number]> = [
      [0, -1],
      [0, 1],
      [1, 1],
      [0, -1],
      [1, 1],
      [1, -1],
    ]
    for (let i = 0; i < STARBURST_MAX; i += 1) {
      const angle = rand() * Math.PI * 2
      const dx = Math.cos(angle)
      const dy = Math.sin(angle)
      const dz = (rand() - 0.5) * 0.2
      const particleReach = 0.18 + rand() * 0.78
      const arm = i % 3
      const seed = rand()
      const rgb = palette[arm]
      for (let k = 0; k < 6; k += 1) {
        const v = i * 6 + k
        dirs[v * 3] = dx
        dirs[v * 3 + 1] = dy
        dirs[v * 3 + 2] = dz
        reach[v] = particleReach
        arms[v] = arm
        seeds[v] = seed
        ends[v] = corner[k][0]
        sides[v] = corner[k][1]
        colors[v * 3] = rgb[0]
        colors[v * 3 + 1] = rgb[1]
        colors[v * 3 + 2] = rgb[2]
      }
    }
    this.geometry = new THREE.BufferGeometry()
    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    this.geometry.setAttribute('aDir', new THREE.BufferAttribute(dirs, 3))
    this.geometry.setAttribute('aReach', new THREE.BufferAttribute(reach, 1))
    this.geometry.setAttribute('aArm', new THREE.BufferAttribute(arms, 1))
    this.geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1))
    this.geometry.setAttribute('aEnd', new THREE.BufferAttribute(ends, 1))
    this.geometry.setAttribute('aSide', new THREE.BufferAttribute(sides, 1))
    this.geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
    this.geometry.setDrawRange(0, starburstBudget(profile) * 6)
    this.material = new THREE.ShaderMaterial({
      name: 'StarburstParticles',
      vertexShader: starburstVert,
      fragmentShader: starburstFrag,
      uniforms: {
        uExpand: { value: 0 },
        uCurl: { value: 0 },
        uWidth: { value: 0.01 },
        uHalfW: { value: 1 },
        uHalfH: { value: 1 },
        uOrigin: { value: this.origin },
        uVisibility: { value: 0 },
        uTime: { value: 0 },
        uGlow: { value: this.glow },
      },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    })
    this.mesh = new THREE.Mesh(this.geometry, this.material)
    this.mesh.name = 'starburst-particles'
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 4
    this.mesh.visible = false
    context.scene.add(this.mesh)
    this.track(context)
    this.applyPhase()
  }

  update(timeSeconds: number, deltaSeconds: number): void {
    super.update(timeSeconds, deltaSeconds)
    if (!this.material || !this.context) return
    this.material.uniforms.uTime.value = timeSeconds
    const frame = readViewFrame(this.context.camera)
    this.material.uniforms.uHalfW.value = frame.halfW
    this.material.uniforms.uHalfH.value = frame.halfH
    this.origin.set(0, frame.lookY, 0.08)
  }

  setQuality(profile: QualityProfile): void {
    super.setQuality(profile)
    this.profile = profile
    this.glow = effectGlow(profile)
    this.geometry?.setDrawRange(0, starburstBudget(profile) * 6)
    if (this.material) this.material.uniforms.uGlow.value = this.glow
    this.applyPhase()
  }

  setProgress(progress: number, shotId: ShotId): void {
    super.setProgress(progress, shotId)
    if (shotId !== 'starburst') return
    this.progress = clamp01(progress)
    this.applyPhase()
  }

  applyTimeline(timeline: IntroTimeline): void {
    super.applyTimeline(timeline)
    this.progress = clamp01(timeline.starburstProgress)
    this.tree = clamp01(timeline.treeFormationProgress)
    this.applyPhase()
  }

  dispose(): void {
    this.release()
    super.dispose()
  }

  private applyPhase(): void {
    if (!this.material || !this.mesh) return
    const phase = starburstPhase(this.progress)
    const visibility = starburstVisibility(this.progress, this.tree)
    const frame = this.context ? readViewFrame(this.context.camera) : { halfW: 1, halfH: 1, lookY: 0.9, aspect: 1 }
    this.material.uniforms.uExpand.value = phase.expand
    this.material.uniforms.uCurl.value = phase.curl
    this.material.uniforms.uVisibility.value = visibility
    this.material.uniforms.uHalfW.value = frame.halfW
    this.material.uniforms.uHalfH.value = frame.halfH
    this.material.uniforms.uWidth.value = Math.max(frame.halfW, 0.05) * (0.0034 + phase.curl * 0.004) * this.glow
    this.material.uniforms.uGlow.value = this.glow
    this.origin.set(0, frame.lookY, 0.08)
    this.mesh.visible = visibility > 0.01
  }

  private track(context: SceneContext): void {
    if (this.tracked) return
    this.tracked = true
    context.resources.track({ dispose: () => this.release() })
  }

  private release(): void {
    if (this.released) return
    this.released = true
    this.mesh?.removeFromParent()
    this.geometry?.dispose()
    this.material?.dispose()
    this.mesh = null
    this.geometry = null
    this.material = null
  }
}

function burstColors(): Array<[number, number, number]> {
  const silver = new THREE.Color(PALETTE.particle.silver)
  const gold = new THREE.Color(PALETTE.particle.gold)
  const red = new THREE.Color(PALETTE.comet.red)
  return [
    [silver.r, silver.g, silver.b],
    [gold.r, gold.g, gold.b],
    [red.r, red.g, red.b],
  ]
}
