/** OWNER: controller. Documented event names win. Extra names are only the interaction pair the spec left unnamed. */

import type { ExperienceState, ShotId } from './experience'
import type { QualityProfile, QualityProfileName } from './performance'

export interface AppEventMap {
  'intro:stage-changed': {
    previous: ExperienceState
    state: ExperienceState
    shotId: ShotId | null
    /** Intro clock seconds, not a per-frame progress event. */
    elapsed: number
  }
  'intro:completed': {
    elapsed: number
    via: 'playback' | 'skip'
  }
  'quality:changed': {
    previous: QualityProfileName
    profile: QualityProfile
  }
  'gift:opened': {
    source: 'raycast' | 'html'
  }
  'blessing:shown': {
    presetId: string
  }
  'blessing:closed': {
    presetId: string
  }
  /** Emitted only after a real save or system share. Phase 0 does not emit it. */
  'share:completed': {
    method: 'save-png' | 'system-share'
    width: number
    height: number
  }
  'webgl:context-lost': {
    phase: 'lost' | 'restored'
  }
  'interaction:rotate': {
    yawDeg: number
    pitchDeg: number
  }
  'interaction:zoom': {
    scale: number
  }
}

export const EVENT_NAMES = [
  'intro:stage-changed',
  'intro:completed',
  'quality:changed',
  'gift:opened',
  'blessing:shown',
  'blessing:closed',
  'share:completed',
  'webgl:context-lost',
  'interaction:rotate',
  'interaction:zoom',
] as const satisfies readonly (keyof AppEventMap)[]

export interface TypedEmit {
  emit<K extends keyof AppEventMap>(type: K, payload: AppEventMap[K]): void
}
