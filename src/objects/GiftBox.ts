/**
 * OWNER: agent-c.
 * Idle-only procedural gift. It stays out of the scene graph during the intro.
 * Lid motion uses update(dt). Do not add setTimeout or setInterval.
 */

import * as THREE from 'three'
import { isGiftAnchorAllowed, isIntroState, type ExperienceState } from '../app/ExperienceState'
import { GIFT_ANCHOR } from '../core/composition'
import { MIN_HIT_TARGET_PX } from '../core/interactionContract'
import { PALETTE } from '../core/palette'
import { StubVisualModule } from '../core/stubModule'
import { gestureFromDistance } from '../interaction/TouchController'
import type { GiftAnchorPhase } from '../types/experience'
import type { GiftAnchorControls, SceneContext } from '../types/modules'

export const GIFT_EXPLOSION_SECONDS = 0.65
export const GIFT_CARD_REVEAL_SECONDS = 0.42
export const GIFT_LID_SECONDS = 0.48

const LID_OPEN_ANGLE = -2.35

export type GiftHitSource = 'raycast' | 'html'

interface GiftSession {
  generation: number
  opened: boolean
  elapsed: number
  blessingRequested: boolean
  source: GiftHitSource | null
}

const session: GiftSession = {
  generation: 0,
  opened: false,
  elapsed: 0,
  blessingRequested: false,
  source: null,
}

let activeGift: GiftBox | null = null

interface LooseContext extends Partial<SceneContext> {
  openGift?: (source: GiftHitSource) => boolean
  showBlessing?: () => boolean
}

export function getActiveGiftBox(): GiftBox | null {
  return activeGift
}

export function giftSessionOpened(): boolean {
  return session.opened
}

export function giftSessionElapsed(): number {
  return session.elapsed
}

export function giftSessionGeneration(): number {
  return session.generation
}

export function resetGiftSession(): void {
  session.opened = false
  session.elapsed = 0
  session.blessingRequested = false
  session.source = null
}

export function advanceGiftSession(deltaSeconds: number): void {
  if (!session.opened) return
  if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return
  session.elapsed += deltaSeconds
}

export function publishGiftOpen(
  source: GiftHitSource,
  state: ExperienceState | null,
  context: LooseContext | null,
): boolean {
  if (session.opened) return false
  if (state !== null && !isGiftAnchorAllowed(state)) return false
  if (state !== null && !canOpen(state)) return false
  const openGift = context?.openGift
  if (typeof openGift === 'function') {
    if (!openGift(source)) return false
  } else {
    context?.bus?.emit('gift:opened', { source })
  }
  session.opened = true
  session.elapsed = 0
  session.blessingRequested = false
  session.source = source
  session.generation += 1
  return true
}

function canOpen(state: ExperienceState): boolean {
  return state === 'idle-interactive'
}

function ensureStyles(): void {
  if (typeof document === 'undefined') return
  if (document.getElementById('sl-gift-style')) return
  const style = document.createElement('style')
  style.id = 'sl-gift-style'
  style.textContent = [
    '.sl-gift-hit{position:absolute;z-index:6;padding:0;border:0;background:transparent;',
    'transform:translate(-50%,-50%);touch-action:none;}',
    '.sl-gift-hit[hidden]{display:none !important;}',
  ].join('')
  document.head.append(style)
}

