/** Wiring only. PerspectiveCamera math, no WebGL renderer. */
import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { ExperienceController } from '../src/app/ExperienceController'
import { EventBus } from '../src/app/EventBus'
import { CameraRig } from '../src/core/CameraRig'
import { bindSceneActions } from '../src/core/SceneManager'
import type { ViewportLayout } from '../src/core/composition'
import { BlessingCard } from '../src/ui/BlessingCard'
import {
  GIFT_CARD_REVEAL_SECONDS,
  GiftBox,
  publishGiftOpen,
  resetGiftSession,
} from '../src/objects/GiftBox'

function portraitLayout(): ViewportLayout {
  return {
    width: 390,
    height: 844,
    aspect: 390 / 844,
    orientation: 'portrait',
    safeArea: { top: 0, right: 0, bottom: 0, left: 0 },
  }
}

describe('interaction wiring', () => {
  beforeEach(() => {
    resetGiftSession()
  })

  it('applies rotate and zoom events on the portrait camera without a second clamp', () => {
    const bus = new EventBus()
    const controller = new ExperienceController({ bus, modules: [] })
    const rig = new CameraRig()
    const camera = new THREE.PerspectiveCamera()
    const frame = portraitLayout()
    controller.attachCameraRig(rig)
    rig.setIntroProgress(1)
    rig.apply(camera, frame)
    const base = rig.getFraming()
    expect(base.orientation).toBe('portrait')
    expect(base.fov).toBe(32)

    bus.emit('interaction:rotate', { yawDeg: 0, pitchDeg: 0 })
    bus.emit('interaction:zoom', { scale: 1 })
    rig.apply(camera, frame)
    expect(camera.position.x).toBeCloseTo(0, 6)
    expect(camera.position.y).toBeCloseTo(base.lookY, 5)
    expect(camera.position.z).toBeCloseTo(base.distance, 5)
    expect(camera.fov).toBe(32)

    bus.emit('interaction:rotate', { yawDeg: 25, pitchDeg: -10 })
    bus.emit('interaction:zoom', { scale: 1.2 })
    rig.apply(camera, frame)
    const yaw = THREE.MathUtils.degToRad(25)
    const pitch = THREE.MathUtils.degToRad(-10)
    const radius = base.distance / 1.2
    const cosPitch = Math.cos(pitch)
    expect(camera.position.x).toBeCloseTo(radius * Math.sin(yaw) * cosPitch, 5)
    expect(camera.position.y).toBeCloseTo(base.lookY + radius * Math.sin(pitch), 5)
    expect(camera.position.z).toBeCloseTo(radius * Math.cos(yaw) * cosPitch, 5)
    expect(rig.getFraming().distance).toBe(base.distance)
    expect(rig.getFraming().fov).toBe(32)
    expect(rig.getFraming().orientation).toBe('portrait')

    bus.emit('interaction:zoom', { scale: 0.5 })
    rig.apply(camera, frame)
    const passed = camera.position.distanceTo(new THREE.Vector3(0, base.lookY, 0))
    expect(passed).toBeCloseTo(base.distance / 0.5, 4)

    const held = camera.position.clone()
    bus.emit('interaction:rotate', { yawDeg: Number.NaN, pitchDeg: 0 })
    bus.emit('interaction:zoom', { scale: 0 })
    rig.apply(camera, frame)
    expect(camera.position.distanceTo(held)).toBeLessThan(1e-6)

    const source = readFileSync('src/core/CameraRig.ts', 'utf8')
    expect(source).not.toContain('ROTATION_LIMIT_DEG')
    expect(source).not.toContain('ZOOM_SCALE')
    controller.dispose()
  })

  it('skips the intro through scene actions and IntroDirector', () => {
    const bus = new EventBus()
    const completed: Array<'playback' | 'skip'> = []
    bus.on('intro:completed', (payload) => {
      completed.push(payload.via)
    })
    const controller = new ExperienceController({ bus, modules: [] })
    controller.start()
    expect(controller.getState()).toBe('intro-comets')
    const actions = bindSceneActions(controller)
    expect(actions.skip()).toBe(true)
    expect(controller.getState()).toBe('idle-interactive')
    expect(controller.getIntroProgress()).toBe(1)
    expect(controller.getTimeline().idleBlend).toBe(1)
    expect(controller.getGiftAnchorPhase()).toBe('ready')
    expect(completed).toEqual(['skip'])
    expect(actions.skip()).toBe(false)
    const provider = readFileSync('src/core/SceneManager.ts', 'utf8')
    expect(provider).toContain('...bindSceneActions(controller)')
    expect(provider).toContain('controller.skip()')
    controller.dispose()
  })

  it('opens the gift before showBlessing and closeBlessing shuts the card', () => {
    const bus = new EventBus()
    const giftEvents: string[] = []
    bus.on('gift:opened', () => {
      giftEvents.push('gift:opened')
    })
    const card = new BlessingCard()
    const gift = new GiftBox()
    const controller = new ExperienceController({ bus, modules: [gift, card] })
    const actions = bindSceneActions(controller)
    const calls: string[] = []
    const context = {
      bus,
      getExperienceState: () => controller.getState(),
      skip: () => {
        calls.push('skip')
        return actions.skip()
      },
      openGift: (source: 'raycast' | 'html') => {
        calls.push(`openGift:${controller.getState()}`)
        return actions.openGift(source)
      },
      showBlessing: () => {
        calls.push(`showBlessing:${controller.getState()}`)
        return actions.showBlessing()
      },
      closeBlessing: () => actions.closeBlessing(),
    }
    controller.start(context as never)
    expect(actions.skip()).toBe(true)
    expect(actions.showBlessing()).toBe(false)
    expect(controller.getState()).toBe('idle-interactive')

    expect(publishGiftOpen('html', controller.getState(), context)).toBe(true)
    expect(controller.getState()).toBe('gift-opening')
    expect(giftEvents).toEqual(['gift:opened'])
    expect(publishGiftOpen('raycast', 'idle-interactive', context)).toBe(false)
    expect(giftEvents).toEqual(['gift:opened'])

    gift.update(0, 0)
    expect(controller.getState()).toBe('gift-opening')
    expect(calls.filter((call) => call.startsWith('showBlessing'))).toEqual([])

    gift.update(GIFT_CARD_REVEAL_SECONDS + 0.02, GIFT_CARD_REVEAL_SECONDS + 0.02)
    expect(calls).toContain('openGift:idle-interactive')
    expect(calls).toContain('showBlessing:gift-opening')
    expect(calls.indexOf('openGift:idle-interactive')).toBeLessThan(calls.indexOf('showBlessing:gift-opening'))
    expect(controller.getState()).toBe('blessing-visible')
    expect(card.isOpen()).toBe(true)

    card.update(1, 0.05)
    expect(card.isOpen()).toBe(true)
    card.close()
    expect(card.isOpen()).toBe(false)
    expect(controller.getState()).toBe('idle-interactive')
    expect(actions.showBlessing()).toBe(false)

    gift.dispose()
    card.dispose()
    controller.dispose()
  })
})
