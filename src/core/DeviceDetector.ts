import type { DeviceProfile, TierName } from './types';

const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|microsoft basic render|software/i;

export function supportsWebGL2(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

export function readDeviceProfile(): DeviceProfile {
  const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const profile: DeviceProfile = {
    webgl2: false,
    coarsePointer,
    reducedMotion,
    deviceMemoryGB: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null,
    cores: navigator.hardwareConcurrency || 4,
    maxTextureSize: 0,
    renderer: '',
    isSoftware: false,
  };

  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return profile;
    profile.webgl2 = true;
    profile.maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    if (debug) {
      profile.renderer = String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) || '');
      profile.isSoftware = SOFTWARE_RENDERER.test(profile.renderer);
    }
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    profile.webgl2 = false;
  }

  return profile;
}

/**
 * Performance tier from capability signals. A model name in the renderer
 * string must not promote the device; phones without memory hints stay mid
 * until the frame-time controller moves them.
 */
export function estimateInitialTier(profile: DeviceProfile): TierName {
  if (!profile.webgl2 || profile.isSoftware) return 'base';
  if (profile.maxTextureSize > 0 && profile.maxTextureSize < 4096) return 'base';

  const memory = profile.deviceMemoryGB;
  if (memory !== null && memory <= 2) return 'base';
  if (memory !== null && memory <= 4) return 'mid';
  if (profile.coarsePointer && memory === null) return 'mid';
  if ((memory ?? 0) >= 8 && profile.cores >= 8 && !profile.coarsePointer) return 'flagship';
  if ((memory ?? 0) >= 8 && profile.cores >= 8) return 'high';
  if ((memory ?? 0) >= 6 && profile.cores >= 6) return 'high';
  return 'mid';
}
