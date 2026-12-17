import type { QualityLevel, TierName } from './types';

export const QUALITY_LADDER: readonly QualityLevel[] = [
  {
    id: 'base-low',
    tier: 'base',
    tree: 2800,
    golden: 280,
    snow: 110,
    stars: 280,
    ornaments: 8,
    burst: 80,
    maxDpr: 0.85,
    glow: 0,
    antialias: false,
    targetFps: 30,
  },
  {
    id: 'base',
    tier: 'base',
    tree: 5200,
    golden: 560,
    snow: 220,
    stars: 560,
    ornaments: 14,
    burst: 120,
    maxDpr: 1,
    glow: 1,
    antialias: false,
    targetFps: 30,
  },
  {
    id: 'mid',
    tier: 'mid',
    tree: 8400,
    golden: 960,
    snow: 380,
    stars: 960,
    ornaments: 24,
    burst: 160,
    maxDpr: 1.15,
    glow: 2,
    antialias: false,
    targetFps: 50,
  },
  {
    id: 'high',
    tier: 'high',
    tree: 12400,
    golden: 1500,
    snow: 540,
    stars: 1400,
    ornaments: 34,
    burst: 200,
    maxDpr: 1.35,
    glow: 2,
    antialias: true,
    targetFps: 60,
  },
  {
    id: 'flagship',
    tier: 'flagship',
    tree: 17200,
    golden: 2100,
    snow: 760,
    stars: 1800,
    ornaments: 44,
    burst: 240,
    maxDpr: 1.5,
    glow: 3,
    antialias: true,
    targetFps: 60,
  },
];

const WINDOW = 48;
const MIN_SAMPLES = 24;
const COOLDOWN_MS = 8000;
const DOWN_RATIO = 0.88;
const UP_RATIO = 0.95;

export interface PerformanceDecision {
  index: number;
  level: QualityLevel;
  changed: boolean;
  reason: 'degrade' | 'upgrade' | 'hold';
}

export function defaultIndexForTier(tier: TierName): number {
  if (tier === 'base') return 1;
  if (tier === 'mid') return 2;
  if (tier === 'high') return 3;
  return 4;
}

export function clampFrameDelta(dt: number): number {
  if (!Number.isFinite(dt) || dt <= 0) return 0;
  return Math.min(dt, 0.05);
}

export function tierLabel(level: QualityLevel): string {
  const names: Record<TierName, string> = {
    base: '基础档',
    mid: '中端档',
    high: '高端档',
    flagship: '旗舰档',
  };
  return `${names[level.tier]} · ${level.id}`;
}

export class PerformanceManager {
  private index: number;
  private readonly samples = new Float32Array(WINDOW);
  private count = 0;
  private head = 0;
  private lastChangeAt = -1e15;

  constructor(startIndex: number) {
    this.index = Math.min(QUALITY_LADDER.length - 1, Math.max(0, startIndex | 0));
  }

  get level(): QualityLevel {
    return QUALITY_LADDER[this.index];
  }

  get tierIndex(): number {
    return this.index;
  }

  record(frameMs: number): void {
    const sample = Math.min(Math.max(frameMs, 0), 100);
    this.samples[this.head] = sample;
    this.head = (this.head + 1) % WINDOW;
    this.count = Math.min(WINDOW, this.count + 1);
  }

  sample(): { fps: number; frameTime: number } {
    if (this.count === 0) return { fps: 0, frameTime: 0 };
    let sum = 0;
    for (let i = 0; i < this.count; i += 1) sum += this.samples[i];
    const frameTime = sum / this.count;
    return { fps: frameTime > 0 ? 1000 / frameTime : 0, frameTime };
  }

  evaluate(nowMs: number): PerformanceDecision {
    const current = this.level;
    if (this.count < MIN_SAMPLES || nowMs - this.lastChangeAt < COOLDOWN_MS) {
      return { index: this.index, level: current, changed: false, reason: 'hold' };
    }

    const { fps } = this.sample();
    if (fps < current.targetFps * DOWN_RATIO && this.index > 0) {
      return this.commit(this.index - 1, nowMs, 'degrade');
    }

    if (this.index < QUALITY_LADDER.length - 1) {
      const next = QUALITY_LADDER[this.index + 1];
      if (fps >= next.targetFps * UP_RATIO) {
        return this.commit(this.index + 1, nowMs, 'upgrade');
      }
    }

    return { index: this.index, level: current, changed: false, reason: 'hold' };
  }

  private commit(index: number, nowMs: number, reason: 'degrade' | 'upgrade'): PerformanceDecision {
    this.index = index;
    this.lastChangeAt = nowMs;
    this.count = 0;
    this.head = 0;
    return { index, level: this.level, changed: true, reason };
  }
}
