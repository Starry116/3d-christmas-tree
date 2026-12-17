/**
 * OWNER: agent-a.
 * Red and gold spiral. ribbon-draw reveals it from the top downward.
 * update() only moves a slow brightness pulse.
 */

import * as THREE from 'three'
import { RIBBON_DRAW_DIRECTION } from '../app/shots'
import { StubVisualModule } from '../core/stubModule'
import { TREE_METRICS } from '../core/composition'
import { PALETTE } from '../core/palette'
import { clampUnit, treeOuterRadius } from './ParticleTree'
import ribbonFragment from '../shaders/ribbon.frag?raw'
import ribbonVertex from '../shaders/ribbon.vert?raw'
import type { IntroTimeline, ShotId } from '../types/experience'
import type { SceneContext } from '../types/modules'
import type { QualityProfile } from '../types/performance'

export const RIBBON_TURNS = 5

export interface RibbonSample {
  x: number
  y: number
  z: number
  radius: number
  height01: number
}

export interface RibbonLod {
  steps: number
  columns: number
  widthScale: number
}

interface RibbonUniforms {
  uDraw: { value: number }
  uTime: { value: number }
  uGlow: { value: number }
  uRed: { value: THREE.Color }
  uGold: { value: THREE.Color }
}

export function ribbonLod(profile: QualityProfile): RibbonLod {
  switch (profile.name) {
    case 'low':
      return { steps: 72, columns: 3, widthScale: 0.9 }
    case 'balanced':
      return { steps: 112, columns: 5, widthScale: 0.88 }
    case 'high':
      return { steps: 156, columns: 6, widthScale: 1 }
    case 'ultra':
      return { steps: 188, columns: 7, widthScale: 1 }
  }
}

export function ribbonGlow(profile: QualityProfile): number {
  if (profile.enableExtraGlow) return 1
  if (profile.enableBloom) return 0.65
  return 0
}

export function ribbonSample(along: number): RibbonSample {
  const t = clampUnit(along)
  const height01 = RIBBON_DRAW_DIRECTION === 'top-to-bottom' ? 1 - t : t
  const y = TREE_METRICS.baseY + TREE_METRICS.height * height01
  const radius = Math.max(0.03, treeOuterRadius(height01) * 0.9)
  const angle = t * RIBBON_TURNS * Math.PI * 2 - Math.PI / 2
  return {
    x: Math.cos(angle) * radius,
    y,
    z: Math.sin(angle) * radius,
    radius,
    height01,
  }
}

/** 1 once the draw head has passed this point on the way down. */
export function ribbonCoverage(along: number, draw: number): number {
  const point = clampUnit(along)
  const head = clampUnit(draw)
  if (head <= 0) return 0
  if (point <= head) return 1
  const edge = 0.02
  if (point >= head + edge) return 0
  return 1 - (point - head) / edge
}

export function ribbonWidth(along: number, widthScale: number): number {
  const t = clampUnit(along)
  const scale = Number.isFinite(widthScale) && widthScale > 0 ? widthScale : 1
  let width = (0.026 + t * 0.032) * scale
  if (t > 0.9) width *= 1 - ((t - 0.9) / 0.1) * 0.4
  return width
}

function sideAt(along: number): { x: number; y: number; z: number } {
  const dt = 0.008
  const before = ribbonSample(Math.max(0, along - dt))
  const after = ribbonSample(Math.min(1, along + dt))
  let tx = after.x - before.x
  let ty = after.y - before.y
  let tz = after.z - before.z
  const tangentLength = Math.hypot(tx, ty, tz) || 1
  tx /= tangentLength
  ty /= tangentLength
  tz /= tangentLength
  const center = ribbonSample(along)
  let rx = center.x
  let rz = center.z
  const radialLength = Math.hypot(rx, rz)
  if (radialLength > 1e-4) {
    rx /= radialLength
    rz /= radialLength
  } else {
    rx = 0
    rz = 1
  }
  let sx = ty * rz
  let sy = tz * rx - tx * rz
  let sz = -ty * rx
  if (sy < 0) {
    sx = -sx
    sy = -sy
    sz = -sz
  }
  const sideLength = Math.hypot(sx, sy, sz) || 1
  return { x: sx / sideLength, y: sy / sideLength, z: sz / sideLength }
}

