/**
 * OWNER: agent-d.
 * Field names are frozen by the controller.
 * Numbers are the spec's initial budgets, taken at the low end of each band.
 * enableBloom stays false until a real device records a pass.
 * This file does not store measured FPS.
 */

import type { QualityProfile, QualityProfileName } from '../types/performance'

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

export function getQualityProfile(name: QualityProfileName): QualityProfile {
  return QualityProfiles[name]
}
