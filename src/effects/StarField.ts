/**
 * OWNER: agent-b.
 * Sparse night stars. Shot aurora-starfield stays visible; twinkle is continuous.
 * Comet progress only stretches them. It does not build a second timeline.
 */

import * as THREE from 'three'
import { StubVisualModule } from '../core/stubModule'
import { PALETTE } from '../core/palette'
import type { PerspectiveCamera } from 'three'
import type { ShotId, IntroTimeline } from '../types/experience'
import type { SceneContext } from '../types/modules'
import type { QualityProfile } from '../types/performance'

export const STAR_CAPACITY = 1000

const STAR_VERT = /* glsl */ `
attribute float aPhase;
attribute float aSize;
attribute vec3 aColor;
uniform float uTime;
uniform float uScale;
uniform float uStreak;
uniform float uLookY;
varying vec3 vColor;
varying float vTwinkle;

void main() {
  float twinkle = 0.55 + 0.45 * sin(uTime * (1.15 + aPhase * 2.2) + aPhase * 6.2831853);
  vTwinkle = twinkle;
  vColor = aColor;
  vec3 origin = vec3(0.0, uLookY, 0.0);
  vec3 dir = position - origin;
  float warp = uStreak * fract(uTime * 0.11 + aPhase);
  vec3 pos = position + dir * warp * 0.48;
  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
  gl_PointSize = clamp(aSize * uScale * twinkle * (1.0 + uStreak * 0.35) * (42.0 / max(-mvPosition.z, 0.2)), 1.0, 7.0);
  gl_Position = projectionMatrix * mvPosition;
}
`

const STAR_FRAG = /* glsl */ `
varying vec3 vColor;
varying float vTwinkle;

void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = dot(p, p);
  if (r > 1.0) discard;
  float alpha = (1.0 - smoothstep(0.05, 1.0, r)) * vTwinkle;
  gl_FragColor = vec4(vColor, alpha);
}
`

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0
  if (value <= 0) return 0
  if (value >= 1) return 1
  return value
}

export function smoothstep(value: number): number {
  const t = clamp01(value)
  return t * t * (3 - 2 * t)
}

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Glow scale from the profile toggles. Not a measured frame time. */
export function effectGlow(profile: QualityProfile): number {
  const extra = profile.enableExtraGlow ? 1.22 : 0.8
  const bloom = profile.enableBloom ? 1.12 : 1
  const dpr = profile.pixelRatioCap <= 1 ? 0.88 : 1
  return extra * bloom * dpr
}

export function starBudget(profile: QualityProfile): number {
  if (!Number.isFinite(profile.ambientParticleCount)) return 0
  return Math.max(0, Math.min(STAR_CAPACITY, Math.floor(profile.ambientParticleCount)))
}

export interface ViewFrame {
  lookY: number
  halfW: number
  halfH: number
  aspect: number
}

export function readViewFrame(camera: PerspectiveCamera): ViewFrame {
  const lookY = Number.isFinite(camera.position.y) ? camera.position.y : 0.9
  const dist = Number.isFinite(camera.position.z) ? Math.max(0.1, Math.abs(camera.position.z)) : 8
  const fov = Number.isFinite(camera.fov) && camera.fov > 0 ? camera.fov : 32
  const halfH = Math.tan((fov * Math.PI) / 360) * dist
  const aspect = Number.isFinite(camera.aspect) && camera.aspect > 0 ? camera.aspect : 9 / 16
  return { lookY, halfH, halfW: halfH * aspect, aspect }
}

export class StarField extends StubVisualModule {
  private context: SceneContext | null = null
  private profile: QualityProfile | null = null
  private points: THREE.Points | null = null
  private geometry: THREE.BufferGeometry | null = null
  private material: THREE.ShaderMaterial | null = null
  private positions: Float32Array | null = null
  private positionAttr: THREE.BufferAttribute | null = null
  private released = false
  private tracked = false
  private seededAspect = -1
  private streak = 0
  private glow = 0.8
  private alive = 0

