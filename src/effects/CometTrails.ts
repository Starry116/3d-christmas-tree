/**
 * OWNER: agent-b.
 * Red, gold, and cool-white ribbons spiral into the safe center.
 * Path comes from comet progress. Convergence fades them. Sparkle is continuous.
 */

import * as THREE from 'three'
import cometFrag from '../shaders/comet.frag?raw'
import cometVert from '../shaders/comet.vert?raw'
import { StubVisualModule } from '../core/stubModule'
import { PALETTE } from '../core/palette'
import {
  clamp01,
  effectGlow,
  readViewFrame,
  smoothstep,
  type ViewFrame,
} from './StarField'
import type { ShotId, IntroTimeline } from '../types/experience'
import type { SceneContext } from '../types/modules'
import type { QualityProfile, QualityProfileName } from '../types/performance'

export const COMET_GROUPS = 3
export const COMET_SAMPLE_MAX = 128

const SAMPLE_COUNT: Record<QualityProfileName, number> = {
  low: 40,
  balanced: 72,
  high: 104,
  ultra: 128,
}

const PHASE = [0.4, 0.4 + (Math.PI * 2) / 3, 0.4 + (Math.PI * 4) / 3]
const CHIRALITY = [1, 1, 1]

const HEAD_VERT = /* glsl */ `
attribute vec3 aColor;
uniform float uScale;
uniform float uOpacity;
varying vec3 vColor;
varying float vOpacity;

void main() {
  vColor = aColor;
  vOpacity = uOpacity;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = clamp(uScale * uOpacity * (260.0 / max(-mvPosition.z, 0.2)), 1.0, 64.0);
  gl_Position = projectionMatrix * mvPosition;
}
`

const HEAD_FRAG = /* glsl */ `
varying vec3 vColor;
varying float vOpacity;

void main() {
  vec2 p = gl_PointCoord - 0.5;
  float r = length(p);
  float core = smoothstep(0.5, 0.0, r);
  float cross = smoothstep(0.08, 0.0, abs(p.x)) + smoothstep(0.08, 0.0, abs(p.y));
  float alpha = max(core, cross * 0.55) * vOpacity;
  if (alpha < 0.02) discard;
  gl_FragColor = vec4(vColor * alpha, alpha);
}
`

export function cometSampleCount(profile: QualityProfile): number {
  return SAMPLE_COUNT[profile.name]
}

/** 1 at the outer tail when progress is 0, near 0 once the trails have converged. */
export function cometRadial(progress: number, along: number): number {
  const shrink = 1 - smoothstep(clamp01(progress))
  const tail = 1 - clamp01(along)
  return shrink * (0.28 + 0.72 * tail) + 0.02 * (1 - shrink)
}

export interface CometPoint {
  x: number
  y: number
  z: number
}

export function sampleComet(
  input: {
    group: number
    along: number
    progress: number
    lookY: number
    halfW: number
    halfH: number
  },
  out: CometPoint,
): CometPoint {
  const radial = cometRadial(input.progress, input.along)
  const spin = smoothstep(clamp01(input.progress)) * Math.PI * 1.25
  const group = ((Math.floor(input.group) % COMET_GROUPS) + COMET_GROUPS) % COMET_GROUPS
  const along = clamp01(input.along)
  const angle = PHASE[group] + CHIRALITY[group] * (spin + (1 - along) * 1.5)
  out.x = Math.cos(angle) * input.halfW * 0.8 * radial
  out.y = input.lookY + Math.sin(angle) * input.halfH * 0.66 * radial
  out.z = -0.3 + along * 0.22
  return out
}

export class CometTrails extends StubVisualModule {
  private context: SceneContext | null = null
  private profile: QualityProfile | null = null
  private group: THREE.Group | null = null
  private geometry: THREE.BufferGeometry | null = null
  private material: THREE.ShaderMaterial | null = null
  private headGeometry: THREE.BufferGeometry | null = null
  private headMaterial: THREE.ShaderMaterial | null = null
  private positions = new Float32Array(COMET_SAMPLE_MAX * COMET_GROUPS * 2 * 3)
  private headPositions = new Float32Array(COMET_GROUPS * 3)
  private indices = new Uint16Array((COMET_SAMPLE_MAX - 1) * COMET_GROUPS * 6)
  private positionAttr: THREE.BufferAttribute | null = null
  private headAttr: THREE.BufferAttribute | null = null
  private indexAttr: THREE.BufferAttribute | null = null
  private readonly scratchA: CometPoint = { x: 0, y: 0, z: 0 }
  private readonly scratchB: CometPoint = { x: 0, y: 0, z: 0 }
  private samples = SAMPLE_COUNT.low
  private progress = 0
  private convergence = 0
  private glow = 0.8
  private released = false
  private tracked = false
  private layoutAspect = Number.NaN
  private layoutHalfW = Number.NaN
  private layoutHalfH = Number.NaN
  private layoutLookY = Number.NaN

