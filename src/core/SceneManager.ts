/**
 * OWNER: controller.
 * One WebGLRenderer, one scene, one animation loop.
 * DPR is whatever the active quality profile allows.
 */

import * as THREE from 'three'
import type { ExperienceController } from '../app/ExperienceController'
import type { TypedEmit } from '../types/events'
import type { SceneContext } from '../types/modules'
import { CameraManager } from './CameraManager'
import { orientationFromAspect, type ViewportLayout } from './composition'
import { shouldRunLoop } from './frameTime'
import { CLEAR_COLOR } from './palette'
import { RendererManager } from './RendererManager'
import { ResizeManager } from './ResizeManager'
import { ResourceRegistry } from './ResourceRegistry'
import { readSafeAreaInsets } from './safeArea'

export interface SceneManagerOptions {
  host: HTMLElement
  bus: TypedEmit
  controller: ExperienceController
  showFallback: (message: string) => void
}

const FALLBACK_MESSAGE = '当前浏览器不支持 WebGL2，无法显示 Starlight Christmas。'

/** Scene actions for modules. skip() goes through ExperienceController.skip(), which calls IntroDirector.skip(). */
export function bindSceneActions(controller: ExperienceController): Pick<
  SceneContext,
  'skip' | 'openGift' | 'showBlessing' | 'closeBlessing'
> {
  return {
    skip: () => controller.skip(),
    openGift: (source) => controller.openGift(source),
    showBlessing: () => controller.showBlessing(),
    closeBlessing: () => controller.closeBlessing(),
  }
}

export class SceneManager {
  readonly scene = new THREE.Scene()
  readonly cameraManager = new CameraManager()
  readonly resources = new ResourceRegistry()
  private rendererManager: RendererManager | null = null
  private resizeManager: ResizeManager | null = null
  /** r187 deprecates THREE.Clock. Timer is the single performance.now() clock. */
  private readonly timer = new THREE.Timer()
  private abort: AbortController | null = null
  private loopAttached = false
  private discardNextDelta = true
  private mounted = false
  private layout: ViewportLayout = {
    width: 1,
    height: 1,
    aspect: 9 / 16,
    orientation: 'portrait',
    safeArea: { top: 0, right: 0, bottom: 0, left: 0 },
  }

  constructor(private readonly options: SceneManagerOptions) {
    this.scene.background = new THREE.Color(CLEAR_COLOR)
  }

  get camera(): THREE.PerspectiveCamera {
    return this.cameraManager.camera
  }

  get context(): SceneContext {
    if (!this.rendererManager) throw new Error('SceneManager 尚未挂载')
    const controller = this.options.controller
    return {
      renderer: this.rendererManager.renderer,
      scene: this.scene,
      camera: this.camera,
      resources: this.resources,
      bus: this.options.bus,
      getQuality: () => controller.getQuality(),
      getExperienceState: () => controller.getState(),
      getGiftAnchorPhase: () => controller.getGiftAnchorPhase(),
      getElapsed: () => controller.getElapsed(),
      ...bindSceneActions(controller),
    }
  }

  mount(): boolean {
    if (this.mounted) return this.rendererManager !== null
    this.mounted = true
    const canvas = document.createElement('canvas')
    this.options.host.appendChild(canvas)
    try {
      this.rendererManager = new RendererManager(canvas, this.options.bus, this.options.controller.getQuality())
    } catch {
      canvas.remove()
      this.options.showFallback(FALLBACK_MESSAGE)
      return false
    }
    this.options.controller.attachCameraRig(this.cameraManager.rig)
    this.options.controller.attachQualityRenderer((profile) => {
      this.rendererManager?.setQuality(profile)
      this.applySize()
    })
    this.resizeManager = new ResizeManager(this.options.host, () => {
      this.applySize()
    })
    this.resizeManager.mount()
    this.applySize()
    this.timer.connect(document)
    this.abort = new AbortController()
    document.addEventListener('visibilitychange', this.onVisibility, { signal: this.abort.signal })
    return true
  }

  startLoop(): void {
    if (!this.rendererManager || this.loopAttached || !shouldRunLoop(document.hidden)) return
    this.timer.reset()
    this.timer.update()
    this.discardNextDelta = true
    this.rendererManager.renderer.setAnimationLoop(this.onFrame)
    this.loopAttached = true
  }

  dispose(): void {
    this.abort?.abort()
    this.abort = null
    this.timer.disconnect()
    this.rendererManager?.renderer.setAnimationLoop(null)
    this.loopAttached = false
    this.resizeManager?.dispose()
    this.resizeManager = null
    this.resources.disposeAll()
    this.rendererManager?.dispose()
    this.rendererManager = null
  }

  private readonly onVisibility = (): void => {
    if (!this.rendererManager) return
    if (!shouldRunLoop(document.hidden)) {
      this.rendererManager.renderer.setAnimationLoop(null)
      this.loopAttached = false
      return
    }
    this.discardNextDelta = true
    this.timer.reset()
    this.startLoop()
  }

  private readonly onFrame = (timestamp?: number): void => {
    if (!this.rendererManager || !shouldRunLoop(document.hidden)) return
    this.timer.update(timestamp)
    const raw = this.timer.getDelta()
    const dt = this.discardNextDelta ? 0 : raw
    this.discardNextDelta = false
    this.options.controller.update(dt)
    this.cameraManager.apply(this.layout, this.options.controller.getIntroProgress())
    this.rendererManager.renderer.render(this.scene, this.camera)
  }

  private applySize(): void {
    if (!this.rendererManager) return
    const width = Math.max(1, this.options.host.clientWidth || window.innerWidth || 1)
    const height = Math.max(1, this.options.host.clientHeight || window.innerHeight || 1)
    const aspect = width / height
    this.layout = {
      width,
      height,
      aspect,
      orientation: orientationFromAspect(aspect),
      safeArea: readSafeAreaInsets(),
    }
    this.rendererManager.setSize(width, height)
    this.cameraManager.apply(this.layout, this.options.controller.getIntroProgress())
  }
}