  constructor() {
    super('star-field')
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
    this.alive = starBudget(profile)
    this.positions = new Float32Array(STAR_CAPACITY * 3)
    const phases = new Float32Array(STAR_CAPACITY)
    const sizes = new Float32Array(STAR_CAPACITY)
    const colors = new Float32Array(STAR_CAPACITY * 3)
    const silver = new THREE.Color(PALETTE.particle.silver)
    const champagne = new THREE.Color(PALETTE.particle.champagne)
    const rand = mulberry32(0x51a2)
    for (let i = 0; i < STAR_CAPACITY; i += 1) {
      phases[i] = rand()
      sizes[i] = 0.45 + rand() * 0.9
      const warm = rand() > 0.72
      colors[i * 3] = warm ? champagne.r : silver.r
      colors[i * 3 + 1] = warm ? champagne.g : silver.g
      colors[i * 3 + 2] = warm ? champagne.b : silver.b
    }
    this.geometry = new THREE.BufferGeometry()
    this.positionAttr = new THREE.BufferAttribute(this.positions, 3)
    this.positionAttr.setUsage(THREE.DynamicDrawUsage)
    this.geometry.setAttribute('position', this.positionAttr)
    this.geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    this.geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
    this.geometry.setDrawRange(0, this.alive)
    this.material = new THREE.ShaderMaterial({
      name: 'StarField',
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uScale: { value: this.pointScale(context) },
        uStreak: { value: this.streak },
        uLookY: { value: 0.9 },
      },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
    this.points = new THREE.Points(this.geometry, this.material)
    this.points.name = 'star-field'
    this.points.frustumCulled = false
    this.points.renderOrder = -20
    context.scene.add(this.points)
    this.track(context)
    this.seed(readViewFrame(context.camera))
  }

  update(timeSeconds: number, deltaSeconds: number): void {
    super.update(timeSeconds, deltaSeconds)
    if (!this.material || !this.context) return
    const frame = readViewFrame(this.context.camera)
    this.material.uniforms.uTime.value = timeSeconds
    this.material.uniforms.uLookY.value = frame.lookY
    this.material.uniforms.uScale.value = this.pointScale(this.context)
    this.material.uniforms.uStreak.value = this.streak
    if (Math.abs(frame.aspect - this.seededAspect) > 0.04) this.seed(frame)
  }

  setQuality(profile: QualityProfile): void {
    super.setQuality(profile)
    this.profile = profile
    this.glow = effectGlow(profile)
    this.alive = starBudget(profile)
    this.geometry?.setDrawRange(0, this.alive)
    if (this.material) this.material.uniforms.uScale.value = this.pointScale(this.context)
    if (this.context) this.seed(readViewFrame(this.context.camera))
  }

  setProgress(progress: number, shotId: ShotId): void {
    super.setProgress(progress, shotId)
  }

  applyTimeline(timeline: IntroTimeline): void {
    super.applyTimeline(timeline)
    this.streak = clamp01(timeline.cometProgress) * (1 - clamp01(timeline.convergenceStrength))
    if (this.material) this.material.uniforms.uStreak.value = this.streak
  }

  dispose(): void {
    this.release()
    super.dispose()
  }

  private seed(frame: ViewFrame): void {
    if (!this.positions || !this.positionAttr) return
    const rand = mulberry32(0x51a2)
    for (let i = 0; i < STAR_CAPACITY; i += 1) {
      const angle = rand() * Math.PI * 2
      const radius = 0.28 + Math.sqrt(rand()) * 0.72
      const depth = -4.5 - rand() * 8.0
      this.positions[i * 3] = Math.cos(angle) * frame.halfW * radius
      this.positions[i * 3 + 1] = frame.lookY + Math.sin(angle) * frame.halfH * radius * 0.92
      this.positions[i * 3 + 2] = depth
    }
    this.positionAttr.needsUpdate = true
    this.seededAspect = frame.aspect
  }

  private track(context: SceneContext): void {
    if (this.tracked) return
    this.tracked = true
    context.resources.track({ dispose: () => this.release() })
  }

  private pointScale(context: SceneContext | null): number {
    const dpr = context?.renderer.getPixelRatio() || this.profile?.pixelRatioCap || 1
    return this.glow * Math.max(0.75, Math.min(dpr, this.profile?.pixelRatioCap || dpr))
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
    this.positions = null
  }
}
