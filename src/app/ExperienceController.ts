/**
 * OWNER: controller.
 * boot → intro → idle, skip jumps to the finished intro, blessing only after idle.
 * Sharing does not open a backend session.
 */

import { DEFAULT_BLESSING } from '../core/blessings'
import type { CameraRig } from '../core/CameraRig'
import { acceptFrameDelta } from '../core/frameTime'
import { DeviceDetector } from '../performance/DeviceDetector'
import { PerformanceManager } from '../performance/PerformanceManager'
import { getQualityProfile } from '../performance/QualityProfiles'
import type { ShareAttempt, ShareMethod } from '../core/shareContract'
import type { ExperienceState, GiftAnchorPhase, IntroTimeline, ShotId } from '../types/experience'
import type {
  BlessingCardControls,
  GiftAnchorControls,
  SceneContext,
  ShareControls,
  VisualModule,
} from '../types/modules'
import type { QualityProfile, QualityProfileName } from '../types/performance'
import { EventBus } from './EventBus'
import {
  canCloseBlessing,
  canOpenGift,
  canReplay,
  canShare,
  canShowBlessing,
  canSkip,
  isGiftAnchorAllowed,
  isIntroState,
  toAppPhase,
  type AppPhase,
} from './ExperienceState'
import { IntroDirector } from './IntroDirector'

export interface ExperienceControllerOptions {
  bus: EventBus
  director?: IntroDirector
  modules: VisualModule[]
  profile?: QualityProfile
}

function isGiftAnchor(module: VisualModule): module is VisualModule & GiftAnchorControls {
  const candidate = module as Partial<GiftAnchorControls>
  return typeof candidate.setAnchorPhase === 'function' && typeof candidate.getAnchorPhase === 'function'
}

function isBlessingCard(module: VisualModule): module is VisualModule & BlessingCardControls {
  const candidate = module as Partial<BlessingCardControls>
  return typeof candidate.setOpen === 'function' && typeof candidate.isOpen === 'function'
}

function isShareModule(module: VisualModule): module is VisualModule & ShareControls {
  return typeof (module as Partial<ShareControls>).request === 'function'
}

export class ExperienceController {
  private readonly bus: EventBus
  private readonly director: IntroDirector
  private readonly modules: readonly VisualModule[]
  private readonly byId = new Map<VisualModule['id'], VisualModule>()
  private state: ExperienceState = 'loading'
  private profile: QualityProfile
  private sceneElapsed = 0
  private introProgress = 0
  private timeline: IntroTimeline
  private completionEmitted = false
  private cameraRig: CameraRig | null = null
  private qualityListener: ((profile: QualityProfile) => void) | null = null
  private readonly stopListening: Array<() => void>

  constructor(options: ExperienceControllerOptions) {
    this.bus = options.bus
    this.director = options.director ?? new IntroDirector()
    this.modules = options.modules
    this.profile = options.profile ?? getQualityProfile('low')
    this.timeline = this.director.current().timeline
    for (const module of this.modules) this.byId.set(module.id, module)
    this.stopListening = [
      this.bus.on('interaction:rotate', (payload) => {
        this.cameraRig?.setUserOrientation(payload.yawDeg, payload.pitchDeg)
      }),
      this.bus.on('interaction:zoom', (payload) => {
        this.cameraRig?.setUserZoom(payload.scale)
      }),
    ]
  }

  getState(): ExperienceState {
    return this.state
  }

  getPhase(): AppPhase {
    return toAppPhase(this.state)
  }

  getQuality(): QualityProfile {
    return this.profile
  }

  getTimeline(): IntroTimeline {
    return this.timeline
  }

  getElapsed(): number {
    return this.sceneElapsed
  }

  getIntroProgress(): number {
    return this.introProgress
  }

  getGiftAnchorPhase(): GiftAnchorPhase {
    return isGiftAnchorAllowed(this.state) ? 'ready' : 'hidden'
  }

  attachCameraRig(rig: CameraRig): void {
    this.cameraRig = rig
    rig.setIntroProgress(this.introProgress)
  }

  attachQualityRenderer(listener: (profile: QualityProfile) => void): void {
    this.qualityListener = listener
    listener(this.profile)
  }

  start(context?: SceneContext): void {
    if (this.state !== 'loading') return
    this.applyDetectedCeiling()
    this.publishPerformanceProfile()
    for (const module of this.modules) {
      module.setQuality(this.profile)
      if (context) module.mount(context)
    }
    this.director.play()
    this.transition('intro-comets', 'comet-converge')
    this.pushSample(this.director.current())
    this.syncAux()
  }

