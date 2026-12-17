/** OWNER: agent-c. Gesture, gift, greeting, and blessing tests. No WebGL renderer. */
import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { ExperienceController } from '../src/app/ExperienceController'
import { EventBus } from '../src/app/EventBus'
import { registerModules } from '../src/app/registerModules'
import { buildSample } from '../src/app/shots'
import { MIN_HIT_TARGET_PX, ROTATION_LIMIT_DEG, ZOOM_SCALE } from '../src/core/interactionContract'
import { GiftExplosion } from '../src/effects/GiftExplosion'
import {
  DRAG_THRESHOLD_PX,
  TouchController,
  gestureFromDistance,
} from '../src/interaction/TouchController'
import { RaycastController } from '../src/interaction/RaycastController'
import {
  GiftBox,
  advanceGiftSession,
  giftSessionOpened,
  publishGiftOpen,
  resetGiftSession,
} from '../src/objects/GiftBox'
import type { ExperienceState } from '../src/types/experience'
import type { SceneContext } from '../src/types/modules'
import { BlessingCard } from '../src/ui/BlessingCard'
import { GreetingTypography, greetingStrokeModel, wireSkipActivation } from '../src/ui/GreetingTypography'

describe('interaction contract', () => {
  it('freezes the spec gesture limits', () => {
    expect(ROTATION_LIMIT_DEG).toEqual({ yaw: 25, pitch: 10 })
    expect(ZOOM_SCALE).toEqual({ min: 0.8, max: 1.2 })
    expect(MIN_HIT_TARGET_PX).toBe(44)
  })

  it('mounts the empty controllers without drawing', () => {
    const touch = new TouchController()
    const raycast = new RaycastController()
    touch.mount({} as never)
    raycast.mount({} as never)
    touch.update(0, 0.016)
    raycast.setProgress(1, 'comet-converge')
    touch.dispose()
    raycast.dispose()
    expect(touch.mounted).toBe(false)
    expect(raycast.disposed).toBe(true)
  })

  it('keeps the gift hidden until idle', () => {
    const controller = new ExperienceController({
      bus: new EventBus(),
      modules: registerModules(),
    })
    controller.start()
    expect(controller.getGiftAnchorPhase()).toBe('hidden')
    controller.skip()
    expect(controller.getGiftAnchorPhase()).toBe('ready')
    expect(controller.openGift('raycast')).toBe(true)
    expect(controller.getState()).toBe('gift-opening')
  })

  it('calls skip from the skip control and lands in idle', () => {
    const controller = new ExperienceController({
      bus: new EventBus(),
      modules: registerModules(),
    })
    controller.start()
    expect(controller.getState()).toBe('intro-comets')
    let handler: EventListener | null = null
    const button = {
      addEventListener(_type: string, listener: EventListener) {
        handler = listener
      },
      click() {
        handler?.(new Event('click'))
      },
    }
    wireSkipActivation(button, () => controller.skip())
    button.click()
    expect(controller.getState()).toBe('idle-interactive')
    expect(controller.getGiftAnchorPhase()).toBe('ready')
  })

  it('treats movement past the threshold as a drag', () => {
    expect(gestureFromDistance(0)).toBe('click')
    expect(gestureFromDistance(DRAG_THRESHOLD_PX)).toBe('click')
    expect(gestureFromDistance(DRAG_THRESHOLD_PX + 0.01)).toBe('drag')
    expect(gestureFromDistance(Number.NaN)).toBe('drag')
  })

  it('clamps idle rotation and zoom, and ignores intro drags', () => {
    const events: string[] = []
    const idle = new TouchController()
    idle.mount({
      bus: {
        emit(type: string) {
          events.push(type)
        },
      },
      getExperienceState: () => 'idle-interactive',
    } as never)
    expect(idle.applyDrag(1000, 0)?.yawDeg).toBe(ROTATION_LIMIT_DEG.yaw)
    expect(idle.applyDrag(0, 1000)?.pitchDeg).toBe(-ROTATION_LIMIT_DEG.pitch)
    expect(events).toContain('interaction:rotate')
    expect(idle.applyPinch(5)?.scale).toBe(ZOOM_SCALE.max)
    expect(idle.applyPinch(0.01)?.scale).toBe(ZOOM_SCALE.min)
    expect(events).toContain('interaction:zoom')
    idle.dispose()

    const intro = new TouchController()
    const introEvents: string[] = []
    intro.mount({
      bus: {
        emit(type: string) {
          introEvents.push(type)
        },
      },
      getExperienceState: () => 'intro-greeting',
    } as never)
    expect(intro.applyDrag(30, 4)).toBeNull()
    expect(intro.applyPinch(1.1)).toBeNull()
    expect(introEvents).toEqual([])
    intro.dispose()
  })

  it('keeps the gift out of the scene during intro progress and shows it when idle', () => {
    const introScene = new THREE.Scene()
    const hidden = new GiftBox()
    hidden.mount(sceneContext(introScene, 'intro-greeting'))
    const sample = buildSample(9_000_000, { skipped: false })
    hidden.applyTimeline(sample.timeline)
    hidden.setProgress(sample.timeline.greetingRevealProgress, 'greeting-reveal')
    hidden.setAnchorPhase('ready')
    expect(hidden.isInScene()).toBe(false)
    expect(introScene.children.includes(hidden.object3d)).toBe(false)
    hidden.dispose()

    const idleScene = new THREE.Scene()
    const shown = new GiftBox()
    shown.mount(sceneContext(idleScene, 'idle-interactive'))
    shown.setAnchorPhase('ready')
    expect(shown.isInScene()).toBe(true)
    expect(shown.object3d.visible).toBe(true)
    expect(idleScene.children.includes(shown.object3d)).toBe(true)
    shown.dispose()
  })

  it('opens the gift on a tap and ignores a drag that would still hit it', () => {
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 20)
    camera.position.set(0.55, 0.14, 1.7)
    camera.lookAt(0.55, 0.14, 0.28)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    const gift = new GiftBox()
    const context = sceneContext(scene, 'idle-interactive', camera)
    gift.mount(context)
    gift.setAnchorPhase('ready')
    const ray = new RaycastController()
    ray.mount(context)
    const ndc = gift.object3d.position.clone()
    ndc.y += 0.05
    ndc.project(camera)
    expect(ray.attempt(DRAG_THRESHOLD_PX + 8, ndc.x, ndc.y)).toBe(false)
    expect(giftSessionOpened()).toBe(false)
    expect(ray.attempt(DRAG_THRESHOLD_PX, ndc.x, ndc.y)).toBe(true)
    expect(giftSessionOpened()).toBe(true)
    ray.dispose()
    gift.dispose()
  })

  it('plays the burst from elapsed time and then removes it', () => {
    const scene = new THREE.Scene()
    const burst = new GiftExplosion()
    burst.mount(sceneContext(scene, 'idle-interactive'))
    expect(burst.isInScene()).toBe(false)
    publishGiftOpen('raycast', 'idle-interactive', { bus: { emit() {} } })
    advanceGiftSession(0.2)
    burst.update(0.2, 0.2)
    expect(burst.isInScene()).toBe(true)
    advanceGiftSession(1)
    burst.update(1.2, 1)
    expect(burst.isInScene()).toBe(false)
    burst.dispose()
  })

  it('reveals the greeting from shot progress and not from update', () => {
    expect(greetingStrokeModel(0)).toEqual({ letters: 0, flourish: 0 })
    expect(greetingStrokeModel(0.05).flourish).toBe(0)
    expect(greetingStrokeModel(0.05).letters).toBeGreaterThan(0)
    expect(greetingStrokeModel(1)).toEqual({ letters: 1, flourish: 1 })
    const greeting = new GreetingTypography()
    greeting.mount({} as never)
    greeting.setProgress(0.25, 'greeting-reveal')
    expect(greeting.getReveal()).toBeCloseTo(0.25)
    greeting.update(30, 0.5)
    expect(greeting.getReveal()).toBeCloseTo(0.25)
    greeting.setProgress(0, 'fireworks-showcase')
    expect(greeting.getReveal()).toBeCloseTo(0.25)
    greeting.applyTimeline(buildSample(0, { skipped: false }).timeline)
    expect(greeting.getReveal()).toBe(0)
    greeting.dispose()
  })

  it('opens the preset card after the burst and closes it without an input', () => {
    const source = readFileSync('src/ui/BlessingCard.ts', 'utf8')
    expect(source).toContain('DEFAULT_BLESSING.lines')
    expect(source).toContain('DEFAULT_BLESSING.mark')
    expect(source).not.toMatch(/createElement\(\s*['"]input['"]\s*\)/)
    expect(source).not.toMatch(/createElement\(\s*['"]textarea['"]\s*\)/)
    const card = new BlessingCard()
    const events: string[] = []
    card.mount({
      bus: {
        emit(type: string) {
          events.push(type)
        },
      },
    } as never)
    expect(card.getPresetId()).toBe('winter-starlight')
    expect(card.isOpen()).toBe(false)
    publishGiftOpen('html', 'idle-interactive', { bus: { emit() {} } })
    advanceGiftSession(0.2)
    card.update(0.2, 0.2)
    expect(card.isOpen()).toBe(false)
    advanceGiftSession(0.3)
    card.update(0.5, 0.3)
    expect(card.isOpen()).toBe(true)
    card.setOpen(false)
    expect(card.isOpen()).toBe(true)
    card.close()
    expect(card.isOpen()).toBe(false)
    expect(events).toContain('blessing:closed')
    card.dispose()
  })
})

beforeEach(() => {
  resetGiftSession()
})

function sceneContext(
  scene: THREE.Scene,
  state: ExperienceState,
  camera: THREE.PerspectiveCamera = new THREE.PerspectiveCamera(),
): SceneContext {
  return {
    scene,
    camera,
    resources: {
      track<T extends { dispose: () => void }>(resource: T) {
        return resource
      },
      disposeAll() {},
    },
    bus: { emit() {} },
    getQuality: () => ({
      name: 'low',
      targetFps: 30,
      pixelRatioCap: 1,
      treeParticleCount: 1,
      ambientParticleCount: 1,
      snowParticleCount: 1,
      fireworkParticleCount: 1,
      enableBloom: false,
      enableExtraGlow: false,
    }),
    getExperienceState: () => state,
    getGiftAnchorPhase: () => (state === 'idle-interactive' ? 'ready' : 'hidden'),
    getElapsed: () => 0,
  } as unknown as SceneContext
}