export function buildRibbonGeometry(steps: number, columns: number, widthScale: number): THREE.BufferGeometry {
  const safeSteps = Math.max(8, Math.floor(steps))
  const safeColumns = Math.max(2, Math.floor(columns))
  const count = safeSteps * safeColumns
  const positions = new Float32Array(count * 3)
  const along = new Float32Array(count)
  const across = new Float32Array(count)
  for (let row = 0; row < safeSteps; row += 1) {
    const t = safeSteps === 1 ? 0 : row / (safeSteps - 1)
    const sample = ribbonSample(t)
    const side = sideAt(t)
    const half = ribbonWidth(t, widthScale) * 0.5
    for (let column = 0; column < safeColumns; column += 1) {
      const span = safeColumns === 1 ? 0 : (column / (safeColumns - 1)) * 2 - 1
      const vertex = row * safeColumns + column
      positions[vertex * 3] = sample.x + side.x * span * half
      positions[vertex * 3 + 1] = sample.y + side.y * span * half
      positions[vertex * 3 + 2] = sample.z + side.z * span * half
      along[vertex] = t
      across[vertex] = span
    }
  }
  const indices = new Uint16Array((safeSteps - 1) * (safeColumns - 1) * 6)
  let cursor = 0
  for (let row = 0; row < safeSteps - 1; row += 1) {
    for (let column = 0; column < safeColumns - 1; column += 1) {
      const a = row * safeColumns + column
      const b = a + 1
      const c = a + safeColumns
      const d = c + 1
      indices[cursor] = a
      indices[cursor + 1] = c
      indices[cursor + 2] = b
      indices[cursor + 3] = b
      indices[cursor + 4] = c
      indices[cursor + 5] = d
      cursor += 6
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('aAlong', new THREE.BufferAttribute(along, 1))
  geometry.setAttribute('aAcross', new THREE.BufferAttribute(across, 1))
  geometry.setIndex(new THREE.BufferAttribute(indices, 1))
  geometry.computeBoundingSphere()
  return geometry
}

export class SpiralRibbon extends StubVisualModule {
  private context: SceneContext | null = null
  private profile: QualityProfile | null = null
  private group: THREE.Group | null = null
  private mesh: THREE.Mesh | null = null
  private geometry: THREE.BufferGeometry | null = null
  private material: THREE.ShaderMaterial | null = null
  private uniforms: RibbonUniforms | null = null
  private draw = 0
  private lodKey = ''

  constructor() {
    super('spiral-ribbon')
  }

  getDraw(): number {
    return this.draw
  }

  mount(context: SceneContext): void {
    if (this.mounted) this.release()
    super.mount(context)
    this.context = context
    if (!this.profile && typeof context.getQuality === 'function') this.profile = context.getQuality()
    if (!context.scene || typeof context.scene.add !== 'function') return
    this.group = new THREE.Group()
    this.group.name = 'spiral-ribbon'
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
    if (nextKey !== this.lodKey) this.rebuild()
    else this.syncUniforms()
  }

  setProgress(progress: number, shotId: ShotId): void {
    if (this.disposed) return
    super.setProgress(progress, shotId)
    if (shotId !== 'ribbon-draw') return
    this.draw = clampUnit(progress)
    this.syncUniforms()
  }

  applyTimeline(timeline: IntroTimeline): void {
    if (this.disposed) return
    super.applyTimeline(timeline)
    this.draw = clampUnit(timeline.ribbonDrawProgress)
    this.syncUniforms()
  }

  dispose(): void {
    if (this.disposed) return
    this.release()
    super.dispose()
  }

  private rebuild(): void {
    if (!this.group || !this.context || !this.profile) return
    const lod = ribbonLod(this.profile)
    this.disposeMesh()
    this.lodKey = `${this.profile.name}:${this.profile.enableExtraGlow ? 1 : 0}:${this.profile.enableBloom ? 1 : 0}`
    this.uniforms = {
      uDraw: { value: this.draw },
      uTime: { value: 0 },
      uGlow: { value: ribbonGlow(this.profile) },
      uRed: { value: new THREE.Color(PALETTE.ribbon.red) },
      uGold: { value: new THREE.Color(PALETTE.particle.gold) },
    }
    this.geometry = buildRibbonGeometry(lod.steps, lod.columns, lod.widthScale)
    this.material = new THREE.ShaderMaterial({
      name: 'spiral-ribbon',
      uniforms: this.uniforms as unknown as { [uniform: string]: THREE.IUniform },
      vertexShader: ribbonVertex,
      fragmentShader: ribbonFragment,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
    })
    this.context.resources.track(this.geometry)
    this.context.resources.track(this.material)
    this.mesh = new THREE.Mesh(this.geometry, this.material)
    this.mesh.name = 'spiral-ribbon-mesh'
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 3
    this.group.add(this.mesh)
    this.syncUniforms()
  }

  private syncUniforms(): void {
    if (!this.uniforms) return
    this.uniforms.uDraw.value = this.draw
    if (this.profile) this.uniforms.uGlow.value = ribbonGlow(this.profile)
    if (this.mesh) this.mesh.visible = this.draw > 0.001
  }

  private disposeMesh(): void {
    this.mesh?.removeFromParent()
    this.geometry?.dispose()
    this.material?.dispose()
    this.mesh = null
    this.geometry = null
    this.material = null
    this.uniforms = null
  }

  private release(): void {
    this.disposeMesh()
    this.lodKey = ''
    this.group?.removeFromParent()
    this.group = null
    this.context = null
    this.draw = 0
  }
}
