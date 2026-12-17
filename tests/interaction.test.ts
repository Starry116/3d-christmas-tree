import { describe, expect, it } from 'vitest';
import { AnimationController, REST_POSE } from '../src/interaction/AnimationController';
import {
  PITCH_MAX,
  PITCH_MIN,
  ZOOM_MAX,
  ZOOM_MIN,
  clampPitch,
  clampZoom,
  isTap,
  pinchFactor,
  shouldResumeAutoRotate,
} from '../src/interaction/gestures';
import { planSave, planShare, saveGuidance, shareGuidance } from '../src/ui/ShareManager';

describe('touch gestures', () => {
  it('limits pitch and zoom', () => {
    expect(clampPitch(2)).toBe(PITCH_MAX);
    expect(clampPitch(-2)).toBe(PITCH_MIN);
    expect(clampZoom(0.1)).toBe(ZOOM_MIN);
    expect(clampZoom(4)).toBe(ZOOM_MAX);
  });

  it('zooms in when a pinch grows and ignores a drag that moved', () => {
    expect(pinchFactor(100, 140)).toBeLessThan(1);
    expect(pinchFactor(140, 100)).toBeGreaterThan(1);
    expect(pinchFactor(0, 20)).toBe(1);
    expect(isTap(8, 180)).toBe(true);
    expect(isTap(30, 180)).toBe(false);
    expect(isTap(4, 900)).toBe(false);
  });

  it('resumes auto rotation only after the idle gap', () => {
    expect(shouldResumeAutoRotate(3000, false, false)).toBe(true);
    expect(shouldResumeAutoRotate(1000, false, false)).toBe(false);
    expect(shouldResumeAutoRotate(5000, true, false)).toBe(false);
    expect(shouldResumeAutoRotate(5000, false, true)).toBe(false);
  });
});

describe('gift opening timeline', () => {
  it('presses, opens, bursts and reveals the card once', () => {
    const animation = new AnimationController();
    expect(animation.open()).toBe(true);
    expect(animation.open()).toBe(false);
    const pressed = animation.update(0.12);
    expect(pressed.scale).toBeLessThan(0.98);

    let burst = false;
    let card = false;
    let brightest = 1;
    let lid = 0;
    for (let step = 0; step < 20; step += 1) {
      const frame = animation.update(0.1);
      burst = burst || frame.burstEdge;
      card = card || frame.cardEdge;
      brightest = Math.max(brightest, frame.exposure);
      lid = frame.lid;
    }
    expect(burst).toBe(true);
    expect(card).toBe(true);
    expect(brightest).toBeGreaterThan(1.1);
    expect(lid).toBeLessThan(-1.5);
    expect(animation.phase).toBe('open');
  });

  it('closes the lid without restarting the scene pose', () => {
    const animation = new AnimationController();
    animation.open();
    for (let step = 0; step < 20; step += 1) animation.update(0.1);
    expect(animation.close()).toBe(true);
    let lid = -2;
    for (let step = 0; step < 10; step += 1) lid = animation.update(0.1).lid;
    expect(animation.phase).toBe('idle');
    expect(lid).toBeCloseTo(REST_POSE.lid, 5);
    expect(animation.update(0.1).light).toBe(0);
  });
});

describe('share fallback', () => {
  it('uses a preview on iOS and WeChat, and a download elsewhere', () => {
    expect(planSave('Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X)')).toBe('preview');
    expect(planSave('Mozilla/5.0 MicroMessenger')).toBe('preview');
    expect(planSave('Mozilla/5.0 (X11; Linux x86_64) Chrome/120.0.0.0')).toBe('download');
    expect(saveGuidance('MicroMessenger')).toContain('微信');
    expect(saveGuidance('iPhone')).toContain('长按');
  });

  it('shares a file only when the browser says it can', () => {
    expect(planShare(true)).toBe('native-file');
    expect(planShare(false)).toBe('preview');
    expect(shareGuidance('MicroMessenger')).toContain('长按图片');
    expect(shareGuidance('Chrome')).toContain('无法直接调起系统分享');
  });
});
