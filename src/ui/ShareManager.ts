/**
 * OWNER: agent-c.
 * On-device PNG. No upload. The frozen ShareAttempt type has no success branch.
 * Do not add setTimeout or setInterval.
 */

import { DEFAULT_BLESSING } from '../core/blessings'
import { SHARE_PNG, type ShareAttempt, type ShareMethod } from '../core/shareContract'
import { StubVisualModule } from '../core/stubModule'
import type { SceneContext } from '../types/modules'

const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10]
const CRC_TABLE = buildCrcTable()

const BITMAP: Record<string, readonly number[]> = {
  A: [0b01110, 0b10001, 0b10001, 0b11111, 0b10001, 0b10001, 0b10001],
  C: [0b01110, 0b10001, 0b10000, 0b10000, 0b10000, 0b10001, 0b01110],
  E: [0b11111, 0b10000, 0b10000, 0b11110, 0b10000, 0b10000, 0b11111],
  H: [0b10001, 0b10001, 0b10001, 0b11111, 0b10001, 0b10001, 0b10001],
  I: [0b01110, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0b01110],
  M: [0b10001, 0b11011, 0b10101, 0b10101, 0b10001, 0b10001, 0b10001],
  R: [0b11110, 0b10001, 0b10001, 0b11110, 0b10100, 0b10010, 0b10001],
  S: [0b01111, 0b10000, 0b10000, 0b01110, 0b00001, 0b00001, 0b11110],
  T: [0b11111, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100],
  Y: [0b10001, 0b10001, 0b01010, 0b00100, 0b00100, 0b00100, 0b00100],
}

let activeShare: ShareManager | null = null

export function getMountedShareManager(): ShareManager | null {
  return activeShare
}

export function pngCrc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (let index = 0; index < bytes.length; index += 1) {
    crc = CRC_TABLE[(crc ^ bytes[index]) & 0xff] ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

export function zlibAdler32(data: Uint8Array): number {
  let a = 1
  let b = 0
  const nmax = 5552
  for (let index = 0; index < data.length; index += 1) {
    a += data[index]
    b += a
    if (index % nmax === nmax - 1) {
      a %= 65521
      b %= 65521
    }
  }
  a %= 65521
  b %= 65521
  return ((b << 16) | a) >>> 0
}

export function encodeBlessingCardPng(width = SHARE_PNG.width, height = SHARE_PNG.height): Uint8Array {
  const stride = 1 + width * 3
  const raw = new Uint8Array(stride * height)
  const row = new Uint8Array(width * 3)
  for (let x = 0; x < width; x += 1) {
    row[x * 3] = 0x05
    row[x * 3 + 1] = 0x08
    row[x * 3 + 2] = 0x17
  }
  for (let y = 0; y < height; y += 1) {
    raw[y * stride] = 0
    raw.set(row, y * stride + 1)
  }
  fillRect(raw, width, 70, 90, width - 140, height - 180, 0x08, 0x13, 0x2b)
  strokeRect(raw, width, 70, 90, width - 140, height - 180, 4, 0xe4, 0xb8, 0x5d)
  drawCenteredText(raw, width, DEFAULT_BLESSING.mark, height * 0.22, 8, 255, 229, 161)
  for (let index = 0; index < DEFAULT_BLESSING.lines.length; index += 1) {
    const y = Math.round(height * (0.38 + index * 0.08))
    fillRect(raw, width, Math.round(width * 0.2), y, Math.round(width * 0.6), 3, 0xf4, 0xc6, 0x6a)
  }
  paintStar(raw, width, 120, 150)
  paintStar(raw, width, width - 140, 180)
  paintStar(raw, width, width / 2, height - 180)
  return wrapPng(width, height, raw)
}

export class ShareManager extends StubVisualModule {
  private context: Partial<SceneContext> | null = null
  private retainedUrl: string | null = null

  constructor() {
    super('share-manager')
  }

  override mount(context: SceneContext): void {
    super.mount(context)
    this.context = context
    activeShare = this
  }

  override dispose(): void {
    if (activeShare === this) activeShare = null
    if (this.retainedUrl) URL.revokeObjectURL(this.retainedUrl)
    this.retainedUrl = null
    this.context = null
    super.dispose()
  }

  request(method: ShareMethod, blessingVisible: boolean): ShareAttempt {
    if (!blessingVisible) return { ok: false, status: 'blessing-required', method }
    if (typeof document !== 'undefined') void this.perform(method)
    return {
      ok: false,
      status: 'not-implemented',
      method,
      width: SHARE_PNG.width,
      height: SHARE_PNG.height,
    }
  }

  async createPngBlob(): Promise<Blob> {
    const drawn = await this.blobFromCanvas()
    if (drawn) return drawn
    return pngBytesToBlob(encodeBlessingCardPng())
  }

  async saveToDevice(): Promise<Blob | null> {
    const blob = await this.createPngBlob()
    if (this.triggerDownload(blob)) {
      this.emitCompleted('save-png')
      return blob
    }
    return blob
  }

  async shareWithSystem(): Promise<Blob | null> {
    const blob = await this.createPngBlob()
    const nav = typeof navigator === 'undefined' ? null : navigator
    if (!nav || typeof nav.share !== 'function') {
      if (this.triggerDownload(blob)) this.emitCompleted('save-png')
      return blob
    }
    const file = new File([blob], 'starlight-christmas.png', { type: 'image/png' })
    const text = [DEFAULT_BLESSING.mark, ...DEFAULT_BLESSING.lines].join('\n')
    const canFile = typeof nav.canShare === 'function' && nav.canShare({ files: [file] })
    try {
      if (canFile) {
        await nav.share({ title: 'Merry Christmas', text, files: [file] })
        this.emitCompleted('system-share')
        return blob
      }
      await nav.share({ title: 'Merry Christmas', text })
      if (this.triggerDownload(blob)) this.emitCompleted('system-share')
      return blob
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return blob
      if (this.triggerDownload(blob)) this.emitCompleted('save-png')
      return blob
    }
  }

  private async perform(method: ShareMethod): Promise<void> {
    if (method === 'system-share') await this.shareWithSystem()
    else await this.saveToDevice()
  }

  private async blobFromCanvas(): Promise<Blob | null> {
    if (typeof document === 'undefined') return null
    const canvas = document.createElement('canvas')
    canvas.width = SHARE_PNG.width
    canvas.height = SHARE_PNG.height
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    paintCanvasCard(ctx, canvas.width, canvas.height)
    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/png')
    })
  }

  private triggerDownload(blob: Blob): boolean {
    if (typeof document === 'undefined' || typeof URL === 'undefined') return false
    try {
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'starlight-christmas.png'
      link.rel = 'noopener'
      document.body.append(link)
      link.click()
      link.remove()
      if (this.retainedUrl) URL.revokeObjectURL(this.retainedUrl)
      this.retainedUrl = url
      return true
    } catch {
      return false
    }
  }

  private emitCompleted(method: ShareMethod): void {
    this.context?.bus?.emit('share:completed', {
      method,
      width: SHARE_PNG.width,
      height: SHARE_PNG.height,
    })
  }
}

