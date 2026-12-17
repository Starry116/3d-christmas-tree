import { describe, expect, it } from 'vitest';
import { estimateInitialTier } from '../src/core/DeviceDetector';
import {
  QUALITY_LADDER,
  PerformanceManager,
  clampFrameDelta,
  defaultIndexForTier,
} from '../src/core/PerformanceManager';
import type { DeviceProfile } from '../src/core/types';

function profile(overrides: Partial<DeviceProfile> = {}): DeviceProfile {
  return {
    webgl2: true,
    coarsePointer: false,
    reducedMotion: false,
    deviceMemoryGB: 8,
    cores: 8,
    maxTextureSize: 8192,
    renderer: 'Generic GPU',
    isSoftware: false,
    ...overrides,
  };
}

describe('performance ladder', () => {
  it('increases particle budgets and render scale as the tier rises', () => {
    for (let index = 1; index < QUALITY_LADDER.length; index += 1) {
      const previous = QUALITY_LADDER[index - 1];
      const current = QUALITY_LADDER[index];
      expect(current.tree).toBeGreaterThan(previous.tree);
      expect(current.golden).toBeGreaterThan(previous.golden);
      expect(current.snow).toBeGreaterThan(previous.snow);
      expect(current.stars).toBeGreaterThan(previous.stars);
      expect(current.maxDpr).toBeGreaterThanOrEqual(previous.maxDpr);
      expect(current.maxDpr).toBeLessThanOrEqual(1.5);
    }
  });

  it('chooses a tier from capability signals instead of a device model string', () => {
    expect(estimateInitialTier(profile({ webgl2: false }))).toBe('base');
    expect(estimateInitialTier(profile({ isSoftware: true, renderer: 'iPhone 18 Pro Max' }))).toBe('base');
    expect(estimateInitialTier(profile({ deviceMemoryGB: null, coarsePointer: true, cores: 6, renderer: 'iPhone 18 Pro Max' }))).toBe('mid');
    expect(estimateInitialTier(profile({ deviceMemoryGB: 8, cores: 8, coarsePointer: false }))).toBe('flagship');
    expect(estimateInitialTier(profile({ deviceMemoryGB: 3, cores: 8 }))).toBe('mid');
    expect(defaultIndexForTier('base')).toBe(1);
    expect(defaultIndexForTier('flagship')).toBe(QUALITY_LADDER.length - 1);
  });

  it('degrades when frames stay slow and waits out the cooldown', () => {
    const manager = new PerformanceManager(3);
    for (let index = 0; index < 30; index += 1) manager.record(40);
    const first = manager.evaluate(10_000);
    expect(first.changed).toBe(true);
    expect(first.reason).toBe('degrade');
    expect(first.index).toBe(2);
    for (let index = 0; index < 30; index += 1) manager.record(40);
    const second = manager.evaluate(12_000);
    expect(second.changed).toBe(false);
    expect(second.reason).toBe('hold');
  });

  it('upgrades only when the next target is actually sustainable', () => {
    const rising = new PerformanceManager(1);
    for (let index = 0; index < 30; index += 1) rising.record(14);
    const upgraded = rising.evaluate(20_000);
    expect(upgraded.reason).toBe('upgrade');

    const steady = new PerformanceManager(2);
    for (let index = 0; index < 30; index += 1) steady.record(19.2);
    expect(steady.evaluate(20_000).reason).toBe('hold');
  });

  it('clamps a resumed animation step', () => {
    expect(clampFrameDelta(2)).toBe(0.05);
    expect(clampFrameDelta(0.016)).toBeCloseTo(0.016);
    expect(clampFrameDelta(Number.NaN)).toBe(0);
    expect(clampFrameDelta(-1)).toBe(0);
  });
});
