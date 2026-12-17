export type TierName = 'base' | 'mid' | 'high' | 'flagship';

export interface DeviceProfile {
  webgl2: boolean;
  coarsePointer: boolean;
  reducedMotion: boolean;
  deviceMemoryGB: number | null;
  cores: number;
  maxTextureSize: number;
  renderer: string;
  isSoftware: boolean;
}

export interface QualityLevel {
  id: string;
  tier: TierName;
  tree: number;
  golden: number;
  snow: number;
  stars: number;
  ornaments: number;
  burst: number;
  maxDpr: number;
  glow: number;
  antialias: boolean;
  targetFps: number;
}

export interface HudStats {
  fps: number;
  frameTime: number;
  tierLabel: string;
  particles: number;
  dpr: number;
  drawCalls: number;
  triangles: number;
}
