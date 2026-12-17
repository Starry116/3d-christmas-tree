/**
 * OWNER: agent-c.
 * Handwritten “Merry Christmas”, revealed only by greeting-reveal progress.
 * Portrait placement uses the frozen greeting band, under the tree and clear of the star.
 * Do not add setTimeout or setInterval.
 */

import { GREETING_GLYPH_END_US, SHOTS } from '../app/shots'
import { isIntroState, type ExperienceState } from '../app/ExperienceState'
import { PORTRAIT_BANDS } from '../core/composition'
import { StubVisualModule } from '../core/stubModule'
import type { ShotId } from '../types/experience'
import type { IntroTimeline } from '../types/experience'
import type { QualityProfile } from '../types/performance'
import type { SceneContext } from '../types/modules'

type Pt = readonly [number, number]

interface Glyph {
  advance: number
  strokes: readonly (readonly Pt[])[]
}

interface LooseContext extends Partial<SceneContext> {
  skip?: () => boolean
}

const Y_MAX = 0.95
const Y_MIN = -0.62

const WORD: readonly Glyph[] = [
  {
    advance: 1.02,
    strokes: [
      [
        [0.04, 0.02],
        [0.12, 0.42],
        [0.2, 0.78],
        [0.34, 0.8],
        [0.42, 0.36],
        [0.4, 0.08],
        [0.5, 0.42],
        [0.58, 0.76],
        [0.72, 0.7],
        [0.84, 0.22],
        [0.9, 0.02],
      ],
    ],
  },
  {
    advance: 0.58,
    strokes: [
      [
        [0.08, 0.28],
        [0.16, 0.48],
        [0.36, 0.5],
        [0.5, 0.34],
        [0.42, 0.14],
        [0.18, 0.12],
        [0.08, 0.28],
        [0.22, 0.34],
        [0.5, 0.3],
      ],
    ],
  },
  {
    advance: 0.42,
    strokes: [
      [
        [0.08, 0.06],
        [0.12, 0.32],
        [0.16, 0.5],
        [0.28, 0.46],
        [0.38, 0.28],
        [0.36, 0.14],
      ],
    ],
  },
  {
    advance: 0.42,
    strokes: [
      [
        [0.06, 0.06],
        [0.1, 0.3],
        [0.14, 0.5],
        [0.26, 0.44],
        [0.36, 0.26],
      ],
    ],
  },
  {
    advance: 0.62,
    strokes: [
      [
        [0.06, 0.46],
        [0.18, 0.18],
        [0.3, 0.08],
        [0.42, 0.32],
        [0.5, 0.5],
        [0.36, 0.12],
        [0.24, -0.12],
        [0.16, -0.32],
        [0.3, -0.22],
      ],
    ],
  },
  { advance: 0.36, strokes: [] },
  {
    advance: 0.74,
    strokes: [
      [
        [0.6, 0.64],
        [0.4, 0.82],
        [0.16, 0.68],
        [0.08, 0.4],
        [0.16, 0.12],
        [0.4, 0.02],
        [0.6, 0.16],
        [0.64, 0.28],
      ],
    ],
  },
  {
    advance: 0.58,
    strokes: [
      [
        [0.1, 0.02],
        [0.12, 0.4],
        [0.14, 0.82],
        [0.14, 0.46],
        [0.28, 0.34],
        [0.46, 0.4],
        [0.5, 0.16],
        [0.46, 0.02],
      ],
    ],
  },
  {
    advance: 0.46,
    strokes: [
      [
        [0.08, 0.04],
        [0.12, 0.28],
        [0.16, 0.48],
        [0.28, 0.42],
        [0.38, 0.22],
      ],
    ],
  },
  {
    advance: 0.28,
    strokes: [
      [
        [0.12, 0.02],
        [0.14, 0.24],
        [0.16, 0.46],
      ],
      [
        [0.16, 0.64],
        [0.16, 0.7],
      ],
    ],
  },
  {
    advance: 0.5,
    strokes: [
      [
        [0.38, 0.42],
        [0.22, 0.5],
        [0.08, 0.36],
        [0.16, 0.2],
        [0.34, 0.14],
        [0.42, 0.04],
        [0.22, 0.0],
        [0.08, 0.1],
      ],
    ],
  },
  {
    advance: 0.46,
    strokes: [
      [
        [0.2, 0.0],
        [0.18, 0.28],
        [0.16, 0.62],
        [0.24, 0.2],
        [0.36, 0.04],
      ],
      [
        [0.04, 0.4],
        [0.36, 0.42],
      ],
    ],
  },
  {
    advance: 0.9,
    strokes: [
      [
        [0.06, 0.04],
        [0.1, 0.28],
        [0.14, 0.48],
        [0.28, 0.44],
        [0.34, 0.2],
        [0.3, 0.04],
        [0.4, 0.3],
        [0.52, 0.48],
        [0.58, 0.18],
        [0.54, 0.02],
        [0.64, 0.28],
        [0.78, 0.42],
        [0.82, 0.12],
        [0.76, 0.0],
      ],
    ],
  },
  {
    advance: 0.54,
    strokes: [
      [
        [0.36, 0.38],
        [0.18, 0.46],
        [0.08, 0.28],
        [0.14, 0.08],
        [0.32, 0.04],
        [0.44, 0.2],
        [0.4, 0.4],
        [0.42, 0.06],
      ],
    ],
  },
  {
    advance: 0.52,
    strokes: [
      [
        [0.4, 0.4],
        [0.24, 0.5],
        [0.08, 0.34],
        [0.16, 0.16],
        [0.34, 0.1],
        [0.44, 0.02],
        [0.24, -0.02],
        [0.1, 0.08],
      ],
    ],
  },
]

