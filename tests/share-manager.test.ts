/** OWNER: agent-c. Contract tests for the share stub. */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SHARE_PNG } from '../src/core/shareContract'
import { ShareManager } from '../src/ui/ShareManager'
import { DEFAULT_BLESSING } from '../src/core/blessings'

describe('share contract', () => {
  it('uses the preset card size and does not perform a share', () => {
    const share = new ShareManager()
    expect(SHARE_PNG).toEqual({ width: 1080, height: 1350 })
    expect(share.request('save-png', false)).toEqual({
      ok: false,
      status: 'blessing-required',
      method: 'save-png',
    })
    expect(share.request('system-share', true)).toEqual({
      ok: false,
      status: 'not-implemented',
      method: 'system-share',
      width: 1080,
      height: 1350,
    })
    expect(DEFAULT_BLESSING.lines).toHaveLength(3)
    expect(DEFAULT_BLESSING.mark).toBe('MERRY CHRISTMAS')
  })

  it('does not reach a network from the share module', () => {
    const text = readFileSync('src/ui/ShareManager.ts', 'utf8')
    expect(text).not.toMatch(/\bfetch\s*\(/)
    expect(text).not.toContain('http://')
    expect(text).not.toContain('https://')
  })
})