function pngBytesToBlob(bytes: Uint8Array): Blob {
  const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
  return new Blob([copy], { type: 'image/png' })
}

function paintCanvasCard(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  ctx.fillStyle = '#050817'
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = '#08132b'
  roundRect(ctx, 80, 110, width - 160, height - 220, 36)
  ctx.fill()
  ctx.strokeStyle = '#e4b85d'
  ctx.lineWidth = 4
  roundRect(ctx, 80, 110, width - 160, height - 220, 36)
  ctx.stroke()
  ctx.fillStyle = '#f4c66a'
  for (const [x, y] of [
    [140, 180],
    [width - 150, 210],
    [width / 2, height - 200],
  ] as const) {
    ctx.beginPath()
    ctx.arc(x, y, 4, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = '#ffe5a1'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '600 42px Palatino, "Palatino Linotype", serif'
  ctx.fillText(DEFAULT_BLESSING.mark, width / 2, height * 0.28)
  ctx.font = '34px "Songti SC", "STSong", Palatino, serif'
  DEFAULT_BLESSING.lines.forEach((line, index) => {
    ctx.fillText(line, width / 2, height * 0.42 + index * 90)
  })
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + width, y, x + width, y + height, radius)
  ctx.arcTo(x + width, y + height, x, y + height, radius)
  ctx.arcTo(x, y + height, x, y, radius)
  ctx.arcTo(x, y, x + width, y, radius)
  ctx.closePath()
}

function buildCrcTable(): Uint32Array {
  const table = new Uint32Array(256)
  for (let index = 0; index < 256; index += 1) {
    let value = index
    for (let bit = 0; bit < 8; bit += 1) {
      value = (value & 1) === 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
    }
    table[index] = value >>> 0
  }
  return table
}

function fillRect(
  raw: Uint8Array,
  width: number,
  x0: number,
  y0: number,
  rectW: number,
  rectH: number,
  red: number,
  green: number,
  blue: number,
): void {
  const stride = 1 + width * 3
  const xStart = Math.max(0, Math.round(x0))
  const yStart = Math.max(0, Math.round(y0))
  const xEnd = Math.min(width, xStart + Math.round(rectW))
  const yEnd = Math.min(raw.length / stride, yStart + Math.round(rectH))
  for (let y = yStart; y < yEnd; y += 1) {
    let index = y * stride + 1 + xStart * 3
    for (let x = xStart; x < xEnd; x += 1) {
      raw[index] = red
      raw[index + 1] = green
      raw[index + 2] = blue
      index += 3
    }
  }
}

function strokeRect(
  raw: Uint8Array,
  width: number,
  x: number,
  y: number,
  rectW: number,
  rectH: number,
  thickness: number,
  red: number,
  green: number,
  blue: number,
): void {
  fillRect(raw, width, x, y, rectW, thickness, red, green, blue)
  fillRect(raw, width, x, y + rectH - thickness, rectW, thickness, red, green, blue)
  fillRect(raw, width, x, y, thickness, rectH, red, green, blue)
  fillRect(raw, width, x + rectW - thickness, y, thickness, rectH, red, green, blue)
}

function paintStar(raw: Uint8Array, width: number, x: number, y: number): void {
  fillRect(raw, width, x - 8, y - 1, 16, 3, 0xf4, 0xc6, 0x6a)
  fillRect(raw, width, x - 1, y - 8, 3, 16, 0xf4, 0xc6, 0x6a)
}

function drawCenteredText(
  raw: Uint8Array,
  width: number,
  text: string,
  baseline: number,
  scale: number,
  red: number,
  green: number,
  blue: number,
): void {
  const glyphWidth = 5 * scale
  const gap = scale
  let total = 0
  for (const char of text) total += char === ' ' ? gap * 3 : glyphWidth + gap
  let cursor = Math.round((width - total) / 2)
  const top = Math.round(baseline)
  for (const char of text) {
    if (char === ' ') {
      cursor += gap * 3
      continue
    }
    const glyph = BITMAP[char]
    if (!glyph) {
      cursor += glyphWidth + gap
      continue
    }
    for (let row = 0; row < glyph.length; row += 1) {
      const bits = glyph[row]
      for (let col = 0; col < 5; col += 1) {
        if ((bits & (1 << (4 - col))) === 0) continue
        fillRect(raw, width, cursor + col * scale, top + row * scale, scale, scale, red, green, blue)
      }
    }
    cursor += glyphWidth + gap
  }
}

function wrapPng(width: number, height: number, raw: Uint8Array): Uint8Array {
  const ihdr = new Uint8Array(13)
  const view = new DataView(ihdr.buffer)
  view.setUint32(0, width)
  view.setUint32(4, height)
  ihdr[8] = 8
  ihdr[9] = 2
  const signature = Uint8Array.from(PNG_SIGNATURE)
  const header = pngChunk('IHDR', ihdr)
  const data = pngChunk('IDAT', encodeStoredZlib(raw))
  const end = pngChunk('IEND', new Uint8Array())
  const out = new Uint8Array(signature.length + header.length + data.length + end.length)
  out.set(signature, 0)
  out.set(header, signature.length)
  out.set(data, signature.length + header.length)
  out.set(end, signature.length + header.length + data.length)
  return out
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length)
  const view = new DataView(out.buffer)
  view.setUint32(0, data.length)
  out[4] = type.charCodeAt(0)
  out[5] = type.charCodeAt(1)
  out[6] = type.charCodeAt(2)
  out[7] = type.charCodeAt(3)
  out.set(data, 8)
  view.setUint32(8 + data.length, pngCrc32(out.subarray(4, 8 + data.length)))
  return out
}

