/** OWNER: controller. Lifecycle every visual and interaction module must implement. */

import type { PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import type { ExperienceState, GiftAnchorPhase, IntroTimeline, ModuleId, ShotId } from './experience'
import type { TypedEmit } from './events'
import type { QualityProfile } from './performance'
import type { ShareAttempt, ShareMethod } from '../core/shareContract'

export interface ResourceTracker {
  track<T extends { dispose: () => void }>(resource: T): T
  disposeAll(): void
}

export interface SceneContext {
  renderer: WebGLRenderer
  scene: Scene
  camera: PerspectiveCamera
  resources: ResourceTracker
  bus: TypedEmit
  getQuality: () => QualityProfile
  getExperienceState: () => ExperienceState
  getGiftAnchorPhase: () => GiftAnchorPhase
  getElapsed: () => number
  /** Production intro skip. Calls the controller path that uses IntroDirector.skip(). */
  skip: () => boolean
  openGift: (source: 'raycast' | 'html') => boolean
  showBlessing: () => boolean
  closeBlessing: () => boolean
}

/**
 * Unified lifecycle. Key-shot timing belongs to IntroDirector.
 * setProgress(progress, shotId) is 0–1 inside that shot.
 * applyTimeline carries the spec's named parameters from the same clock.
 * Implementations must not schedule shots with setTimeout or setInterval.
 */
export interface VisualModule {
  readonly id: ModuleId
  mount(context: SceneContext): void
  update(timeSeconds: number, deltaSeconds: number): void
  setQuality(profile: QualityProfile): void
  setProgress(progress: number, shotId: ShotId): void
  applyTimeline(timeline: IntroTimeline): void
  dispose(): void
}

export interface GiftAnchorControls {
  setAnchorPhase(phase: GiftAnchorPhase): void
  getAnchorPhase(): GiftAnchorPhase
}

export interface BlessingCardControls {
  setOpen(open: boolean): void
  isOpen(): boolean
}

export interface ShareControls {
  request(method: ShareMethod, blessingVisible: boolean): ShareAttempt
}
