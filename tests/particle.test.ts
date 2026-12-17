import { describe, expect, it } from 'vitest';
import {
  SNOW_SPAN,
  TREE,
  generateGolden,
  generateSnow,
  generateStars,
  generateTree,
  treeRadiusAt,
} from '../src/objects/layout';

function radiusOf(data: { positions: Float32Array }, index: number): number {
  return Math.hypot(data.positions[index * 3], data.positions[index * 3 + 2]);
}

describe('particle tree layout', () => {
  it('is stable for the same seed and stays finite', () => {
    const first = generateTree(1200, 7);
    const second = generateTree(1200, 7);
    expect(Array.from(first.positions)).toEqual(Array.from(second.positions));
    for (let index = 0; index < first.count * 3; index += 1) {
      expect(Number.isFinite(first.positions[index])).toBe(true);
      expect(first.colors[index]).toBeGreaterThanOrEqual(0);
      expect(first.colors[index]).toBeLessThanOrEqual(1.2);
    }
  });

  it('tapers upward and is not a smooth cone', () => {
    const data = generateTree(5000, 3);
    const band = (y0: number, y1: number) => {
      const radii: number[] = [];
      for (let index = 0; index < data.count; index += 1) {
        const y = data.positions[index * 3 + 1];
        if (y >= y0 && y < y1) radii.push(radiusOf(data, index));
      }
      return radii;
    };
    const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
    const lower = band(0.55, 1.3);
    const upper = band(3.5, 4.4);
    expect(lower.length).toBeGreaterThan(40);
    expect(upper.length).toBeGreaterThan(20);
    expect(mean(lower)).toBeGreaterThan(mean(upper) * 1.6);

    const mid = band(1.7, 2.3);
    const average = mean(mid);
    const deviation = Math.sqrt(mid.reduce((sum, value) => sum + (value - average) ** 2, 0) / mid.length);
    expect(deviation).toBeGreaterThan(0.12);

    const bins = new Array<number>(12).fill(0);
    for (let index = 0; index < data.count; index += 1) {
      const y = data.positions[index * 3 + 1];
      if (y < 1.7 || y >= 2.3) continue;
      const angle = Math.atan2(data.positions[index * 3 + 2], data.positions[index * 3]);
      const bin = Math.min(11, Math.floor(((angle + Math.PI) / (Math.PI * 2)) * 12));
      bins[bin] += 1;
    }
    expect(Math.max(...bins)).toBeGreaterThan(Math.min(...bins) * 1.35);
  });

  it('keeps a full silhouette in the first quarter of the buffer', () => {
    const data = generateTree(4000, 11);
    const prefix = Math.floor(data.count * 0.25);
    let minY = Infinity;
    let maxY = -Infinity;
    for (let index = 0; index < prefix; index += 1) {
      const y = data.positions[index * 3 + 1];
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
    expect(maxY - minY).toBeGreaterThan(TREE.height * 0.65);
    expect(maxY).toBeLessThanOrEqual(TREE.height + 0.2);
  });

  it('places golden dust, snow and stars in range', () => {
    const golden = generateGolden(600, 4);
    let outside = 0;
    for (let index = 0; index < golden.count; index += 1) {
      const y = golden.positions[index * 3 + 1];
      const radius = radiusOf(golden, index);
      expect(y).toBeGreaterThan(0.2);
      expect(y).toBeLessThan(TREE.height + 0.3);
      if (radius > treeRadiusAt(y) * 0.95) outside += 1;
      expect(Number.isFinite(golden.style[index])).toBe(true);
    }
    expect(outside).toBeGreaterThan(golden.count * 0.7);

    const snow = generateSnow(200, 2);
    for (let index = 0; index < snow.count; index += 1) {
      expect(snow.positions[index * 3 + 1]).toBeGreaterThanOrEqual(0);
      expect(snow.positions[index * 3 + 1]).toBeLessThanOrEqual(SNOW_SPAN);
    }

    const stars = generateStars(300, 6);
    for (let index = 0; index < stars.count; index += 1) {
      const distance = Math.hypot(
        stars.positions[index * 3],
        stars.positions[index * 3 + 1],
        stars.positions[index * 3 + 2],
      );
      expect(distance).toBeGreaterThan(20);
      expect(distance).toBeLessThan(70);
    }
  });
});
