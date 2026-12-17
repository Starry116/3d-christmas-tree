/** OWNER: controller. One clock feeds IntroDirector. This is not a shot sequencer. */

/**
 * Deltas above this are treated as a missed visibility pause, not intro time.
 * Ordinary slow frames below the guard still advance the absolute clock.
 */
export const MISSED_FRAME_GUARD_SECONDS = 1

export function acceptFrameDelta(
  deltaSeconds: number,
  discard: boolean,
): { dt: number; discardNext: boolean } {
  if (discard) return { dt: 0, discardNext: false }
  if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return { dt: 0, discardNext: false }
  if (deltaSeconds > MISSED_FRAME_GUARD_SECONDS) return { dt: 0, discardNext: false }
  return { dt: deltaSeconds, discardNext: false }
}

export function shouldRunLoop(documentHidden: boolean): boolean {
  return !documentHidden
}
