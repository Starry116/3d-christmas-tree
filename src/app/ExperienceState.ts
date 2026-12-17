/** OWNER: controller. Re-exports the frozen states and the legal transitions. */

import type { AppPhase, ExperienceState } from '../types/experience'

export type { AppPhase, ExperienceState } from '../types/experience'

const INTRO_STATES: ReadonlySet<ExperienceState> = new Set([
  'intro-comets',
  'intro-convergence',
  'intro-starburst',
  'intro-tree-forming',
  'intro-tree-reveal',
  'intro-greeting',
  'intro-fireworks',
])

export function isIntroState(state: ExperienceState): boolean {
  return INTRO_STATES.has(state)
}

export function toAppPhase(state: ExperienceState): AppPhase {
  switch (state) {
    case 'loading':
      return 'boot'
    case 'intro-comets':
    case 'intro-convergence':
    case 'intro-starburst':
    case 'intro-tree-forming':
    case 'intro-tree-reveal':
    case 'intro-greeting':
    case 'intro-fireworks':
      return 'intro'
    case 'idle-interactive':
    case 'gift-opening':
      return 'idle'
    case 'blessing-visible':
      return 'blessing'
    default: {
      const unreachable: never = state
      return unreachable
    }
  }
}

export function canSkip(state: ExperienceState): boolean {
  return isIntroState(state)
}

export function canReplay(state: ExperienceState): boolean {
  return state === 'idle-interactive'
}

export function canOpenGift(state: ExperienceState): boolean {
  return state === 'idle-interactive'
}

export function canShowBlessing(state: ExperienceState): boolean {
  return state === 'gift-opening'
}

export function canCloseBlessing(state: ExperienceState): boolean {
  return state === 'blessing-visible'
}

export function canShare(state: ExperienceState): boolean {
  return state === 'blessing-visible'
}

export function isGiftAnchorAllowed(state: ExperienceState): boolean {
  return state === 'idle-interactive' || state === 'gift-opening' || state === 'blessing-visible'
}
