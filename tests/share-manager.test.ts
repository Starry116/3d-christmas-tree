/** OWNER: agent-c. Share stays on-device and still builds a PNG without a share API. */
import { inflateSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SHARE_PNG } from '../src/core/shareContract'
import { ShareManager, encodeBlessingCardPng, pngCrc32, zlibAdler32 } from '../src/ui/ShareManager'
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

  it('builds a PNG blob when the share API is missing', async () => {
    expect(pngCrc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
    expect(zlibAdler32(new TextEncoder().encode('Wikipedia'))).toBe(0x11e60398)
    const shareApi = typeof navigator !== 'undefined' && typeof navigator.share === 'function'
    expect(shareApi).toBe(false)
    const share = new ShareManager()
    const blob = await share.createPngBlob()
    expect(blob.type).toBe('image/png')
    const bytes = new Uint8Array(await blob.arrayBuffer())
    expect([...bytes.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10])
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    expect(view.getUint32(16)).toBe(SHARE_PNG.width)
    expect(view.getUint32(20)).toBe(SHARE_PNG.height)
    const idat = readIdat(bytes, view)
    const inflated = inflateSync(idat)
    expect(inflated.length).toBe((1 + SHARE_PNG.width * 3) * SHARE_PNG.height)
    const direct = encodeBlessingCardPng()
    expect(direct[0]).toBe(137)
    expect(DEFAULT_BLESSING.lines).toHaveLength(3)
  })
})

function readIdat(bytes: Uint8Array, view: DataView): Uint8Array {
  let offset = 8
  let idat: Uint8Array | null = null
  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset)
    const type = String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7])
    const data = bytes.subarray(offset + 8, offset + 8 + length)
    if (type === 'IDAT') idat = data
    offset += 12 + length
    if (type === 'IEND') break
  }
  if (!idat) throw new Error('PNG 缺少 IDAT')
  return idat
}
