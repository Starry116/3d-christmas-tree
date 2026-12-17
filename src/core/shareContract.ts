/** OWNER: controller. Share stays on-device. Phase 0 does not call a backend. */

export const SHARE_PNG = {
  width: 1080,
  height: 1350,
} as const

export type ShareMethod = 'save-png' | 'system-share'

export type ShareAttempt =
  | {
      ok: false
      status: 'blessing-required'
      method: ShareMethod
    }
  | {
      ok: false
      status: 'not-implemented'
      method: ShareMethod
      width: typeof SHARE_PNG.width
      height: typeof SHARE_PNG.height
    }
