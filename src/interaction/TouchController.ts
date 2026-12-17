/**
 * OWNER: agent-c.
 * Single-pointer orbit and two-pointer zoom. Limits live in the controller contract.
 * CameraRig has no orbit or zoom method, so this module only emits the existing events.
 * Do not add setTimeout or setInterval.
 */

import { isIntroState, type ExperienceState } from '../app/ExperienceState'
import { StubVisualModule } from '../core/stubModule'
import { ROTATION_LIMIT_DEG, ZOOM_SCALE } from '../core/interactionContract'
import type { SceneContext } from '../types/modules'

export { MIN_HIT_TARGET_PX, ROTATION_LIMIT_DEG, ZOOM_SCALE } from '../core/interactionContract'

/** Movement at or under this distance is a tap. Past it, the gesture is a drag. */
export const DRAG_THRESHOLD_PX = 12

const YAW_DEG_PER_PX = 0.12
const PITCH_DEG_PER_PX = 0.08

export function gestureFromDistance(distancePx: number): 'click' | 'drag' {
  if (!Number.isFinite(distancePx) || distancePx < 0) return 'drag'
  return distancePx <= DRAG_THRESHOLD_PX ? 'click' : 'drag'
}

interface PointerPoint {
  x: number
  y: number
}

interface PinchStart {
  distance: number
  scale: number
}

interface LooseContext extends Partial<SceneContext> {
  skip?: () => boolean
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export class TouchController extends StubVisualModule {
  private context: LooseContext | null = null
  private readonly pointers = new Map<number, PointerPoint>()
  private pinch: PinchStart | null = null
  private abort: AbortController | null = null
  private canvas: HTMLCanvasElement | null = null
  private previousTouchAction = ''
  private yaw = 0
  private pitch = 0
  private scale = 1

  constructor() {
    super('touch-controller')
  }

  override mount(context: SceneContext): void {
    super.mount(context)
    this.context = context
    const canvas = this.context.renderer?.domElement
    if (!canvas) return
    this.canvas = canvas
    this.previousTouchAction = canvas.style.touchAction
    canvas.style.touchAction = 'none'
    this.abort = new AbortController()
    const signal = this.abort.signal
    canvas.addEventListener('pointerdown', this.onPointerDown, { passive: false, signal })
    canvas.addEventListener('pointermove', this.onPointerMove, { passive: false, signal })
    canvas.addEventListener('pointerup', this.onPointerUp, { signal })
    canvas.addEventListener('pointercancel', this.onPointerUp, { signal })
  }

  override dispose(): void {
    this.abort?.abort()
    this.abort = null
    this.pointers.clear()
    this.pinch = null
    if (this.canvas) this.canvas.style.touchAction = this.previousTouchAction
    this.canvas = null
    this.context = null
    super.dispose()
  }

  getYaw(): number {
    return this.yaw
  }

  getPitch(): number {
    return this.pitch
  }

  getScale(): number {
    return this.scale
  }

  /** Drag step in pixels. Disabled during loading and the intro. */
  applyDrag(deltaX: number, deltaY: number): { yawDeg: number; pitchDeg: number } | null {
    if (!this.gesturesEnabled()) return null
    if (!Number.isFinite(deltaX) || !Number.isFinite(deltaY)) return null
    this.yaw = clamp(this.yaw + deltaX * YAW_DEG_PER_PX, -ROTATION_LIMIT_DEG.yaw, ROTATION_LIMIT_DEG.yaw)
    this.pitch = clamp(this.pitch - deltaY * PITCH_DEG_PER_PX, -ROTATION_LIMIT_DEG.pitch, ROTATION_LIMIT_DEG.pitch)
    const payload = { yawDeg: this.yaw, pitchDeg: this.pitch }
    this.context?.bus?.emit('interaction:rotate', payload)
    return payload
  }

  /** Multiplier against the current scale, then clamped to ZOOM_SCALE. */
  applyPinch(multiplier: number): { scale: number } | null {
    if (!Number.isFinite(multiplier) || multiplier <= 0) return null
    return this.setScale(this.scale * multiplier)
  }

  private setScale(next: number): { scale: number } | null {
    if (!this.gesturesEnabled()) return null
    this.scale = clamp(next, ZOOM_SCALE.min, ZOOM_SCALE.max)
    const payload = { scale: this.scale }
    this.context?.bus?.emit('interaction:zoom', payload)
    return payload
  }

  private gesturesEnabled(): boolean {
    const state = this.readState()
    if (!state) return true
    return state !== 'loading' && !isIntroState(state)
  }

  private readState(): ExperienceState | null {
    if (typeof this.context?.getExperienceState !== 'function') return null
    return this.context.getExperienceState()
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    if (event.cancelable) event.preventDefault()
    this.canvas?.setPointerCapture?.(event.pointerId)
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (this.pointers.size === 2) {
      this.pinch = { distance: Math.max(this.pointerDistance(), 1), scale: this.scale }
    }
  }

  private readonly onPointerMove = (event: PointerEvent): void => {
    const point = this.pointers.get(event.pointerId)
    if (!point) return
    if (event.cancelable) event.preventDefault()
    const dx = event.clientX - point.x
    const dy = event.clientY - point.y
    point.x = event.clientX
    point.y = event.clientY
    if (this.pointers.size >= 2) {
      this.updatePinch()
      return
    }
    this.applyDrag(dx, dy)
  }

  private readonly onPointerUp = (event: PointerEvent): void => {
    this.pointers.delete(event.pointerId)
    if (this.pointers.size < 2) this.pinch = null
  }

  private updatePinch(): void {
    if (!this.pinch || this.pinch.distance <= 0) return
    const distance = this.pointerDistance()
    if (distance <= 0) return
    this.setScale(this.pinch.scale * (distance / this.pinch.distance))
  }

  private pointerDistance(): number {
    let first: PointerPoint | null = null
    let second: PointerPoint | null = null
    for (const point of this.pointers.values()) {
      if (!first) first = point
      else {
        second = point
        break
      }
    }
    if (!first || !second) return 0
    return Math.hypot(first.x - second.x, first.y - second.y)
  }
}
