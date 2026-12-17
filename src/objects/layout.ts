import { clamp, mulberry32 } from '../core/math';

export const TREE = {
  height: 4.7,
  baseRadius: 2.02,
  layers: 9,
  trunkHeight: 0.48,
} as const;

export const SNOW_SPAN = 12;

export interface ParticleBuffers {
  positions: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
  phases: Float32Array;
  style: Float32Array;
  count: number;
}

export interface OrnamentInstance {
  x: number;
  y: number;
  z: number;
  scale: number;
  phase: number;
  gold: boolean;
}

export function treeRadiusAt(y: number): number {
  const t = clamp((y - 0.28) / TREE.height, 0, 1);
  return TREE.baseRadius * (1 - t) ** 0.74;
}

function layerSequence(count: number, weights: number[]): number[] {
  const layers = weights.length;
  const sum = weights.reduce((total, weight) => total + weight, 0);
  const counts = weights.map((weight) => Math.max(1, Math.round((count * weight) / sum)));
  let diff = count - counts.reduce((total, value) => total + value, 0);
  let guard = 0;
  while (diff !== 0 && guard < count * 4) {
    const index = guard % layers;
    if (diff > 0) {
      counts[index] += 1;
      diff -= 1;
    } else if (counts[index] > 1) {
      counts[index] -= 1;
      diff += 1;
    }
    guard += 1;
  }

  const sequence = new Array<number>(count);
  const cursor = counts.map(() => 0);
  let written = 0;
  while (written < count) {
    let progressed = false;
    for (let layer = 0; layer < layers; layer += 1) {
      if (cursor[layer] < counts[layer]) {
        sequence[written] = layer;
        cursor[layer] += 1;
        written += 1;
        progressed = true;
        if (written >= count) break;
      }
    }
    if (!progressed) break;
  }
  return sequence;
}

export function generateTree(count: number, seed = 20251225): ParticleBuffers {
  const rand = mulberry32(seed);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const style = new Float32Array(count);
  const weights = Array.from({ length: TREE.layers }, (_, layer) => {
    const t = layer / (TREE.layers - 1);
    return treeRadiusAt(0.35 + t * TREE.height) ** 1.2 + 0.2;
  });
  const sequence = layerSequence(count, weights);

  for (let index = 0; index < count; index += 1) {
    const layerIndex = sequence[index] ?? 0;
    const t = layerIndex / (TREE.layers - 1);
    const yBase = 0.32 + t * (TREE.height - 0.62);
    const radius = treeRadiusAt(yBase) * (0.9 + 0.1 * Math.sin(layerIndex * 1.7 + 0.4));
    const boughs = 7 + (layerIndex % 3);
    const bough = Math.floor(rand() * boughs);
    const along = rand() ** 0.62;
    const core = rand() < 0.12;
    const fill = !core && rand() < 0.16;
    const twist = layerIndex * 0.62;
    const spread = fill ? (rand() - 0.5) * 0.7 : (rand() - 0.5) * 0.2;
    const angle = twist + (bough / boughs) * Math.PI * 2 + spread;
    const reach = core ? along * 0.42 : 0.16 + along * 0.84;
    const rr = radius * reach;
    const droop = core ? 0 : along * (0.22 + (1 - t) * 0.34);
    let y = yBase - droop + (rand() - 0.5) * 0.28;
    let x = Math.cos(angle) * rr;
    let z = Math.sin(angle) * rr;
    let sparkle = 0;
    let red = 0.05 + along * 0.12;
    let green = 0.22 + along * 0.42 + rand() * 0.05;
    let blue = 0.1 + along * 0.08;
    let size = 5.5 + rand() * 4.5;

    if (index % 28 === 0) {
      const trunkT = rand();
      y = trunkT * TREE.trunkHeight;
      const trunkR = 0.05 + trunkT * 0.08;
      const trunkA = rand() * Math.PI * 2;
      x = Math.cos(trunkA) * trunkR;
      z = Math.sin(trunkA) * trunkR;
      red = 0.03;
      green = 0.1 + rand() * 0.04;
      blue = 0.05;
      size = 4 + rand() * 2;
      sparkle = 0;
    } else if (!core && index % 13 === 5) {
      sparkle = 1;
      red = 0.95;
      green = 0.78 + rand() * 0.12;
      blue = 0.38;
      size = 9 + rand() * 6;
    } else if (rand() < 0.18) {
      green *= 0.62;
      red *= 0.7;
    }

    positions[index * 3] = x;
    positions[index * 3 + 1] = Math.max(0, y);
    positions[index * 3 + 2] = z;
    colors[index * 3] = red;
    colors[index * 3 + 1] = green;
    colors[index * 3 + 2] = blue;
    sizes[index] = size;
    phases[index] = rand() * Math.PI * 2;
    style[index] = sparkle;
  }

  return { positions, colors, sizes, phases, style, count };
}