const PLACED: Pt[][] = []
let wordWidth = 0
for (const glyph of WORD) {
  for (const stroke of glyph.strokes) {
    PLACED.push(smooth(stroke.map((point) => [point[0] + wordWidth, point[1]] as const)))
  }
  wordWidth += glyph.advance
}

const LETTER_LENGTH = PLACED.reduce((sum, stroke) => sum + polylineLength(stroke), 0)
const FLOURISH = smooth(flourishPoints(wordWidth))
const FLOURISH_LENGTH = polylineLength(FLOURISH)

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(1, Math.max(0, value))
}

function glyphEndProgress(): number {
  const shot = SHOTS.find((item) => item.id === 'greeting-reveal')
  if (!shot) return 0.56
  const span = shot.endUs - shot.startUs
  if (span <= 0) return 1
  const raw = (GREETING_GLYPH_END_US - shot.startUs) / span
  return Math.min(0.92, Math.max(0.2, raw))
}

export function greetingStrokeModel(progress: number): { letters: number; flourish: number } {
  const end = glyphEndProgress()
  const reveal = clamp01(progress)
  const letters = Math.min(1, reveal / end)
  const flourish = reveal <= end ? 0 : (reveal - end) / (1 - end)
  return { letters, flourish }
}

export function wireSkipActivation(
  target: { addEventListener(type: string, listener: EventListener): void },
  skip: () => boolean,
): void {
  target.addEventListener('click', () => {
    skip()
  })
}

function readSkip(context: LooseContext | null): (() => boolean) | null {
  if (typeof context?.skip === 'function') {
    const skip = context.skip
    return () => Boolean(skip())
  }
  if (typeof window !== 'undefined' && import.meta.env.DEV) {
    const skip = window.__STARLIGHT_DEV__?.skip
    if (typeof skip === 'function') return () => Boolean(skip())
  }
  return null
}