  update(deltaSeconds: number): void {
    if (this.state === 'loading') return
    const accepted = acceptFrameDelta(deltaSeconds, false)
    this.sceneElapsed += accepted.dt
    if (isIntroState(this.state)) {
      const sample = this.director.update(accepted.dt)
      this.pushSample(sample)
      if (sample.completed) this.enterIdle('playback')
    }
    this.syncAux()
    for (const module of this.modules) module.update(this.sceneElapsed, accepted.dt)
    this.publishPerformanceProfile()
  }

  skip(): boolean {
    if (!canSkip(this.state)) return false
    const sample = this.director.skip()
    this.pushSample(sample)
    this.enterIdle('skip')
    this.syncAux()
    return true
  }

  replay(): boolean {
    if (!canReplay(this.state)) return false
    this.director.reset()
    this.director.play()
    this.completionEmitted = false
    this.transition('intro-comets', 'comet-converge')
    this.pushSample(this.director.current())
    this.syncAux()
    return true
  }

  openGift(source: 'raycast' | 'html' = 'raycast'): boolean {
    if (!canOpenGift(this.state)) return false
    this.transition('gift-opening', null)
    this.bus.emit('gift:opened', { source })
    this.syncAux()
    return true
  }

  showBlessing(): boolean {
    if (!canShowBlessing(this.state)) return false
    this.transition('blessing-visible', null)
    this.bus.emit('blessing:shown', { presetId: DEFAULT_BLESSING.id })
    this.syncAux()
    return true
  }

  closeBlessing(): boolean {
    if (!canCloseBlessing(this.state)) return false
    this.transition('idle-interactive', null)
    this.bus.emit('blessing:closed', { presetId: DEFAULT_BLESSING.id })
    this.syncAux()
    return true
  }

  requestShare(method: ShareMethod): ShareAttempt {
    const share = this.modules.find(isShareModule)
    if (!share) {
      return canShare(this.state)
        ? { ok: false, status: 'not-implemented', method, width: 1080, height: 1350 }
        : { ok: false, status: 'blessing-required', method }
    }
    return share.request(method, canShare(this.state))
  }

  setQuality(name: QualityProfileName): void {
    const next = getQualityProfile(name)
    if (next.name === this.profile.name) return
    const previous = this.profile.name
    this.profile = next
    for (const module of this.modules) module.setQuality(next)
    this.bus.emit('quality:changed', { previous, profile: next })
    this.qualityListener?.(next)
  }

  /** Startup ceiling. Does not raise the conservative profile by itself. */
  private applyDetectedCeiling(): void {
    const detector = this.byId.get('device-detector')
    const manager = this.byId.get('performance-manager')
    if (!(detector instanceof DeviceDetector) || !(manager instanceof PerformanceManager)) return
    manager.setCeiling(detector.snapshot().tier)
  }

  /**
   * Hand the manager tier to setQuality only when it changed.
   * Unchanged frames return before any module setQuality call.
   */
  private publishPerformanceProfile(): void {
    const manager = this.byId.get('performance-manager')
    if (!(manager instanceof PerformanceManager)) return
    const name = manager.currentProfile()
    if (name === this.profile.name) return
    this.setQuality(name)
  }

  dispose(): void {
    for (const stop of this.stopListening) stop()
    this.stopListening.length = 0
    for (const module of this.modules) module.dispose()
  }

  private pushSample(sample: ReturnType<IntroDirector['current']>): void {
    this.timeline = sample.timeline
    this.introProgress = sample.introProgress
    if (isIntroState(this.state) && !sample.completed && sample.narrativeState !== this.state) {
      this.transition(sample.narrativeState, sample.primaryShotId)
    }
    for (const entry of sample.moduleProgress) {
      this.byId.get(entry.moduleId)?.setProgress(entry.progress, entry.shotId)
    }
    for (const module of this.modules) module.applyTimeline(sample.timeline)
    this.cameraRig?.setIntroProgress(sample.introProgress)
  }

  private enterIdle(via: 'playback' | 'skip'): void {
    if (isIntroState(this.state)) this.transition('idle-interactive', null)
    if (this.completionEmitted) return
    this.completionEmitted = true
    this.bus.emit('intro:completed', { elapsed: this.director.elapsed, via })
  }

  private transition(state: ExperienceState, shotId: ShotId | null): void {
    const previous = this.state
    if (previous === state) return
    this.state = state
    this.bus.emit('intro:stage-changed', {
      previous,
      state,
      shotId,
      elapsed: this.director.elapsed,
    })
  }

  private syncAux(): void {
    const phase = this.getGiftAnchorPhase()
    const blessingOpen = this.state === 'blessing-visible'
    for (const module of this.modules) {
      if (isGiftAnchor(module)) module.setAnchorPhase(phase)
      if (isBlessingCard(module)) module.setOpen(blessingOpen)
    }
  }
}
