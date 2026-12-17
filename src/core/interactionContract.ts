/** OWNER: controller. Gesture limits from the spec. Agent C implements the recognizer. */

/** Horizontal ±25°, vertical ±10°. No free pan. */
export const ROTATION_LIMIT_DEG = {
  yaw: 25,
  pitch: 10,
} as const

/**
 * Spec band is about ±15% to ±20% around the initial scale.
 * Phase 0 freezes the outer edge, ±20%.
 */
export const ZOOM_SCALE = {
  min: 0.8,
  max: 1.2,
} as const

export const MIN_HIT_TARGET_PX = 44
