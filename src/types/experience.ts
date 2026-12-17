/** OWNER: controller. Frozen experience vocabulary. Agents consume these names and do not invent synonyms. */

export const EXPERIENCE_STATES = [
  'loading',
  'intro-comets',
  'intro-convergence',
  'intro-starburst',
  'intro-tree-forming',
  'intro-tree-reveal',
  'intro-greeting',
  'intro-fireworks',
  'idle-interactive',
  'gift-opening',
  'blessing-visible',
] as const

export type ExperienceState = (typeof EXPERIENCE_STATES)[number]

/** Coarse phase. Sharing is an action during blessing, not a backend session. */
export const APP_PHASES = ['boot', 'intro', 'idle', 'blessing'] as const

export type AppPhase = (typeof APP_PHASES)[number]

export const SHOT_IDS = [
  'aurora-starfield',
  'comet-converge',
  'convergence-flash',
  'starburst',
  'tree-forming',
  'tree-reveal',
  'star-reveal',
  'ribbon-draw',
  'greeting-reveal',
  'fireworks-showcase',
  'idle-blend',
] as const

export type ShotId = (typeof SHOT_IDS)[number]

export const MODULE_IDS = [
  'particle-tree',
  'tree-star',
  'spiral-ribbon',
  'ornaments',
  'aurora-background',
  'star-field',
  'comet-trails',
  'convergence-flash',
  'starburst-particles',
  'snow-particles',
  'fireworks',
  'gift-box',
  'gift-explosion',
  'touch-controller',
  'raycast-controller',
  'greeting-typography',
  'blessing-card',
  'share-manager',
  'device-detector',
  'performance-manager',
  'performance-overlay',
] as const

export type ModuleId = (typeof MODULE_IDS)[number]

export type GiftAnchorPhase = 'hidden' | 'ready'

/**
 * Parameters owned by IntroDirector. Modules read them; they do not advance them.
 * Ranges are 0–1 except where a later phase documents a different unit.
 */
export interface IntroTimeline {
  cometProgress: number
  convergenceStrength: number
  starburstProgress: number
  treeFormationProgress: number
  treeRevealProgress: number
  starRevealProgress: number
  ribbonDrawProgress: number
  greetingRevealProgress: number
  fireworkTrigger: number
  idleBlend: number
}
