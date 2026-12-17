/** OWNER: controller. Creates the only WebGLRenderer. DPR comes from the quality profile. */

import * as THREE from 'three'
import { CLEAR_COLOR } from './palette'
import { resolvePixelRatio } from './pixelRatio'
import type { TypedEmit } from '../types/events'
import type { QualityProfile } from '../types/performance'

export function isWebGL2Available(): boolean {
  if (typeof document === 'undefined') return false
  try {
    const probe = document.createElement('canvas')
    const gl = probe.getContext('webgl2')
    if (!gl) return false
    const lose = gl.getExtension('WEBGL_lose_context')
    lose?.loseContext()
    return true
  } catch {
    return false
  }
}

export class RendererManager {
  readonly renderer: THREE.WebGLRenderer
  private profile: QualityProfile

  constructor(canvas: HTMLCanvasElement, bus: TypedEmit, profile: QualityProfile) {
    if (!isWebGL2Available()) {
      throw new Error('webgl2-unavailable')
    }
    this.profile = profile
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      failIfMajorPerformanceCaveat: false,
    })
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.NoToneMapping
    this.renderer.setClearColor(CLEAR_COLOR, 1)
    this.applyPixelRatio()
    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault()
      bus.emit('webgl:context-lost', { phase: 'lost' })
    })
    canvas.addEventListener('webglcontextrestored', () => {
      bus.emit('webgl:context-lost', { phase: 'restored' })
    })
  }

  setQuality(profile: QualityProfile): void {
    this.profile = profile
    this.applyPixelRatio()
  }

  setSize(width: number, height: number): void {
    this.applyPixelRatio()
    this.renderer.setSize(Math.max(1, width), Math.max(1, height), false)
  }

  dispose(): void {
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }

  private applyPixelRatio(): void {
    const devicePixelRatio = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1
    this.renderer.setPixelRatio(resolvePixelRatio(devicePixelRatio, this.profile.pixelRatioCap))
  }
}