function ensureStyles(): void {
  if (typeof document === 'undefined') return
  if (document.getElementById('sl-greeting-style')) return
  const style = document.createElement('style')
  style.id = 'sl-greeting-style'
  style.textContent = [
    '.sl-greeting{position:absolute;left:50%;transform:translateX(-50%);pointer-events:none;z-index:4;}',
    '.sl-greeting canvas{width:100%;height:100%;display:block;}',
    '.sl-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);}',
    '.sl-skip{position:absolute;z-index:8;top:max(12px, env(safe-area-inset-top));',
    'right:max(12px, env(safe-area-inset-right));min-width:44px;min-height:44px;padding:0 12px;',
    'color:rgba(255,229,161,0.72);background:rgba(5,8,23,0.28);',
    'border:1px solid rgba(255,229,161,0.28);border-radius:999px;',
    'font:13px/1 "Iowan Old Style", Palatino, "Songti SC", serif;}',
    '.sl-skip[hidden]{display:none !important;}',
  ].join('')
  document.head.append(style)
}

export class GreetingTypography extends StubVisualModule {
  private context: LooseContext | null = null
  private root: HTMLDivElement | null = null
  private canvas: HTMLCanvasElement | null = null
  private skipButton: HTMLButtonElement | null = null
  private reveal = 0
  private pixelCap = 1.5
  private extraGlow = false
  private lastDrawKey = ''
  private viewW = -1
  private viewH = -1

  constructor() {
    super('greeting-typography')
  }

  override mount(context: SceneContext): void {
    super.mount(context)
    this.context = context
    this.attachDom()
    this.draw()
  }

  override update(timeSeconds: number, deltaSeconds: number): void {
    super.update(timeSeconds, deltaSeconds)
    this.ensureSkip()
    this.syncSkip()
    if (typeof window !== 'undefined') {
      if (window.innerWidth !== this.viewW || window.innerHeight !== this.viewH) {
        this.viewW = window.innerWidth
        this.viewH = window.innerHeight
        this.layoutBox()
        this.lastDrawKey = ''
      }
    }
    this.draw()
  }

  override setQuality(profile: QualityProfile): void {
    super.setQuality(profile)
    this.pixelCap = profile.pixelRatioCap
    this.extraGlow = profile.enableExtraGlow
    this.lastDrawKey = ''
    this.draw()
  }

  override setProgress(progress: number, shotId: ShotId): void {
    super.setProgress(progress, shotId)
    if (shotId !== 'greeting-reveal') return
    this.setReveal(progress)
  }

  override applyTimeline(timeline: IntroTimeline): void {
    super.applyTimeline(timeline)
    this.setReveal(timeline.greetingRevealProgress)
  }

  override dispose(): void {
    this.root?.remove()
    this.skipButton?.remove()
    this.root = null
    this.canvas = null
    this.skipButton = null
    this.context = null
    super.dispose()
  }

  getReveal(): number {
    return this.reveal
  }

  private setReveal(progress: number): void {
    const next = clamp01(progress)
    if (Math.abs(next - this.reveal) < 0.0001) return
    this.reveal = next
    this.lastDrawKey = ''
    this.draw()
  }

  private attachDom(): void {
    if (typeof document === 'undefined') return
    const parent = this.context?.renderer?.domElement?.parentElement
    if (!parent || this.root) return
    ensureStyles()
    const root = document.createElement('div')
    root.className = 'sl-greeting'
    const canvas = document.createElement('canvas')
    canvas.setAttribute('aria-hidden', 'true')
    const label = document.createElement('p')
    label.className = 'sl-sr'
    label.textContent = 'Merry Christmas'
    root.append(canvas, label)
    parent.append(root)
    this.root = root
    this.canvas = canvas
    this.layoutBox()
    this.ensureSkip()
  }

