/** Wiring only. Synthetic deltas are not a handset measurement. */
import { describe, expect, it } from 'vitest'
import { EventBus } from '../src/app/EventBus'
import { ExperienceController } from '../src/app/ExperienceController'
import { StubVisualModule } from '../src/core/stubModule'
import { classifyDevice, DeviceDetector, type DeviceSignals } from '../src/performance/DeviceDetector'
import {
  FRAME_WINDOW,
  GOOD_WINDOWS_TO_UPGRADE,
  PerformanceManager,
} from '../src/performance/PerformanceManager'
import { getQualityProfile } from '../src/performance/QualityProfiles'
import type { ModuleId } from '../src/types/experience'
import type { QualityProfile } from '../src/types/performance'

/** Old iOS, small screen, six cores: the low ceiling the detector names old-ios-small-screen. */
const IPHONE_X_CLASS: DeviceSignals = {
  userAgent:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 12_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.0 Mobile/15E148 Safari/604.1',
  screenWidth: 375,
  screenHeight: 812,
  devicePixelRatio: 3,
  deviceMemoryGb: null,
  hardwareConcurrency: 6,
}

const FLAGSHIP: DeviceSignals = {
  userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel)',
  screenWidth: 480,
  screenHeight: 1100,
  devicePixelRatio: 3,
  deviceMemoryGb: 8,
  hardwareConcurrency: 8,
}

class FakeSceneModule extends StubVisualModule {
  readonly profiles: QualityProfile[] = []

  constructor(id: ModuleId) {
    super(id)
  }

  override setQuality(profile: QualityProfile): void {
    super.setQuality(profile)
    this.profiles.push(profile)
  }
}

function boot(signals: DeviceSignals): {
  controller: ExperienceController
  manager: PerformanceManager
  scene: FakeSceneModule
} {
  const detector = new DeviceDetector(signals)
  const manager = new PerformanceManager()
  const scene = new FakeSceneModule('ornaments')
  const controller = new ExperienceController({
    bus: new EventBus(),
    modules: [scene, detector, manager],
  })
  controller.start()
  return { controller, manager, scene }
}

describe('performance wiring', () => {
  it('keeps an iPhone X class ceiling from raising the active tier', () => {
    const detected = classifyDevice(IPHONE_X_CLASS)
    expect(detected.tier).toBe('low')
    expect(detected.measuredFps).toBeNull()
    expect(detected.basis).toBe('heuristic')
    expect(detected.reasons).toEqual(['old-ios-small-screen'])

    const { controller, manager, scene } = boot(IPHONE_X_CLASS)
    expect(manager.ceiling()).toBe('low')
    expect(manager.currentProfile()).toBe('low')
    expect(controller.getQuality().name).toBe('low')
    expect(scene.profiles.map((profile) => profile.name)).toEqual(['low'])

    const fastFrames = FRAME_WINDOW * GOOD_WINDOWS_TO_UPGRADE * 4
    for (let index = 0; index < fastFrames; index += 1) controller.update(1 / 120)

    expect(manager.ceiling()).toBe('low')
    expect(manager.currentProfile()).toBe('low')
    expect(controller.getQuality()).toEqual(getQualityProfile('low'))
    expect(scene.profiles).toEqual([getQualityProfile('low')])
    expect(scene.profiles.some((profile) => profile.name === 'ultra')).toBe(false)
    controller.dispose()
  })

  it('applies the detected ceiling and forwards one tier change to a scene module', () => {
    const detected = classifyDevice(FLAGSHIP)
    expect(detected.tier).toBe('ultra')
    expect(detected.measuredFps).toBeNull()

    const { controller, manager, scene } = boot(FLAGSHIP)
    expect(manager.ceiling()).toBe(detected.tier)
    expect(manager.currentProfile()).toBe('low')
    expect(scene.profiles.map((profile) => profile.name)).toEqual(['low'])

    const framesToUpgrade = FRAME_WINDOW * GOOD_WINDOWS_TO_UPGRADE
    for (let index = 0; index < framesToUpgrade - 1; index += 1) controller.update(0.01)
    expect(manager.currentProfile()).toBe('low')
    expect(scene.profiles.map((profile) => profile.name)).toEqual(['low'])

    controller.update(0.01)
    expect(manager.currentProfile()).toBe('balanced')
    expect(controller.getQuality()).toEqual(getQualityProfile('balanced'))
    expect(scene.lastQuality).toEqual(getQualityProfile('balanced'))
    expect(scene.profiles.map((profile) => profile.name)).toEqual(['low', 'balanced'])
    expect(scene.lastQuality?.fireworkParticleCount).toBe(180)

    for (let index = 0; index < framesToUpgrade; index += 1) controller.update(0.01)
    expect(manager.currentProfile()).toBe('balanced')
    expect(scene.profiles.map((profile) => profile.name)).toEqual(['low', 'balanced'])
    controller.dispose()
  })
})