export class GiftBox extends StubVisualModule implements GiftAnchorControls {
  readonly object3d = new THREE.Group()
  private context: LooseContext | null = null
  private phase: GiftAnchorPhase = 'hidden'
  private built = false
  private hinge: THREE.Group | null = null
  private readonly hitMeshes: THREE.Mesh[] = []
  private readonly geometries: THREE.BufferGeometry[] = []
  private readonly materials: THREE.Material[] = []
  private readonly projected = new THREE.Vector3()
  private button: HTMLButtonElement | null = null
  private press: { x: number; y: number } | null = null
  private readonly onPressDown = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    this.press = { x: event.clientX, y: event.clientY }
  }
  private readonly onPressUp = (event: PointerEvent): void => {
    if (!this.press) return
    const distance = Math.hypot(event.clientX - this.press.x, event.clientY - this.press.y)
    this.press = null
    if (gestureFromDistance(distance) !== 'click') return
    publishGiftOpen('html', this.readState(), this.context)
  }
  private readonly onPressCancel = (): void => {
    this.press = null
  }

  constructor() {
    super('gift-box')
    this.object3d.name = 'gift-box'
    this.object3d.position.set(GIFT_ANCHOR.position.x, GIFT_ANCHOR.position.y, GIFT_ANCHOR.position.z)
    this.object3d.rotation.y = 0.45
  }

  override mount(context: SceneContext): void {
    super.mount(context)
    this.context = context
    activeGift = this
    if (this.context.scene) this.build()
    this.attachButton()
    this.syncPresence()
  }

  override update(timeSeconds: number, deltaSeconds: number): void {
    super.update(timeSeconds, deltaSeconds)
    this.noteControllerState()
    advanceGiftSession(deltaSeconds)
    this.syncPresence()
    this.poseLid()
    this.placeButton()
    this.maybeRequestBlessing()
  }

  override dispose(): void {
    if (activeGift === this) activeGift = null
    this.button?.remove()
    this.button = null
    this.press = null
    if (this.object3d.parent) this.object3d.parent.remove(this.object3d)
    for (const geometry of this.geometries) geometry.dispose()
    for (const material of this.materials) material.dispose()
    this.geometries.length = 0
    this.materials.length = 0
    this.hitMeshes.length = 0
    this.hinge = null
    this.built = false
    this.context = null
    super.dispose()
  }

  setAnchorPhase(phase: GiftAnchorPhase): void {
    const previous = this.phase
    this.phase = phase
    if (phase === 'hidden' && previous !== 'hidden') resetGiftSession()
    this.syncPresence()
  }

  getAnchorPhase(): GiftAnchorPhase {
    return this.phase
  }

  isInScene(): boolean {
    return this.object3d.parent !== null
  }

  getHitObjects(): THREE.Object3D[] {
    return this.hitMeshes
  }

  private noteControllerState(): void {
    const state = this.readState()
    if (state !== 'gift-opening' && state !== 'blessing-visible') return
    if (session.opened) return
    session.opened = true
    session.elapsed = 0
    session.blessingRequested = state === 'blessing-visible'
    session.source = 'raycast'
    session.generation += 1
  }

  private maybeRequestBlessing(): void {
    if (!session.opened || session.blessingRequested) return
    if (session.elapsed < GIFT_CARD_REVEAL_SECONDS) return
    session.blessingRequested = true
    const showBlessing = this.context?.showBlessing
    if (typeof showBlessing === 'function') showBlessing()
  }

  private poseLid(): void {
    if (!this.hinge) return
    const elapsed = session.opened ? session.elapsed : 0
    const t = GIFT_LID_SECONDS <= 0 ? 1 : Math.min(1, Math.max(0, elapsed / GIFT_LID_SECONDS))
    const eased = t * t * (3 - 2 * t)
    this.hinge.rotation.x = eased * LID_OPEN_ANGLE
  }

  private shouldPresent(): boolean {
    const state = this.readState()
    if (state) return this.phase === 'ready' && isGiftAnchorAllowed(state) && !isIntroState(state)
    if (this.phase !== 'ready') return false
    return !this.timelineIsMidIntro()
  }

  private timelineIsMidIntro(): boolean {
    if (!this.lastTimeline) return false
    return this.lastTimeline.idleBlend < 1
  }

  private syncPresence(): void {
    const scene = this.context?.scene
    if (!scene) return
    if (!this.built) this.build()
    const show = this.shouldPresent()
    this.object3d.visible = show
    if (show) {
      if (this.object3d.parent !== scene) scene.add(this.object3d)
    } else if (this.object3d.parent) {
      this.object3d.parent.remove(this.object3d)
    }
    if (this.button) {
      this.button.hidden = !show
      if (show) this.placeButton()
    }
  }

  private build(): void {
    if (this.built) return
    this.built = true
    const bodyMaterial = this.material(PALETTE.ornament.gold)
    const ribbonMaterial = this.material(PALETTE.particle.gold)
    const bowMaterial = this.material(PALETTE.particle.champagne)
    const bodyW = 0.16
    const bodyH = 0.11
    const bodyD = 0.16
    const body = this.mesh(new THREE.BoxGeometry(bodyW, bodyH, bodyD), bodyMaterial, this.object3d)
    body.position.y = bodyH / 2
    const ribbonX = this.mesh(
      new THREE.BoxGeometry(0.028, bodyH + 0.012, bodyD + 0.012),
      ribbonMaterial,
      this.object3d,
    )
    ribbonX.position.y = bodyH / 2
    const ribbonZ = this.mesh(
      new THREE.BoxGeometry(bodyW + 0.012, bodyH + 0.012, 0.028),
      ribbonMaterial,
      this.object3d,
    )
    ribbonZ.position.y = bodyH / 2

    this.hinge = new THREE.Group()
    this.hinge.position.set(0, bodyH, -bodyD / 2)
    this.object3d.add(this.hinge)
    const lid = this.mesh(new THREE.BoxGeometry(bodyW + 0.012, 0.032, bodyD + 0.012), bodyMaterial, this.hinge)
    lid.position.set(0, 0.016, bodyD / 2)
    const lidRibbon = this.mesh(new THREE.BoxGeometry(0.028, 0.04, bodyD + 0.02), ribbonMaterial, this.hinge)
    lidRibbon.position.set(0, 0.02, bodyD / 2)

    const loopGeometry = new THREE.TorusGeometry(0.026, 0.007, 6, 14)
    this.geometries.push(loopGeometry)
    const leftLoop = this.mesh(loopGeometry, bowMaterial, this.hinge, false)
    leftLoop.position.set(-0.028, 0.05, bodyD / 2)
    leftLoop.rotation.y = Math.PI / 2
    leftLoop.scale.z = 0.7
    const rightLoop = this.mesh(loopGeometry, bowMaterial, this.hinge, false)
    rightLoop.position.set(0.028, 0.05, bodyD / 2)
    rightLoop.rotation.y = Math.PI / 2
    rightLoop.scale.z = 0.7
    const knot = this.mesh(new THREE.SphereGeometry(0.012, 8, 8), bowMaterial, this.hinge)
    knot.position.set(0, 0.045, bodyD / 2)
  }

  private material(color: string): THREE.MeshBasicMaterial {
    const material = new THREE.MeshBasicMaterial({ color })
    this.materials.push(material)
    this.context?.resources?.track(material)
    return material
  }

  private mesh(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    parent: THREE.Object3D,
    trackGeometry = true,
  ): THREE.Mesh {
    if (trackGeometry) {
      this.geometries.push(geometry)
      this.context?.resources?.track(geometry)
    }
    const mesh = new THREE.Mesh(geometry, material)
    parent.add(mesh)
    this.hitMeshes.push(mesh)
    return mesh
  }

  private attachButton(): void {
    if (typeof document === 'undefined') return
    const parent = this.context?.renderer?.domElement?.parentElement
    if (!parent || this.button) return
    ensureStyles()
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'sl-gift-hit'
    button.setAttribute('aria-label', '打开礼物')
    button.style.width = `${MIN_HIT_TARGET_PX}px`
    button.style.height = `${MIN_HIT_TARGET_PX}px`
    button.hidden = true
    button.addEventListener('pointerdown', this.onPressDown)
    button.addEventListener('pointerup', this.onPressUp)
    button.addEventListener('pointercancel', this.onPressCancel)
    parent.append(button)
    this.button = button
  }

  private placeButton(): void {
    const button = this.button
    if (!button) return
    const canvas = this.context?.renderer?.domElement
    const camera = this.context?.camera
    if (!canvas || !camera) {
      button.style.left = 'auto'
      button.style.right = '18px'
      button.style.top = 'auto'
      button.style.bottom = 'max(18px, env(safe-area-inset-bottom))'
      button.style.transform = 'none'
      return
    }
    button.style.right = 'auto'
    button.style.bottom = 'auto'
    button.style.transform = 'translate(-50%, -50%)'
    this.object3d.updateWorldMatrix(true, false)
    this.projected.set(0, 0.08, 0.02)
    this.object3d.localToWorld(this.projected)
    this.projected.project(camera)
    const width = canvas.clientWidth || canvas.width || 1
    const height = canvas.clientHeight || canvas.height || 1
    button.style.left = `${(this.projected.x * 0.5 + 0.5) * width}px`
    button.style.top = `${(-this.projected.y * 0.5 + 0.5) * height}px`
  }

  private readState(): ExperienceState | null {
    if (typeof this.context?.getExperienceState !== 'function') return null
    return this.context.getExperienceState()
  }
}
