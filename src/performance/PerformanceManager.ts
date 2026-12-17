/**
 * OWNER: agent-d.
 * Frame-time EMA with a cooldown between tier changes.
 * Starts on the conservative profile. Does not store a handset benchmark.
 */

import { StubVisualModule } from '../core/stubModule'
import { MISSED_FRAME_GUARD_SECONDS } from '../core/frameTime'
import type { QualityProfile, QualityProfileName } from '../types/performance'
import {
  adjacentProfile,
  CONSERVATIVE_PROFILE_NAME,
  getQualityProfile,
  profileRank,
} from './QualityProfiles'

export const FRAME_EMA_ALPHA = 0.2
export const FRAME_WINDOW = 15
export const BAD_WINDOWS_TO_DOWNGRADE = 3
export const GOOD_WINDOWS_TO_UPGRADE = 6
export const TIER_COOLDOWN_MS = 4000
export const MIN_FPS_SAMPLES = 8

/**
 * Design floors from the spec, not measured rates.
 * 30 FPS tier fails below 28. 60 FPS tier fails below 55.
 * The 45 FPS tier has no single spec floor; 40 is the design threshold.
 */
export function sustainedFloorFps(targetFps: 30 | 45 | 60): number {
  if (targetFps === 30) return 28
  if (targetFps === 45) return 40
  return 55
}

export function isTrackedFrame(deltaSeconds: number): boolean {
  return Number.isFinite(deltaSeconds) && deltaSeconds > 0 && deltaSeconds <= MISSED_FRAME_GUARD_SECONDS
}

export function nextFrameEma(previousMs: number | null, sampleMs: number, alpha = FRAME_EMA_ALPHA): number {
  if (previousMs == null || !Number.isFinite(previousMs)) return sampleMs
  return alpha * sampleMs + (1 - alpha) * previousMs
}

export function fpsFromEma(emaMs: number | null): number | null {
  if (emaMs == null || !Number.isFinite(emaMs) || emaMs <= 0) return null
  return 1000 / emaMs
}

export type TierChangeReason = 'hold' | 'downgrade' | 'upgrade' | 'cooldown'

export interface TierDecision {
  profile: QualityProfileName
  changed: boolean
  reason: TierChangeReason
}

export interface TierDecisionInput {
  profile: QualityProfileName
  ceiling: QualityProfileName
  badWindows: number
  goodWindows: number
  elapsedMs: number
  lastChangeElapsedMs: number | null
  cooldownMs?: number
  badWindowsRequired?: number
  goodWindowsRequired?: number
}

export function isCoolingDown(elapsedMs: number, lastChangeElapsedMs: number | null, cooldownMs: number): boolean {
  if (lastChangeElapsedMs == null) return false
  return elapsedMs - lastChangeElapsedMs < cooldownMs
}

export function decideTier(input: TierDecisionInput): TierDecision {
  const cooldownMs = input.cooldownMs ?? TIER_COOLDOWN_MS
  const badRequired = input.badWindowsRequired ?? BAD_WINDOWS_TO_DOWNGRADE
  const goodRequired = input.goodWindowsRequired ?? GOOD_WINDOWS_TO_UPGRADE
  const cooling = isCoolingDown(input.elapsedMs, input.lastChangeElapsedMs, cooldownMs)
  const hold: TierDecision = { profile: input.profile, changed: false, reason: 'hold' }
  if (input.badWindows >= badRequired && profileRank(input.profile) > 0) {
    if (cooling) return { profile: input.profile, changed: false, reason: 'cooldown' }
    return { profile: adjacentProfile(input.profile, -1), changed: true, reason: 'downgrade' }
  }
  if (input.goodWindows >= goodRequired && profileRank(input.profile) < profileRank(input.ceiling)) {
    if (cooling) return { profile: input.profile, changed: false, reason: 'cooldown' }
    return { profile: adjacentProfile(input.profile, 1), changed: true, reason: 'upgrade' }
  }
  return hold
}

export interface PerformanceSnapshot {
  profile: QualityProfileName
  estimatedFps: number | null
  budget: QualityProfile
  pixelRatioCap: number
  particleBudget: number
}

let publishedSnapshot: PerformanceSnapshot | null = null
let publishedOwner: object | null = null

