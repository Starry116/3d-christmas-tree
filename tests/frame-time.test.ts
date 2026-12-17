import { describe, expect, it } from 'vitest'
import { acceptFrameDelta, MISSED_FRAME_GUARD_SECONDS, shouldRunLoop } from '../src/core/frameTime'
import { resolvePixelRatio } from '../src/core/pixelRatio'

describe('frame clock', () => {
  it('accepts a slow visible frame and drops a missed-visibility jump', () => {
    expect(acceptFrameDelta(0.2, false).dt).toBe(0.2)
    expect(acceptFrameDelta(MISSED_FRAME_GUARD_SECONDS, false).dt).toBe(1)
    expect(acceptFrameDelta(10, false).dt).toBe(0)
    expect(acceptFrameDelta(0.2, true).dt).toBe(0)
    expect(acceptFrameDelta(Number.NaN, false).dt).toBe(0)
    expect(acceptFrameDelta(-1, false).dt).toBe(0)
  })

  it('pauses the loop while the document is hidden', () => {
    expect(shouldRunLoop(false)).toBe(true)
    expect(shouldRunLoop(true)).toBe(false)
  })

  it('caps DPR with the quality profile and keeps a smaller device ratio', () => {
    expect(resolvePixelRatio(3, 1)).toBe(1)
    expect(resolvePixelRatio(3, 1.4)).toBe(1.4)
    expect(resolvePixelRatio(1, 1.5)).toBe(1)
    expect(resolvePixelRatio(Number.NaN, 1.2)).toBe(1)
  })
})
