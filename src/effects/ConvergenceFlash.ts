/**
 * OWNER: agent-b.
 * Short center flash. Intensity is zero at both ends of the shot, so the frame cannot stay white.
 */

import * as THREE from 'three'
import convergenceFrag from '../shaders/convergence.frag?raw'
import convergenceVert from '../shaders/convergence.vert?raw'
import { StubVisualModule } from '../core/stubModule'
import { PALETTE } from '../core/palette'
import { effectGlow } from './StarField'
import type { ShotId, IntroTimeline } from '../types/experience'
import type { SceneContext } from '../types/modules'
import type { QualityProfile } from '../types/performance'

export function convergenceFlashIntensity(progress: number): number {
  if (!Number.isFinite(progress) || progress <= 0 || progress >= 1) return 0
  const attack = 0.28
  const raised = progress < attack ? progress / attack : (1 - progress) / (1 - attack)
  return Math.pow(Math.min(1, Math.max(0, raised)), 0.6)
}

export class ConvergenceFlash extends StubVisualModule {
  private mesh: THREE.Mesh | null = null
  private geometry: THREE.BufferGeometry | null = null
  private material: THREE.ShaderMaterial | null = null
  private profile: QualityProfile | null = null
  private released = false
  private tracked = false
  private intensity = 0

  constructor() {
    super('convergence-flash')
  }

  mount(context: SceneContext): void {
    this.release()
    this.released = false
    super.mount(context)
    if (!context.scene) return
    const profile = this.profile ?? context.getQuality()
    this.profile = profile
    this.geometry = new THREE.BufferGeometry()
    this.geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3),
    )
    this.material = new THREE.ShaderMaterial({
      name: 'ConvergenceFlash',
      vertexShader: convergenceVert,
      fragmentShader: convergenceFrag,
      uniforms: {
        uIntensity: { value: this.intensity },
        uGlow: { value: effectGlow(profile) },
        uWarm: { value: new THREE.Color(PALETTE.particle.champagne) },
        uCool: { value: new THREE.Color(PALETTE.particle.silver) },
      },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
    this.mesh = new THREE.Mesh(this.geometry, this.material)
    this.mesh.name = 'convergence-flash'
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 6
    this.mesh.visible = this.intensity > 0.001
    context.scene.add(this.mesh)
    this.track(context)
  }

  setQuality(profile: QualityProfile): void {
    super.setQuality(profile)
    this.profile = profile
    if (this.material) this.material.uniforms.uGlow.value = effectGlow(profile)
  }

  setProgress(progress: number, shotId: ShotId): void {
    super.setProgress(progress, shotId)
    if (shotId !== 'convergence-flash') return
    this.setIntensity(convergenceFlashIntensity(progress))
  }

  applyTimeline(timeline: IntroTimeline): void {
    super.applyTimeline(timeline)
    this.setIntensity(convergenceFlashIntensity(timeline.convergenceStrength))
  }

  dispose(): void {
    this.release()
    super.dispose()
  }

  private setIntensity(intensity: number): void {
    this.intensity = intensity
    if (!this.material || !this.mesh) return
    this.material.uniforms.uIntensity.value = intensity
    this.mesh.visible = intensity > 0.001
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
