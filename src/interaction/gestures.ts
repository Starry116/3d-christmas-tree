import { clamp } from '../core/math';

export const PITCH_MIN = -0.08;
export const PITCH_MAX = 0.36;
export const ZOOM_MIN = 0.72;
export const ZOOM_MAX = 1.42;
export const TAP_DISTANCE = 14;
export const TAP_DURATION = 450;
export const AUTO_RESUME_MS = 2800;
export const AUTO_YAW_SPEED = 0.16;

export function clampPitch(value: number): number {
  return clamp(value, PITCH_MIN, PITCH_MAX);
}

export function clampZoom(value: number): number {
  return clamp(value, ZOOM_MIN, ZOOM_MAX);
}

export function pinchFactor(previousDistance: number, nextDistance: number): number {
  if (!(previousDistance > 0) || !(nextDistance > 0)) return 1;
  return previousDistance / nextDistance;
}

export function isTap(distance: number, durationMs: number): boolean {
  return distance <= TAP_DISTANCE && durationMs >= 0 && durationMs <= TAP_DURATION;
}

export function shouldResumeAutoRotate(idleMs: number, interacting: boolean, reducedMotion: boolean): boolean {
  if (reducedMotion || interacting) return false;
  return idleMs >= AUTO_RESUME_MS;
}
