/** OWNER: agent-d. Fake frame times only. No GPU and no handset score. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { classifyDevice, DeviceDetector, readDeviceSignals, type DeviceSignals } from '../src/performance/DeviceDetector'
import {
  BAD_WINDOWS_TO_DOWNGRADE,
  decideTier,
  FRAME_WINDOW,
  GOOD_WINDOWS_TO_UPGRADE,
  PerformanceManager,
  sustainedFloorFps,
  TIER_COOLDOWN_MS,
} from '../src/performance/PerformanceManager'
import {
  formatPerformanceOverlay,
  isOverlayEnabled,
  isPerformanceOverlayAllowed,
  PerformanceOverlay,
} from '../src/performance/PerformanceOverlay'
import {
  budgetsAreMonotonic,
  getQualityProfile,
  QualityProfiles,
  totalParticleBudget,
} from '../src/performance/QualityProfiles'
import type { SceneContext } from '../src/types/modules'

const OLD_IOS_SMALL_SCREEN: DeviceSignals = {
  userAgent:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 12_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.0 Mobile/15E148 Safari/604.1',
  screenWidth: 375,
  screenHeight: 812,
  devicePixelRatio: 3,
  deviceMemoryGb: null,
  hardwareConcurrency: 4,
}

function feed(manager: PerformanceManager, deltaSeconds: number, count: number): void {
  for (let index = 0; index < count; index += 1) manager.recordFrame(deltaSeconds)
}

describe('device classification', () => {
  it('treats old iOS, a small screen, and few cores as the low budget', () => {
    const sixCores = { ...OLD_IOS_SMALL_SCREEN, hardwareConcurrency: 6 }
    expect(classifyDevice(OLD_IOS_SMALL_SCREEN).tier).toBe('low')
    expect(classifyDevice(OLD_IOS_SMALL_SCREEN).measuredFps).toBeNull()
    expect(classifyDevice(OLD_IOS_SMALL_SCREEN).basis).toBe('heuristic')
    expect(classifyDevice(sixCores).tier).toBe('low')
    expect(classifyDevice(sixCores).reasons).toContain('old-ios-small-screen')
  })

  it('treats low memory and low core count as the low budget', () => {
    const classified = classifyDevice({
      userAgent: 'Mozilla/5.0 (Linux; Android 10; SM-A105F)',
      screenWidth: 360,
      screenHeight: 760,
      devicePixelRatio: 2,
      deviceMemoryGb: 2,
      hardwareConcurrency: 4,
    })
    expect(classified.tier).toBe('low')
    expect(classified.reasons).toContain('low-memory')
    expect(classified.measuredFps).toBeNull()
  })

  it('keeps empty signals on the conservative tier', () => {
    const classified = classifyDevice({
      userAgent: '',
      screenWidth: 0,
      screenHeight: 0,
      devicePixelRatio: 1,
      deviceMemoryGb: null,
      hardwareConcurrency: null,
    })
    expect(classified.tier).toBe('low')
    expect(classified.reasons).toContain('conservative-default')
  })

  it('uses mid signals for a newer phone that is not a large flagship', () => {
    expect(classifyDevice({
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
      screenWidth: 390,
      screenHeight: 844,
      devicePixelRatio: 3,
      deviceMemoryGb: null,
      hardwareConcurrency: 6,
    }).tier).toBe('balanced')
  })

  it('uses the high budget when modern iOS, a large screen, and cores agree', () => {
    const classified = classifyDevice({
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
      screenWidth: 440,
      screenHeight: 956,
      devicePixelRatio: 3,
      deviceMemoryGb: null,
      hardwareConcurrency: 6,
    })
    expect(classified.tier).toBe('high')
    expect(classified.measuredFps).toBeNull()
  })

  it('reserves ultra for memory, cores, and a large sharp screen together', () => {
    const classified = classifyDevice({
      userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel)',
      screenWidth: 480,
      screenHeight: 1100,
      devicePixelRatio: 3,
      deviceMemoryGb: 8,
      hardwareConcurrency: 8,
    })
    expect(classified.tier).toBe('ultra')
    expect(classified.measuredFps).toBeNull()
  })

  it('reads explicit signals and never fills in a frame rate', () => {
    expect(readDeviceSignals(
      { userAgent: 'test-agent', hardwareConcurrency: 8, deviceMemory: 8 },
      { width: 430, height: 932 },
      3,
    )).toEqual({
      userAgent: 'test-agent',
      screenWidth: 430,
      screenHeight: 932,
      devicePixelRatio: 3,
      deviceMemoryGb: 8,
      hardwareConcurrency: 8,
    })
    const live = new DeviceDetector().snapshot()
    expect(live.measuredFps).toBeNull()
    expect(live.basis).toBe('heuristic')
    expect(live.tier).not.toBe('unknown')
  })
})

describe('quality budgets', () => {
  it('keeps particle counts and DPR monotonic and capped', () => {
    expect(budgetsAreMonotonic()).toBe(true)
    expect(QualityProfiles.low.targetFps).toBe(30)
    expect(QualityProfiles.balanced.targetFps).toBe(45)
    expect(QualityProfiles.high.targetFps).toBe(60)
    expect(QualityProfiles.high.treeParticleCount).toBeGreaterThanOrEqual(QualityProfiles.low.treeParticleCount)
    expect(QualityProfiles.high.pixelRatioCap).toBeGreaterThan(QualityProfiles.low.pixelRatioCap)
    expect(QualityProfiles.ultra.treeParticleCount).toBeLessThanOrEqual(13000)
    expect(QualityProfiles.ultra.pixelRatioCap).toBeLessThanOrEqual(1.5)
    expect(totalParticleBudget(QualityProfiles.high)).toBeGreaterThanOrEqual(totalParticleBudget(QualityProfiles.low))
    expect(Number.isFinite(totalParticleBudget(QualityProfiles.ultra))).toBe(true)
    expect(QualityProfiles.low.enableBloom).toBe(false)
    expect(QualityProfiles.high.enableBloom).toBe(false)
  })

  it('uses the spec floors as design thresholds', () => {
    expect(sustainedFloorFps(30)).toBe(28)
    expect(sustainedFloorFps(60)).toBe(55)
    expect(sustainedFloorFps(45)).toBe(40)
  })
})

describe('frame-time manager', () => {
  it('starts conservative and does not invent an FPS', () => {
    const manager = new PerformanceManager()
    expect(manager.recommendProfile()).toBe('low')
    expect(manager.currentProfile()).toBe('low')
    expect(manager.ceiling()).toBe('low')
    expect(manager.estimatedFps()).toBeNull()
    expect(manager.budget()).toEqual(getQualityProfile('low'))
    manager.dispose()
  })

  it('ignores invalid and hidden-tab deltas', () => {
    const manager = new PerformanceManager({ initialProfile: 'balanced', ceiling: 'balanced' })
    manager.recordFrame(0)
    manager.recordFrame(-1)
    manager.recordFrame(Number.NaN)
    manager.recordFrame(2)
    expect(manager.estimatedFps()).toBeNull()
    expect(manager.currentProfile()).toBe('balanced')
    manager.dispose()
  })

  it('downgrades after sustained slow frames', () => {
    const manager = new PerformanceManager({ initialProfile: 'high', ceiling: 'ultra' })
    const slow = 0.05
    const needed = FRAME_WINDOW * BAD_WINDOWS_TO_DOWNGRADE
    feed(manager, slow, needed - 1)
    expect(manager.currentProfile()).toBe('high')
    manager.recordFrame(slow)
    expect(manager.currentProfile()).toBe('balanced')
    const fps = manager.estimatedFps()
    expect(fps).not.toBeNull()
    expect(fps ?? 0).toBeLessThan(sustainedFloorFps(60))
    expect(manager.budget().treeParticleCount).toBe(QualityProfiles.balanced.treeParticleCount)
    manager.dispose()
  })

  it('does not downgrade again during the cooldown', () => {
    const manager = new PerformanceManager({ initialProfile: 'high', ceiling: 'ultra' })
    const slow = 0.05
    feed(manager, slow, FRAME_WINDOW * BAD_WINDOWS_TO_DOWNGRADE)
    expect(manager.currentProfile()).toBe('balanced')
    const holdFrames = Math.floor((TIER_COOLDOWN_MS - 50) / 50)
    expect(holdFrames).toBeGreaterThan(FRAME_WINDOW * BAD_WINDOWS_TO_DOWNGRADE)
    feed(manager, slow, holdFrames)
    expect(manager.currentProfile()).toBe('balanced')
    manager.dispose()
  })

  it('holds a second step while the pure decision is inside the cooldown', () => {
    expect(decideTier({
      profile: 'balanced',
      ceiling: 'ultra',
      badWindows: BAD_WINDOWS_TO_DOWNGRADE,
      goodWindows: 0,
      elapsedMs: 1_000,
      lastChangeElapsedMs: 0,
    })).toEqual({ profile: 'balanced', changed: false, reason: 'cooldown' })
    expect(decideTier({
      profile: 'high',
      ceiling: 'ultra',
      badWindows: BAD_WINDOWS_TO_DOWNGRADE,
      goodWindows: 0,
      elapsedMs: TIER_COOLDOWN_MS,
      lastChangeElapsedMs: 0,
    })).toEqual({ profile: 'balanced', changed: true, reason: 'downgrade' })
  })

  it('does not upgrade again during the cooldown', () => {
    const manager = new PerformanceManager({ initialProfile: 'low', ceiling: 'ultra' })
    const fast = 0.01
    const needed = FRAME_WINDOW * GOOD_WINDOWS_TO_UPGRADE
    feed(manager, fast, needed - 1)
    expect(manager.currentProfile()).toBe('low')
    manager.recordFrame(fast)
    expect(manager.currentProfile()).toBe('balanced')
    feed(manager, fast, needed)
    expect(manager.currentProfile()).toBe('balanced')
    manager.dispose()
  })

  it('follows an explicit quality change from the controller', () => {
    const manager = new PerformanceManager()
    manager.setQuality(getQualityProfile('high'))
    expect(manager.currentProfile()).toBe('high')
    expect(manager.budget().pixelRatioCap).toBe(1.4)
    manager.setCeiling('low')
    expect(manager.currentProfile()).toBe('low')
    manager.dispose()
  })
})

describe('performance overlay', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('stays disabled outside dev', () => {
    expect(isOverlayEnabled(false)).toBe(false)
    expect(isOverlayEnabled(true)).toBe(true)
    expect(isPerformanceOverlayAllowed(false)).toBe(false)
    const overlay = new PerformanceOverlay(false)
    overlay.mount({} as SceneContext)
    expect(overlay.isPanelMounted()).toBe(false)
    overlay.dispose()
  })

  it('formats FPS, tier, particle budget, and DPR', () => {
    const text = formatPerformanceOverlay({
      profile: 'high',
      estimatedFps: 59.4,
      budget: QualityProfiles.high,
      pixelRatioCap: QualityProfiles.high.pixelRatioCap,
      particleBudget: QualityProfiles.high.treeParticleCount,
    })
    expect(text).toContain('FPS 59')
    expect(text).toContain('档位 high')
    expect(text).toContain(`粒子预算 ${QualityProfiles.high.treeParticleCount}`)
    expect(text).toContain(`DPR ${QualityProfiles.high.pixelRatioCap}`)
    expect(formatPerformanceOverlay(null)).toContain('FPS —')
    expect(formatPerformanceOverlay(null)).toContain('档位 low')
  })

  it('does not create a panel when the dev flag is off', () => {
    let created = 0
    vi.stubGlobal('document', {
      createElement() {
        created += 1
        return null
      },
    })
    const parent = {
      appendChild() {
        throw new Error('production path appended a panel')
      },
    }
    const overlay = new PerformanceOverlay(false)
    overlay.mount({
      renderer: { domElement: { parentElement: parent } },
    } as unknown as SceneContext)
    expect(created).toBe(0)
    expect(overlay.isPanelMounted()).toBe(false)
    overlay.dispose()
  })

  it('mounts a dev panel and removes it on dispose', () => {
    const parent = {
      children: [] as Array<{ textContent: string; attributes: Map<string, string> }>,
      appendChild(node: { textContent: string; attributes: Map<string, string> }) {
        this.children.push(node)
      },
      removeChild(node: { textContent: string; attributes: Map<string, string> }) {
        this.children = this.children.filter((child) => child !== node)
      },
    }
    vi.stubGlobal('document', {
      createElement() {
        const attributes = new Map<string, string>()
        return {
          textContent: '',
          style: { cssText: '' },
          attributes,
          setAttribute(name: string, value: string) {
            attributes.set(name, value)
          },
          remove() {},
        }
      },
    })
    expect(import.meta.env.DEV).toBe(true)
    const manager = new PerformanceManager({ initialProfile: 'low', ceiling: 'low' })
    const overlay = new PerformanceOverlay(true)
    overlay.mount({
      renderer: { domElement: { parentElement: parent } },
    } as unknown as SceneContext)
    expect(overlay.isPanelMounted()).toBe(true)
    expect(parent.children).toHaveLength(1)
    expect(parent.children[0]?.attributes.get('data-performance-overlay')).toBe('dev')
    expect(parent.children[0]?.textContent).toContain('粒子预算')
    expect(parent.children[0]?.textContent).toContain('DPR')
    expect(parent.children[0]?.textContent).toContain('档位')
    overlay.dispose()
    expect(overlay.isPanelMounted()).toBe(false)
    expect(parent.children).toHaveLength(0)
    manager.dispose()
  })
})