export function readPublishedPerformance(): PerformanceSnapshot | null {
  return publishedSnapshot
}

export interface PerformanceManagerOptions {
  initialProfile?: QualityProfileName
  ceiling?: QualityProfileName
}

export class PerformanceManager extends StubVisualModule {
  private profileName: QualityProfileName
  private ceilingName: QualityProfileName
  private emaMs: number | null = null
  private sampleCount = 0
  private windowFrames = 0
  private badWindows = 0
  private goodWindows = 0
  private elapsedMs = 0
  private lastChangeElapsedMs: number | null = null

  constructor(options?: PerformanceManagerOptions) {
    super('performance-manager')
    const ceiling = options?.ceiling ?? CONSERVATIVE_PROFILE_NAME
    const initial = options?.initialProfile ?? CONSERVATIVE_PROFILE_NAME
    this.ceilingName = ceiling
    this.profileName = profileRank(initial) > profileRank(ceiling) ? ceiling : initial
    this.publish()
  }

  currentProfile(): QualityProfileName {
    return this.profileName
  }

  recommendProfile(): QualityProfileName {
    return this.profileName
  }

  ceiling(): QualityProfileName {
    return this.ceilingName
  }

  estimatedFps(): number | null {
    if (this.sampleCount < MIN_FPS_SAMPLES) return null
    return fpsFromEma(this.emaMs)
  }

  budget(): QualityProfile {
    return getQualityProfile(this.profileName)
  }

  snapshot(): PerformanceSnapshot {
    const budget = this.budget()
    return {
      profile: this.profileName,
      estimatedFps: this.estimatedFps(),
      budget,
      pixelRatioCap: budget.pixelRatioCap,
      particleBudget: budget.treeParticleCount,
    }
  }

  setCeiling(name: QualityProfileName): void {
    this.ceilingName = name
    if (profileRank(this.profileName) > profileRank(name)) this.commitProfile(name)
    this.publish()
  }

  override setQuality(profile: QualityProfile): void {
    super.setQuality(profile)
    if (profile.name === this.profileName) return
    this.commitProfile(profile.name)
    this.publish()
  }

  recordFrame(deltaSeconds: number): QualityProfileName {
    if (!isTrackedFrame(deltaSeconds)) return this.profileName
    this.elapsedMs += deltaSeconds * 1000
    this.sampleCount += 1
    this.emaMs = nextFrameEma(this.emaMs, deltaSeconds * 1000)
    this.windowFrames += 1
    if (this.windowFrames >= FRAME_WINDOW) {
      this.windowFrames = 0
      this.noteWindow()
    }
    this.applyDecision(decideTier({
      profile: this.profileName,
      ceiling: this.ceilingName,
      badWindows: this.badWindows,
      goodWindows: this.goodWindows,
      elapsedMs: this.elapsedMs,
      lastChangeElapsedMs: this.lastChangeElapsedMs,
    }))
    this.publish()
    return this.profileName
  }

  override update(timeSeconds: number, deltaSeconds: number): void {
    super.update(timeSeconds, deltaSeconds)
    this.recordFrame(deltaSeconds)
  }

  override dispose(): void {
    if (publishedOwner === this) {
      publishedOwner = null
      publishedSnapshot = null
    }
    super.dispose()
  }

  private noteWindow(): void {
    const fps = fpsFromEma(this.emaMs)
    if (fps == null) return
    const target = this.budget().targetFps
    if (fps < sustainedFloorFps(target)) {
      this.badWindows += 1
      this.goodWindows = 0
      return
    }
    if (fps >= target) {
      this.goodWindows += 1
      this.badWindows = 0
      return
    }
    this.badWindows = 0
    this.goodWindows = 0
  }

  private applyDecision(decision: TierDecision): void {
    if (!decision.changed) return
    this.commitProfile(decision.profile)
  }

  private commitProfile(name: QualityProfileName): void {
    this.profileName = name
    this.badWindows = 0
    this.goodWindows = 0
    this.windowFrames = 0
    this.lastChangeElapsedMs = this.elapsedMs
  }

  private publish(): void {
    publishedOwner = this
    publishedSnapshot = this.snapshot()
  }
}
