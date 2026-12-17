/** OWNER: agent-d. Contract tests for the performance stubs. */
import { describe, expect, it } from 'vitest'
import { DeviceDetector } from '../src/performance/DeviceDetector'
import { PerformanceManager } from '../src/performance/PerformanceManager'
import { isPerformanceOverlayAllowed, PerformanceOverlay } from '../src/performance/PerformanceOverlay'
import type { SceneContext } from '../src/types/modules'

describe('performance stubs', () => {
  it('does not pretend to know the device or a frame rate', () => {
    const detector = new DeviceDetector()
    const manager = new PerformanceManager()
    expect(detector.snapshot()).toEqual({
      tier: 'unknown',
      measuredFps: null,
      notes: 'phase-0-no-probe',
    })
    expect(manager.recommendProfile()).toBe('low')
    detector.dispose()
    manager.dispose()
  })

  it('allows an overlay only in dev and does not mount one yet', () => {
    expect(isPerformanceOverlayAllowed(false)).toBe(false)
    expect(isPerformanceOverlayAllowed(true)).toBe(true)
    const overlay = new PerformanceOverlay()
    overlay.mount({} as SceneContext)
    expect(overlay.isPanelMounted()).toBe(false)
    overlay.dispose()
  })
})
