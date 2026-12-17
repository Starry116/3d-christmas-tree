import { lerp, smoothstep01 } from '../core/math';

export const OPEN_DURATION = 1.65;
export const CLOSE_DURATION = 0.72;
export const CARD_AT = 1.12;
export const BURST_AT = 0.48;

export type GiftPhase = 'idle' | 'opening' | 'open' | 'closing';

export interface GiftPose {
  scale: number;
  lid: number;
  light: number;
  exposure: number;
}

export interface GiftFrame extends GiftPose {
  burstEdge: boolean;
  cardEdge: boolean;
}

export const REST_POSE: GiftPose = { scale: 1, lid: 0, light: 0, exposure: 1 };
export const OPEN_POSE: GiftPose = { scale: 1, lid: -2.05, light: 0.85, exposure: 1 };

export function sampleOpening(elapsed: number): GiftPose {
  let scale = 1;
  if (elapsed < 0.12) scale = 1 - 0.06 * smoothstep01(elapsed / 0.12);
  else if (elapsed < 0.28) scale = 0.94 + 0.09 * smoothstep01((elapsed - 0.12) / 0.16);
  else scale = 1.03 - 0.03 * smoothstep01((elapsed - 0.28) / 0.2);

  const lid = -2.05 * smoothstep01((elapsed - 0.16) / 0.78);
  const light = 2.4 * smoothstep01((elapsed - 0.34) / 0.5);
  const center = 0.72;
  const width = 0.48;
  const distance = Math.abs(elapsed - center) / width;
  const bump = distance >= 1 ? 0 : (1 - distance) * (1 - distance);
  return { scale, lid, light, exposure: 1 + 0.16 * bump };
}

function lerpPose(from: GiftPose, to: GiftPose, t: number): GiftPose {
  return {
    scale: lerp(from.scale, to.scale, t),
    lid: lerp(from.lid, to.lid, t),
    light: lerp(from.light, to.light, t),
    exposure: lerp(from.exposure, to.exposure, t),
  };
}

export class AnimationController {
  phase: GiftPhase = 'idle';
  elapsed = 0;
  private burstFired = false;
  private cardShown = false;
  private closeFrom: GiftPose = OPEN_POSE;

  open(): boolean {
    if (this.phase === 'opening' || this.phase === 'open') return false;
    this.phase = 'opening';
    this.elapsed = 0;
    this.burstFired = false;
    this.cardShown = false;
    return true;
  }

  close(): boolean {
    if (this.phase !== 'opening' && this.phase !== 'open') return false;
    this.closeFrom = this.phase === 'open' ? OPEN_POSE : sampleOpening(this.elapsed);
    this.phase = 'closing';
    this.elapsed = 0;
    return true;
  }

  update(dt: number): GiftFrame {
    if (this.phase === 'idle') return { ...REST_POSE, burstEdge: false, cardEdge: false };
    this.elapsed += dt;

    if (this.phase === 'opening') {
      const pose = sampleOpening(this.elapsed);
      const burstEdge = !this.burstFired && this.elapsed >= BURST_AT;
      const cardEdge = !this.cardShown && this.elapsed >= CARD_AT;
      if (burstEdge) this.burstFired = true;
      if (cardEdge) this.cardShown = true;
      if (this.elapsed >= OPEN_DURATION) this.phase = 'open';
      return { ...pose, burstEdge, cardEdge };
    }

    if (this.phase === 'open') return { ...OPEN_POSE, burstEdge: false, cardEdge: false };

    const pose = lerpPose(this.closeFrom, REST_POSE, smoothstep01(this.elapsed / CLOSE_DURATION));
    if (this.elapsed >= CLOSE_DURATION) this.phase = 'idle';
    return { ...pose, burstEdge: false, cardEdge: false };
  }
}
