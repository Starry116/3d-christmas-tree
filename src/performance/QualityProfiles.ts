/**
 * OWNER: agent-d.
 * Field names are frozen by the controller.
 * Counts are the spec's initial design budgets, taken at the low end of each band.
 * They are not measured frame rates. enableBloom stays false until a real device records a pass.
 * QualityProfile has no starburst count; concurrent fireworks live beside the profile.
 */

import { QUALITY_NAMES, type QualityProfile, type QualityProfileName } from '../types/performance'

export const QualityProfiles: Record<QualityProfileName, QualityProfile> = {
  low: {
    name: 'low',
    targetFps: 30,
    pixelRatioCap: 1,
    treeParticleCount: 3000,
    ambientParticleCount: 250,
    snowParticleCount: 100,
    fireworkParticleCount: 100,
    enableBloom: false,
    enableExtraGlow: false,
  },
  balanced: {
    name: 'balanced',
    targetFps: 45,
    pixelRatioCap: 1.2,
    treeParticleCount: 5000,
    ambientParticleCount: 400,
    snowParticleCount: 180,
    fireworkParticleCount: 180,
    enableBloom: false,
    enableExtraGlow: false,
  },
  high: {
    name: 'high',
    targetFps: 60,
    pixelRatioCap: 1.4,
    treeParticleCount: 9000,
    ambientParticleCount: 700,
    snowParticleCount: 300,
    fireworkParticleCount: 260,
    enableBloom: false,
    enableExtraGlow: false,
  },
  ultra: {
    name: 'ultra',
    targetFps: 60,
    pixelRatioCap: 1.5,
    treeParticleCount: 13000,
    ambientParticleCount: 1000,
    snowParticleCount: 450,
    fireworkParticleCount: 400,
    enableBloom: false,
    enableExtraGlow: false,
  },
}

/** Spec column “同时主烟花”. Not a measured concurrency result. */
export const MAX_CONCURRENT_FIREWORKS: Record<QualityProfileName, number> = {
  low: 1,
  balanced: 1,
  high: 2,
  ultra: 2,
}

export const CONSERVATIVE_PROFILE_NAME: QualityProfileName = 'low'

const BUDGET_FIELDS = [
  'treeParticleCount',
  'ambientParticleCount',
  'snowParticleCount',
  'fireworkParticleCount',
  'pixelRatioCap',
] as const satisfies readonly (keyof QualityProfile)[]

export function getQualityProfile(name: QualityProfileName): QualityProfile {
  return QualityProfiles[name]
}

export function profileRank(name: QualityProfileName): number {
  const index = QUALITY_NAMES.indexOf(name)
  return index < 0 ? 0 : index
}

export function adjacentProfile(name: QualityProfileName, direction: -1 | 1): QualityProfileName {
  const next = Math.min(QUALITY_NAMES.length - 1, Math.max(0, profileRank(name) + direction))
  return QUALITY_NAMES[next] ?? name
}

/** Tree, starfield, snow, and one firework burst. Starburst is not on QualityProfile. */
export function totalParticleBudget(profile: QualityProfile): number {
  return (
    profile.treeParticleCount +
    profile.ambientParticleCount +
    profile.snowParticleCount +
    profile.fireworkParticleCount
  )
}

export function budgetsAreMonotonic(
  profiles: Record<QualityProfileName, QualityProfile> = QualityProfiles,
): boolean {
  for (let index = 1; index < QUALITY_NAMES.length; index += 1) {
    const previous = profiles[QUALITY_NAMES[index - 1] ?? 'low']
    const current = profiles[QUALITY_NAMES[index] ?? 'low']
    for (const field of BUDGET_FIELDS) {
      if (current[field] < previous[field]) return false
    }
    if (current.targetFps < previous.targetFps) return false
  }
  return true
}
