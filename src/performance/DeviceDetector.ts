/**
 * OWNER: agent-d.
 * Heuristic budget ceiling from userAgent, screen, deviceMemory, and hardwareConcurrency.
 * Low is the iPhone X class of signals: old iOS, a small screen, low memory, or few cores.
 * measuredFps stays null. This file does not record a handset benchmark.
 */

import { StubVisualModule } from '../core/stubModule'
import type { QualityProfileName } from '../types/performance'

export interface DeviceSignals {
  userAgent: string
  screenWidth: number
  screenHeight: number
  devicePixelRatio: number
  deviceMemoryGb: number | null
  hardwareConcurrency: number | null
}

export interface DeviceSnapshot {
  tier: QualityProfileName
  measuredFps: null
  basis: 'heuristic'
  reasons: readonly string[]
}

interface NavigatorLike {
  userAgent?: string
  hardwareConcurrency?: number
  deviceMemory?: number
}

function finitePositive(value: number | null | undefined): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null
  return value
}

export function iosMajorVersion(userAgent: string): number | null {
  const match = /(?:iPhone OS|CPU OS|iOS) (\d+)[_.]/i.exec(userAgent)
  if (!match) return null
  const major = Number(match[1])
  return Number.isFinite(major) ? major : null
}

export function readDeviceSignals(
  nav: NavigatorLike | null = typeof navigator === 'undefined' ? null : (navigator as NavigatorLike),
  screenInfo: { width?: number; height?: number } | null = typeof screen === 'undefined' ? null : screen,
  devicePixelRatio = typeof window === 'undefined' || typeof window.devicePixelRatio !== 'number'
    ? 1
    : window.devicePixelRatio,
): DeviceSignals {
  return {
    userAgent: nav?.userAgent ?? '',
    screenWidth: typeof screenInfo?.width === 'number' ? screenInfo.width : 0,
    screenHeight: typeof screenInfo?.height === 'number' ? screenInfo.height : 0,
    devicePixelRatio: finitePositive(devicePixelRatio) ?? 1,
    deviceMemoryGb: finitePositive(nav?.deviceMemory),
    hardwareConcurrency: finitePositive(nav?.hardwareConcurrency),
  }
}

function snapshot(tier: QualityProfileName, reasons: readonly string[]): DeviceSnapshot {
  return {
    tier,
    measuredFps: null,
    basis: 'heuristic',
    reasons,
  }
}

/**
 * Budget ceiling only. iOS Safari usually omits deviceMemory, so a phone without
 * that signal is not promoted to ultra. Ultra is not an iPhone 18 score.
 */
export function classifyDevice(signals: DeviceSignals): DeviceSnapshot {
  const ios = iosMajorVersion(signals.userAgent)
  const width = finitePositive(signals.screenWidth)
  const height = finitePositive(signals.screenHeight)
  const shortSide = width != null && height != null ? Math.min(width, height) : (width ?? height)
  const cores = finitePositive(signals.hardwareConcurrency)
  const memory = finitePositive(signals.deviceMemoryGb)
  const dpr = finitePositive(signals.devicePixelRatio)
  const oldIos = ios != null && ios <= 16
  const smallScreen = shortSide != null && shortSide <= 375
  const largeScreen = shortSide != null && shortSide >= 420
  const lowCores = cores != null && cores <= 4
  const midCores = cores != null && cores >= 6
  const manyCores = cores != null && cores >= 8
  const lowMemory = memory != null && memory <= 4
  const highMemory = memory != null && memory >= 8
  const modernIos = ios != null && ios >= 18
  const sharpScreen = dpr != null && dpr >= 2

  if (lowMemory && (cores == null || lowCores)) return snapshot('low', ['low-memory'])
  if (lowCores && (ios == null || oldIos)) return snapshot('low', ['low-core-count'])
  if (oldIos && smallScreen) return snapshot('low', ['old-ios-small-screen'])
  if (highMemory && manyCores && largeScreen && sharpScreen) {
    return snapshot('ultra', ['flagship-memory-cores-screen'])
  }
  if ((modernIos && largeScreen && sharpScreen && (cores == null || midCores)) || (highMemory && manyCores)) {
    return snapshot('high', ['flagship-signals'])
  }
  if (
    (ios != null && ios >= 16 && (cores == null || midCores)) ||
    (memory != null && memory >= 6) ||
    (largeScreen && midCores)
  ) {
    return snapshot('balanced', ['mid-signals'])
  }
  return snapshot('low', ['conservative-default'])
}

export class DeviceDetector extends StubVisualModule {
  private readonly signals: DeviceSignals | null

  constructor(signals?: DeviceSignals) {
    super('device-detector')
    this.signals = signals ?? null
  }

  snapshot(): DeviceSnapshot {
    return classifyDevice(this.signals ?? readDeviceSignals())
  }
}
