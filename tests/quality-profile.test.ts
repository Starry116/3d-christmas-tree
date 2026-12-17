import { describe, expect, it } from 'vitest'
import {
  CONSERVATIVE_PROFILE_NAME,
  getQualityProfile,
  MAX_CONCURRENT_FIREWORKS,
  QualityProfiles,
} from '../src/performance/QualityProfiles'
import { QUALITY_NAMES, type QualityProfile } from '../src/types/performance'

function expectBand(profile: QualityProfile, band: {
  fps: 30 | 45 | 60
  dpr: number
  tree: [number, number]
  ambient: [number, number]
  snow: [number, number]
  firework: [number, number]
}): void {
  expect(profile.targetFps).toBe(band.fps)
  expect(profile.pixelRatioCap).toBe(band.dpr)
  expect(profile.treeParticleCount).toBeGreaterThanOrEqual(band.tree[0])
  expect(profile.treeParticleCount).toBeLessThanOrEqual(band.tree[1])
  expect(profile.ambientParticleCount).toBeGreaterThanOrEqual(band.ambient[0])
  expect(profile.ambientParticleCount).toBeLessThanOrEqual(band.ambient[1])
  expect(profile.snowParticleCount).toBeGreaterThanOrEqual(band.snow[0])
  expect(profile.snowParticleCount).toBeLessThanOrEqual(band.snow[1])
  expect(profile.fireworkParticleCount).toBeGreaterThanOrEqual(band.firework[0])
  expect(profile.fireworkParticleCount).toBeLessThanOrEqual(band.firework[1])
  expect(profile.enableBloom).toBe(false)
  expect(profile.enableExtraGlow).toBe(false)
}

describe('quality profiles', () => {
  it('freezes the four spec names and starts conservative', () => {
    expect(Object.keys(QualityProfiles)).toEqual([...QUALITY_NAMES])
    expect(CONSERVATIVE_PROFILE_NAME).toBe('low')
    expect(getQualityProfile('low').name).toBe('low')
  })

  it('keeps initial budgets inside the spec bands', () => {
    expectBand(QualityProfiles.low, {
      fps: 30,
      dpr: 1,
      tree: [3000, 4500],
      ambient: [250, 400],
      snow: [100, 180],
      firework: [100, 180],
    })
    expectBand(QualityProfiles.balanced, {
      fps: 45,
      dpr: 1.2,
      tree: [5000, 8000],
      ambient: [400, 700],
      snow: [180, 300],
      firework: [180, 260],
    })
    expectBand(QualityProfiles.high, {
      fps: 60,
      dpr: 1.4,
      tree: [9000, 13000],
      ambient: [700, 1000],
      snow: [300, 450],
      firework: [260, 400],
    })
    expectBand(QualityProfiles.ultra, {
      fps: 60,
      dpr: 1.5,
      tree: [9000, 13000],
      ambient: [700, 1000],
      snow: [300, 450],
      firework: [260, 400],
    })
    expect(MAX_CONCURRENT_FIREWORKS.low).toBe(1)
    expect(MAX_CONCURRENT_FIREWORKS.balanced).toBe(1)
    expect(MAX_CONCURRENT_FIREWORKS.high).toBe(2)
    expect(MAX_CONCURRENT_FIREWORKS.ultra).toBe(2)
  })

  it('does not carry a measured frame rate', () => {
    const serialized = JSON.stringify(QualityProfiles)
    expect(serialized).not.toContain('measuredFps')
  })
})
