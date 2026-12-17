/** OWNER: controller. Field names match the spec. Budgets live in QualityProfiles.ts. */

export const QUALITY_NAMES = ['low', 'balanced', 'high', 'ultra'] as const

export type QualityProfileName = (typeof QUALITY_NAMES)[number]

export interface QualityProfile {
  name: QualityProfileName
  targetFps: 30 | 45 | 60
  pixelRatioCap: number
  treeParticleCount: number
  ambientParticleCount: number
  snowParticleCount: number
  fireworkParticleCount: number
  enableBloom: boolean
  enableExtraGlow: boolean
}