  private layoutBox(): void {
    const root = this.root
    if (!root || typeof window === 'undefined') return
    const portrait = window.innerHeight >= window.innerWidth
    if (portrait) {
      const [top, bottom] = PORTRAIT_BANDS.greeting
      root.style.top = `${top * 100}%`
      root.style.height = `${(bottom - top) * 100}%`
      root.style.width = 'min(88vw, 640px)'
    } else {
      root.style.top = '88%'
      root.style.height = '8%'
      root.style.width = 'min(56vw, 880px)'
    }
  }

  private ensureSkip(): void {
    if (this.skipButton || typeof document === 'undefined') return
    const skip = readSkip(this.context)
    if (!skip) return
    const parent = this.context?.renderer?.domElement?.parentElement
    if (!parent) return
    ensureStyles()
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'sl-skip'
    button.textContent = '跳过'
    button.setAttribute('aria-label', '跳过入场')
    wireSkipActivation(button, skip)
    parent.append(button)
    this.skipButton = button
    this.syncSkip()
  }

  private syncSkip(): void {
    const button = this.skipButton
    if (!button) return
    const state = this.readState()
    button.hidden = state !== null && !isIntroState(state)
  }

  private readState(): ExperienceState | null {
    if (typeof this.context?.getExperienceState !== 'function') return null
    return this.context.getExperienceState()
  }

  private draw(): void {
    const canvas = this.canvas
    const root = this.root
    if (!canvas || !root) return
    const cssW = root.clientWidth
    const cssH = root.clientHeight
    if (cssW < 2 || cssH < 2) return
    const dpr = Math.min(typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1, this.pixelCap || 1)
    const key = `${cssW}x${cssH}:${dpr}:${this.reveal.toFixed(4)}:${this.extraGlow ? 1 : 0}`
    if (key === this.lastDrawKey) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    this.lastDrawKey = key
    const width = Math.max(1, Math.round(cssW * dpr))
    const height = Math.max(1, Math.round(cssH * dpr))
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, cssW, cssH)
    if (this.reveal <= 0) return
    const model = greetingStrokeModel(this.reveal)
    const boundsH = Y_MAX - Y_MIN
    const scale = Math.min((cssW - 8) / wordWidth, (cssH - 4) / boundsH)
    const offsetX = (cssW - wordWidth * scale) / 2
    const offsetY = (cssH - boundsH * scale) / 2 + Y_MAX * scale
    const map = (point: Pt): [number, number] => [offsetX + point[0] * scale, offsetY - point[1] * scale]
    const stroke = Math.max(1.4, scale * 0.075)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    if (this.extraGlow) {
      ctx.globalAlpha = 0.28
      ctx.strokeStyle = '#FFE5A1'
      ctx.lineWidth = stroke * 3.4
      traceStrokes(ctx, model.letters, map)
      traceFlourish(ctx, model.flourish, map)
    }
    ctx.globalAlpha = 0.45
    ctx.strokeStyle = '#FFE5A1'
    ctx.lineWidth = stroke * 1.8
    traceStrokes(ctx, model.letters, map)
    traceFlourish(ctx, model.flourish, map)
    ctx.globalAlpha = 1
    ctx.strokeStyle = '#F4C66A'
    ctx.lineWidth = stroke
    const tip = traceStrokes(ctx, model.letters, map)
    traceFlourish(ctx, model.flourish, map)
    if (tip && model.letters < 1) {
      ctx.fillStyle = '#FFE5A1'
      ctx.beginPath()
      ctx.arc(tip[0], tip[1], stroke * 0.65, 0, Math.PI * 2)
      ctx.fill()
    }
    if (model.letters > 0.98 && PLACED.length > 0) {
      const end = PLACED[PLACED.length - 1]
      const last = end[end.length - 1]
      if (last) {
        const at = map(last)
        ctx.strokeStyle = '#FFE5A1'
        ctx.lineWidth = Math.max(1, stroke * 0.45)
        drawSpark(ctx, at[0] + stroke, at[1] - stroke, stroke * 1.6)
      }
    }
    ctx.globalAlpha = 1
  }
}