export function generateGolden(count: number, seed = 88): ParticleBuffers {
  const rand = mulberry32(seed);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const style = new Float32Array(count);

  for (let index = 0; index < count; index += 1) {
    const helical = index % 2 === 0;
    const t = helical ? index / count : rand() ** 0.7;
    const y = 0.42 + t * (TREE.height - 0.15);
    const angle = helical ? t * Math.PI * 9.5 + (index % 4) * 0.4 : rand() * Math.PI * 2;
    const radius = treeRadiusAt(y) * (helical ? 1.16 : 1.02 + rand() * 0.62) + 0.08;
    const speed = (0.12 + rand() * 0.28) * (rand() < 0.5 ? 1 : -1);
    positions[index * 3] = Math.cos(angle) * radius;
    positions[index * 3 + 1] = y;
    positions[index * 3 + 2] = Math.sin(angle) * radius;
    const warm = rand();
    colors[index * 3] = 0.92 + warm * 0.08;
    colors[index * 3 + 1] = 0.7 + warm * 0.22;
    colors[index * 3 + 2] = 0.32 + warm * 0.2;
    sizes[index] = 3.2 + rand() * 4.4;
    phases[index] = angle;
    style[index] = speed;
  }

  return { positions, colors, sizes, phases, style, count };
}

export function generateSnow(count: number, seed = 19): ParticleBuffers {
  const rand = mulberry32(seed);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const style = new Float32Array(count);

  for (let index = 0; index < count; index += 1) {
    positions[index * 3] = (rand() - 0.5) * 16;
    positions[index * 3 + 1] = rand() * SNOW_SPAN;
    positions[index * 3 + 2] = (rand() - 0.5) * 12;
    colors[index * 3] = 0.9;
    colors[index * 3 + 1] = 0.94;
    colors[index * 3 + 2] = 1;
    sizes[index] = 2.4 + rand() * 5.5;
    phases[index] = rand() * Math.PI * 2;
    style[index] = 0.28 + rand() * 0.85;
  }

  return { positions, colors, sizes, phases, style, count };
}

export function generateStars(count: number, seed = 41): ParticleBuffers {
  const rand = mulberry32(seed);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const style = new Float32Array(count);

  for (let index = 0; index < count; index += 1) {
    const cosY = 1 - rand() * 1.28;
    const sinY = Math.sqrt(Math.max(0, 1 - cosY * cosY));
    const theta = rand() * Math.PI * 2;
    const radius = 26 + rand() * 38;
    positions[index * 3] = Math.cos(theta) * sinY * radius;
    positions[index * 3 + 1] = cosY * radius;
    positions[index * 3 + 2] = Math.sin(theta) * sinY * radius;
    const gold = rand() < 0.12;
    colors[index * 3] = gold ? 1 : 0.82 + rand() * 0.18;
    colors[index * 3 + 1] = gold ? 0.86 : 0.88 + rand() * 0.12;
    colors[index * 3 + 2] = gold ? 0.55 : 1;
    sizes[index] = rand() < 0.08 ? 4.5 + rand() * 2 : 1.2 + rand() * 2.2;
    phases[index] = rand() * Math.PI * 2;
    style[index] = 0.35 + rand() * 0.9;
  }

  return { positions, colors, sizes, phases, style, count };
}

export function generateOrnaments(count: number, seed = 77): OrnamentInstance[] {
  const rand = mulberry32(seed);
  const items: OrnamentInstance[] = [];
  for (let index = 0; index < count; index += 1) {
    const t = 0.14 + ((index % 8) / 8) * 0.74;
    const y = 0.62 + t * (TREE.height - 1.15);
    const radius = treeRadiusAt(y) * (0.42 + rand() * 0.28);
    const angle = index * 2.399963229728653 + rand() * 0.25;
    items.push({
      x: Math.cos(angle) * radius,
      y,
      z: Math.sin(angle) * radius,
      scale: 0.045 + rand() * 0.028,
      phase: rand() * Math.PI * 2,
      gold: index % 2 === 0,
    });
  }
  return items;
}
