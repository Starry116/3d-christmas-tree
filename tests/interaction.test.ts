/** OWNER: agent-c. Contract tests for the empty interaction modules. */
import { describe, expect, it } from 'vitest'
import { ExperienceController } from '../src/app/ExperienceController'
import { EventBus } from '../src/app/EventBus'
import { registerModules } from '../src/app/registerModules'
import { MIN_HIT_TARGET_PX, ROTATION_LIMIT_DEG, ZOOM_SCALE } from '../src/core/interactionContract'
import { TouchController } from '../src/interaction/TouchController'
import { RaycastController } from '../src/interaction/RaycastController'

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
})
