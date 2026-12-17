/** OWNER: controller. Portrait framing is recomposed, not a 16:9 crop. */

export const TREE_METRICS = {
  baseY: 0,
  height: 2.4,
  baseRadius: 0.79,
} as const

/** Spec bands, as fractions of the visible height from the top. */
export const PORTRAIT_BANDS = {
  topAtmosphere: [0, 0.1],
  star: [0.17, 0.23],
  treeHeightFraction: [0.46, 0.55],
  treeWidthFraction: [0.58, 0.72],
  groundHalo: [0.68, 0.73],
  greeting: [0.77, 0.84],
} as const

/**
 * Idle-only gift anchor. No mesh is created in Phase 0.
 * The intro camera does not frame this point.
 */
export const GIFT_ANCHOR = {
  availability: 'idle-only',
  position: { x: 0.55, y: 0.08, z: 0.28 },
} as const

export type Orientation = 'portrait' | 'landscape'

export interface SafeAreaInsets {
  top: number
  right: number
  bottom: number
  left: number
}

export interface ViewportLayout {
  width: number
  height: number
  aspect: number
  orientation: Orientation
  safeArea: SafeAreaInsets
}

export function orientationFromAspect(aspect: number): Orientation {
  return aspect < 1 ? 'portrait' : 'landscape'
}

export interface CameraFraming {
  orientation: Orientation
  fov: number
  distance: number
  lookY: number
  visibleHeight: number
  aspect: number
  introProgress: number
}

/** Settled portrait tree height fraction, inside the 46–55% band. */
export const PORTRAIT_TREE_HEIGHT_FRACTION = 0.5

/** Secondary landscape framing. Not a claim that it matches the reference video. */
export const LANDSCAPE_TREE_HEIGHT_FRACTION = 0.72

export function treeWidthFraction(aspect: number, visibleHeight: number): number {
  const visibleWidth = visibleHeight * aspect
  return (TREE_METRICS.baseRadius * 2) / visibleWidth
}
