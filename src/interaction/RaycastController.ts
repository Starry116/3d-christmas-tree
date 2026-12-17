/**
 * OWNER: agent-c.
 * Gift hits are accepted only while idle, and only when the gesture is a tap.
 * Do not add setTimeout or setInterval.
 */

import * as THREE from 'three'
import { StubVisualModule } from '../core/stubModule'
import { getActiveGiftBox, publishGiftOpen, type GiftHitSource } from '../objects/GiftBox'
import type { ExperienceState } from '../types/experience'
import type { SceneContext } from '../types/modules'
import { gestureFromDistance } from './TouchController'

interface LooseContext extends Partial<SceneContext> {
  openGift?: (source: GiftHitSource) => boolean
}

export class RaycastController extends StubVisualModule {
  private context: LooseContext | null = null
  private readonly raycaster = new THREE.Raycaster()
  private readonly pointer = new THREE.Vector2()
  private canvas: HTMLCanvasElement | null = null
  private abort: AbortController | null = null
  private down: { id: number; x: number; y: number } | null = null

  constructor() {
    super('raycast-controller')
  }

  override mount(context: SceneContext): void {
    super.mount(context)
    this.context = context
    const canvas = context.renderer?.domElement
    if (!canvas) return
    this.canvas = canvas
    this.abort = new AbortController()
    const signal = this.abort.signal
    canvas.addEventListener('pointerdown', this.onPointerDown, { signal })
    canvas.addEventListener('pointerup', this.onPointerUp, { signal })
    canvas.addEventListener('pointercancel', this.onPointerCancel, { signal })
  }

  override dispose(): void {
    this.abort?.abort()
    this.abort = null
    this.canvas = null
    this.down = null
    this.context = null
    super.dispose()
  }

  /**
   * Returns true when a stationary pointer release hits the gift and the idle state allows it.
   * Drag distance above the shared threshold never opens the gift.
   */
  attempt(distancePx: number, ndcX: number, ndcY: number): boolean {
    if (gestureFromDistance(distancePx) !== 'click') return false
    const state = this.readState()
    if (state !== null && state !== 'idle-interactive') return false
    if (!this.hitAtNdc(ndcX, ndcY)) return false
    return publishGiftOpen('raycast', state, this.context)
  }

  private hitAtNdc(ndcX: number, ndcY: number): boolean {
    const camera = this.context?.camera
    const gift = getActiveGiftBox()
    if (!camera || !gift || !gift.isInScene()) return false
    if (!Number.isFinite(ndcX) || !Number.isFinite(ndcY)) return false
    this.pointer.set(ndcX, ndcY)
    camera.updateMatrixWorld()
    gift.object3d.updateMatrixWorld(true)
    this.raycaster.setFromCamera(this.pointer, camera)
    return this.raycaster.intersectObjects(gift.getHitObjects(), false).length > 0
  }

  private readState(): ExperienceState | null {
    if (typeof this.context?.getExperienceState !== 'function') return null
    return this.context.getExperienceState()
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (event.isPrimary === false) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    this.down = { id: event.pointerId, x: event.clientX, y: event.clientY }
  }

  private readonly onPointerUp = (event: PointerEvent): void => {
    if (!this.down || this.down.id !== event.pointerId) return
    const distance = Math.hypot(event.clientX - this.down.x, event.clientY - this.down.y)
    this.down = null
    const ndc = this.toNdc(event.clientX, event.clientY)
    if (!ndc) return
    this.attempt(distance, ndc.x, ndc.y)
  }

  private readonly onPointerCancel = (event: PointerEvent): void => {
    if (this.down?.id === event.pointerId) this.down = null
  }

  private toNdc(clientX: number, clientY: number): { x: number; y: number } | null {
    const canvas = this.canvas
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return null
    return {
      x: ((clientX - rect.left) / rect.width) * 2 - 1,
      y: -((clientY - rect.top) / rect.height) * 2 + 1,
    }
  }
}