function encodeStoredZlib(raw: Uint8Array): Uint8Array {
  const blocks = Math.max(1, Math.ceil(raw.length / 65535))
  const out = new Uint8Array(2 + blocks * 5 + raw.length + 4)
  out[0] = 0x78
  out[1] = 0x01
  let offset = 2
  let source = 0
  if (raw.length === 0) {
    out[offset] = 1
    out[offset + 1] = 0
    out[offset + 2] = 0
    out[offset + 3] = 0xff
    out[offset + 4] = 0xff
    offset += 5
  }
  while (source < raw.length) {
    const length = Math.min(65535, raw.length - source)
    const final = source + length >= raw.length
    out[offset] = final ? 1 : 0
    out[offset + 1] = length & 255
    out[offset + 2] = (length >> 8) & 255
    const complement = (~length) & 0xffff
    out[offset + 3] = complement & 255
    out[offset + 4] = (complement >> 8) & 255
    out.set(raw.subarray(source, source + length), offset + 5)
    offset += 5 + length
    source += length
  }
  const adler = zlibAdler32(raw)
  out[offset] = (adler >>> 24) & 255
  out[offset + 1] = (adler >>> 16) & 255
  out[offset + 2] = (adler >>> 8) & 255
  out[offset + 3] = adler & 255
  return out
}