function traceStrokes(
  ctx: CanvasRenderingContext2D,
  coverage: number,
  map: (point: Pt) => [number, number],
): [number, number] | null {
  let remaining = LETTER_LENGTH * clamp01(coverage)
  let tip: [number, number] | null = null
  for (const stroke of PLACED) {
    const drawn = tracePolyline(ctx, stroke, remaining, map)
    remaining = drawn.remaining
    if (drawn.tip) tip = drawn.tip
    if (remaining <= 0) break
  }
  return tip
}

function traceFlourish(
  ctx: CanvasRenderingContext2D,
  coverage: number,
  map: (point: Pt) => [number, number],
): void {
  if (coverage <= 0) return
  tracePolyline(ctx, FLOURISH, FLOURISH_LENGTH * clamp01(coverage), map)
}

function tracePolyline(
  ctx: CanvasRenderingContext2D,
  points: readonly Pt[],
  budget: number,
  map: (point: Pt) => [number, number],
): { remaining: number; tip: [number, number] | null } {
  if (budget <= 0 || points.length < 2) return { remaining: budget, tip: null }
  ctx.beginPath()
  const start = map(points[0])
  ctx.moveTo(start[0], start[1])
  let remaining = budget
  let tip = start
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1]
    const next = points[index]
    const length = Math.hypot(next[0] - previous[0], next[1] - previous[1])
    if (length <= remaining) {
      tip = map(next)
      ctx.lineTo(tip[0], tip[1])
      remaining -= length
      continue
    }
    const t = length === 0 ? 0 : remaining / length
    tip = map([previous[0] + (next[0] - previous[0]) * t, previous[1] + (next[1] - previous[1]) * t])
    ctx.lineTo(tip[0], tip[1])
    remaining = 0
    break
  }
  ctx.stroke()
  return { remaining, tip }
}

function drawSpark(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  ctx.beginPath()
  ctx.moveTo(x, y - radius)
  ctx.lineTo(x, y + radius)
  ctx.moveTo(x - radius, y)
  ctx.lineTo(x + radius, y)
  ctx.moveTo(x - radius * 0.6, y - radius * 0.6)
  ctx.lineTo(x + radius * 0.6, y + radius * 0.6)
  ctx.moveTo(x + radius * 0.6, y - radius * 0.6)
  ctx.lineTo(x - radius * 0.6, y + radius * 0.6)
  ctx.stroke()
}

function flourishPoints(width: number): Pt[] {
  const points: Pt[] = []
  const steps = 28
  for (let index = 0; index <= steps; index += 1) {
    const t = index / steps
    const x = 0.2 + t * Math.max(0.1, width - 0.4)
    const y = -0.48 + Math.sin(t * Math.PI) * -0.06 + Math.sin(t * Math.PI * 2) * 0.02
    points.push([x, y])
  }
  return points
}

function smooth(points: readonly Pt[]): Pt[] {
  if (points.length < 3) return points.slice()
  const out: Pt[] = []
  for (let index = 0; index < points.length - 1; index += 1) {
    const p0 = points[Math.max(0, index - 1)]
    const p1 = points[index]
    const p2 = points[index + 1]
    const p3 = points[Math.min(points.length - 1, index + 2)]
    const steps = 6
    for (let step = 0; step < steps; step += 1) {
      out.push(catmull(p0, p1, p2, p3, step / steps))
    }
  }
  out.push(points[points.length - 1])
  return out
}

function catmull(p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number): Pt {
  const t2 = t * t
  const t3 = t2 * t
  const x =
    0.5 *
    (2 * p1[0] +
      (-p0[0] + p2[0]) * t +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3)
  const y =
    0.5 *
    (2 * p1[1] +
      (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
  return [x, y]
}

function polylineLength(points: readonly Pt[]): number {
  let length = 0
  for (let index = 1; index < points.length; index += 1) {
    length += Math.hypot(points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1])
  }
  return length
}