  constructor() {
    super('comet-trails')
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
    this.samples = cometSampleCount(profile)
    this.geometry = new THREE.BufferGeometry()
    this.positionAttr = new THREE.BufferAttribute(this.positions, 3)
    this.positionAttr.setUsage(THREE.DynamicDrawUsage)
    this.geometry.setAttribute('position', this.positionAttr)
    const along = new Float32Array(COMET_SAMPLE_MAX * COMET_GROUPS * 2)
    const across = new Float32Array(COMET_SAMPLE_MAX * COMET_GROUPS * 2)
    const colors = new Float32Array(COMET_SAMPLE_MAX * COMET_GROUPS * 2 * 3)
    this.geometry.setAttribute('aAlong', new THREE.BufferAttribute(along, 1))
    this.geometry.setAttribute('aAcross', new THREE.BufferAttribute(across, 1))
    this.geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
    this.indexAttr = new THREE.BufferAttribute(this.indices, 1)
    this.geometry.setIndex(this.indexAttr)
    this.material = new THREE.ShaderMaterial({
      name: 'CometTrails',
      vertexShader: cometVert,
      fragmentShader: cometFrag,
      uniforms: {
        uOpacity: { value: 1 },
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
    const ribbon = new THREE.Mesh(this.geometry, this.material)
    ribbon.name = 'comet-ribbons'
    ribbon.frustumCulled = false
    ribbon.renderOrder = 2
    this.headGeometry = new THREE.BufferGeometry()
    this.headAttr = new THREE.BufferAttribute(this.headPositions, 3)
    this.headAttr.setUsage(THREE.DynamicDrawUsage)
    this.headGeometry.setAttribute('position', this.headAttr)
    const headColors = new Float32Array(COMET_GROUPS * 3)
    const palette = cometColors()
    for (let g = 0; g < COMET_GROUPS; g += 1) {
      headColors[g * 3] = palette[g][0]
      headColors[g * 3 + 1] = palette[g][1]
      headColors[g * 3 + 2] = palette[g][2]
    }
    this.headGeometry.setAttribute('aColor', new THREE.BufferAttribute(headColors, 3))
    this.headMaterial = new THREE.ShaderMaterial({
      name: 'CometHeads',
      vertexShader: HEAD_VERT,
      fragmentShader: HEAD_FRAG,
      uniforms: {
        uScale: { value: this.pointScale() },
        uOpacity: { value: 1 },
      },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
    const heads = new THREE.Points(this.headGeometry, this.headMaterial)
    heads.name = 'comet-heads'
    heads.frustumCulled = false
    heads.renderOrder = 3
    this.group = new THREE.Group()
    this.group.name = 'comet-trails'
    this.group.add(ribbon, heads)
    context.scene.add(this.group)
    this.track(context)
    this.rebuildStatic()
    this.writeRibbon(readViewFrame(context.camera))
  }

  update(timeSeconds: number, deltaSeconds: number): void {
    super.update(timeSeconds, deltaSeconds)
    if (!this.material || !this.context) return
    this.material.uniforms.uTime.value = timeSeconds
    const frame = readViewFrame(this.context.camera)
    if (this.frameChanged(frame)) this.writeRibbon(frame)
  }

  setQuality(profile: QualityProfile): void {
    super.setQuality(profile)
    this.profile = profile
    this.glow = effectGlow(profile)
    this.samples = cometSampleCount(profile)
    if (this.material) this.material.uniforms.uGlow.value = this.glow
    if (this.headMaterial) this.headMaterial.uniforms.uScale.value = this.pointScale()
    if (!this.geometry) return
    this.rebuildStatic()
    if (this.context) this.writeRibbon(readViewFrame(this.context.camera))
  }

  setProgress(progress: number, shotId: ShotId): void {
    super.setProgress(progress, shotId)
    if (shotId !== 'comet-converge') return
    this.progress = clamp01(progress)
    this.refresh()
  }

  applyTimeline(timeline: IntroTimeline): void {
    super.applyTimeline(timeline)
    this.progress = clamp01(timeline.cometProgress)
    this.convergence = clamp01(timeline.convergenceStrength)
    this.refresh()
  }

  dispose(): void {
    this.release()
    super.dispose()
  }

  private refresh(): void {
    const opacity = 1 - this.convergence
    if (this.material) this.material.uniforms.uOpacity.value = opacity
    if (this.headMaterial) this.headMaterial.uniforms.uOpacity.value = opacity
    if (this.group) this.group.visible = opacity > 0.01
    if (!this.context || opacity <= 0) return
    this.writeRibbon(readViewFrame(this.context.camera))
  }

  private rebuildStatic(): void {
    if (!this.geometry || !this.indexAttr) return
    const alongAttr = this.geometry.getAttribute('aAlong') as THREE.BufferAttribute
    const acrossAttr = this.geometry.getAttribute('aAcross') as THREE.BufferAttribute
    const colorAttr = this.geometry.getAttribute('aColor') as THREE.BufferAttribute
    const palette = cometColors()
    const samples = this.samples
    for (let g = 0; g < COMET_GROUPS; g += 1) {
      for (let i = 0; i < samples; i += 1) {
        const along = samples === 1 ? 1 : i / (samples - 1)
        const left = (g * samples + i) * 2
        alongAttr.setX(left, along)
        alongAttr.setX(left + 1, along)
        acrossAttr.setX(left, 0)
        acrossAttr.setX(left + 1, 1)
        for (let side = 0; side < 2; side += 1) {
          colorAttr.setXYZ(left + side, palette[g][0], palette[g][1], palette[g][2])
        }
      }
    }
    alongAttr.needsUpdate = true
    acrossAttr.needsUpdate = true
    colorAttr.needsUpdate = true
    let cursor = 0
    for (let g = 0; g < COMET_GROUPS; g += 1) {
      for (let i = 0; i < samples - 1; i += 1) {
        const a = (g * samples + i) * 2
        this.indices[cursor] = a
        this.indices[cursor + 1] = a + 1
        this.indices[cursor + 2] = a + 2
        this.indices[cursor + 3] = a + 1
        this.indices[cursor + 4] = a + 3
        this.indices[cursor + 5] = a + 2
        cursor += 6
      }
    }
    this.indexAttr.needsUpdate = true
    this.geometry.setDrawRange(0, cursor)
  }

  private writeRibbon(frame: ViewFrame): void {
    if (!this.positionAttr || !this.headAttr) return
    const samples = this.samples
    const widthBase = Math.max(frame.halfW, 0.05) * 0.055 * Math.max(this.glow, 0.85)
    for (let g = 0; g < COMET_GROUPS; g += 1) {
      for (let i = 0; i < samples; i += 1) {
        const along = samples === 1 ? 1 : i / (samples - 1)
        const curr = sampleComet(
          { group: g, along, progress: this.progress, lookY: frame.lookY, halfW: frame.halfW, halfH: frame.halfH },
          this.scratchA,
        )
        const next = sampleComet(
          {
            group: g,
            along: Math.min(1, along + 1 / Math.max(samples, 2)),
            progress: this.progress,
            lookY: frame.lookY,
            halfW: frame.halfW,
            halfH: frame.halfH,
          },
          this.scratchB,
        )
        let tx = next.x - curr.x
        let ty = next.y - curr.y
        const span = Math.hypot(tx, ty) || 1
        tx /= span
        ty /= span
        const nx = -ty
        const ny = tx
        const width = widthBase * (0.4 + along * 1.15)
        const left = (g * samples + i) * 2
        this.positions[left * 3] = curr.x + nx * width
        this.positions[left * 3 + 1] = curr.y + ny * width
        this.positions[left * 3 + 2] = curr.z
        this.positions[(left + 1) * 3] = curr.x - nx * width
        this.positions[(left + 1) * 3 + 1] = curr.y - ny * width
        this.positions[(left + 1) * 3 + 2] = curr.z
      }
      const head = sampleComet(
        { group: g, along: 1, progress: this.progress, lookY: frame.lookY, halfW: frame.halfW, halfH: frame.halfH },
        this.scratchA,
      )
      this.headPositions[g * 3] = head.x
      this.headPositions[g * 3 + 1] = head.y
      this.headPositions[g * 3 + 2] = head.z
    }
    this.positionAttr.needsUpdate = true
    this.headAttr.needsUpdate = true
    this.layoutAspect = frame.aspect
    this.layoutHalfW = frame.halfW
    this.layoutHalfH = frame.halfH
    this.layoutLookY = frame.lookY
  }

  private frameChanged(frame: ViewFrame): boolean {
    return (
      Math.abs(frame.aspect - this.layoutAspect) > 0.002 ||
      Math.abs(frame.halfW - this.layoutHalfW) > 0.002 ||
      Math.abs(frame.halfH - this.layoutHalfH) > 0.002 ||
      Math.abs(frame.lookY - this.layoutLookY) > 0.002
    )
  }

  private pointScale(): number {
    const cap = this.profile?.pixelRatioCap ?? 1
    const dpr = this.context?.renderer.getPixelRatio() || cap
    return 34 * this.glow * Math.max(0.75, Math.min(dpr, cap))
  }

  private track(context: SceneContext): void {
    if (this.tracked) return
    this.tracked = true
    context.resources.track({ dispose: () => this.release() })
  }

  private release(): void {
    if (this.released) return
    this.released = true
    this.group?.removeFromParent()
    this.geometry?.dispose()
    this.material?.dispose()
    this.headGeometry?.dispose()
    this.headMaterial?.dispose()
    this.group = null
    this.geometry = null
    this.material = null
    this.headGeometry = null
    this.headMaterial = null
    this.positionAttr = null
    this.headAttr = null
    this.indexAttr = null
  }
}

function cometColors(): Array<[number, number, number]> {
  const red = new THREE.Color(PALETTE.comet.red).lerp(new THREE.Color(PALETTE.particle.champagne), 0.28)
  red.multiplyScalar(1.35)
  const gold = new THREE.Color(PALETTE.comet.gold)
  const cool = new THREE.Color(PALETTE.comet.coolWhite)
  return [
    [red.r, red.g, red.b],
    [gold.r, gold.g, gold.b],
    [cool.r, cool.g, cool.b],
  ]
}
