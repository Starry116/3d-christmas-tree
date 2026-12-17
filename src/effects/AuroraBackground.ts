/**
 * OWNER: agent-b.
 * Full-viewport aurora curtains. Flow stays in update(); the shot progress stays open.
 */

import * as THREE from 'three'
import auroraFrag from '../shaders/aurora.frag?raw'
import auroraVert from '../shaders/aurora.vert?raw'
import { StubVisualModule } from '../core/stubModule'
import { PALETTE } from '../core/palette'
import { effectGlow } from './StarField'
import type { SceneContext } from '../types/modules'
import type { QualityProfile } from '../types/performance'

function fullscreenTriangle(): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3),
  )
  return geometry
}

export class AuroraBackground extends StubVisualModule {
  private mesh: THREE.Mesh | null = null
  private geometry: THREE.BufferGeometry | null = null
  private material: THREE.ShaderMaterial | null = null
  private profile: QualityProfile | null = null
  private released = false
  private tracked = false

  constructor() {
    super('aurora-background')
  }

  mount(context: SceneContext): void {
    this.release()
    this.released = false
    super.mount(context)
    if (!context.scene) return
    const profile = this.profile ?? context.getQuality()
    this.profile = profile
    this.geometry = fullscreenTriangle()
    this.material = new THREE.ShaderMaterial({
      name: 'AuroraBackground',
      vertexShader: auroraVert,
      fragmentShader: auroraFrag,
      uniforms: {
        uTime: { value: 0 },
        uGlow: { value: effectGlow(profile) },
        uTeal: { value: new THREE.Color(PALETTE.aurora.teal) },
        uCyan: { value: new THREE.Color(PALETTE.aurora.cyan) },
        uViolet: { value: new THREE.Color(PALETTE.aurora.violet) },
        uGold: { value: new THREE.Color(PALETTE.particle.gold) },
      },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.NormalBlending,
      toneMapped: false,
    })
    this.mesh = new THREE.Mesh(this.geometry, this.material)
    this.mesh.name = 'aurora-background'
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = -30
    context.scene.add(this.mesh)
    this.track(context)
  }

  update(timeSeconds: number, deltaSeconds: number): void {
    super.update(timeSeconds, deltaSeconds)
    if (!this.material) return
    this.material.uniforms.uTime.value = timeSeconds
  }

  setQuality(profile: QualityProfile): void {
    super.setQuality(profile)
    this.profile = profile
    if (this.material) this.material.uniforms.uGlow.value = effectGlow(profile)
  }

  dispose(): void {
    this.release()
    super.dispose()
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
