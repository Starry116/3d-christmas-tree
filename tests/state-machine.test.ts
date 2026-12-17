import { describe, expect, it } from 'vitest'
import { EventBus } from '../src/app/EventBus'
import { ExperienceController } from '../src/app/ExperienceController'
import { registerModules } from '../src/app/registerModules'
import { INTRO_DURATION_SECONDS } from '../src/app/shots'
import { StubVisualModule } from '../src/core/stubModule'
import { GiftBox } from '../src/objects/GiftBox'
import { MODULE_IDS, type ExperienceState } from '../src/types/experience'
import { EVENT_NAMES, type AppEventMap } from '../src/types/events'
import type { SceneContext } from '../src/types/modules'
import { BlessingCard } from '../src/ui/BlessingCard'

const REQUIRED_EVENTS = {
  'intro:stage-changed': true,
  'intro:completed': true,
  'quality:changed': true,
  'gift:opened': true,
  'blessing:shown': true,
  'blessing:closed': true,
  'share:completed': true,
  'webgl:context-lost': true,
  'interaction:rotate': true,
  'interaction:zoom': true,
} satisfies Record<keyof AppEventMap, true>

const NARRATIVE: ExperienceState[] = [
  'intro-comets',
  'intro-convergence',
  'intro-starburst',
  'intro-tree-forming',
  'intro-tree-reveal',
  'intro-greeting',
  'intro-fireworks',
  'idle-interactive',
]

function setup() {
  const bus = new EventBus()
  const modules = registerModules()
  const controller = new ExperienceController({ bus, modules })
  const stages: ExperienceState[] = []
  const completed: Array<'playback' | 'skip'> = []
  let shares = 0
  bus.on('intro:stage-changed', (payload) => {
    stages.push(payload.state)
  })
  bus.on('intro:completed', (payload) => {
    completed.push(payload.via)
  })
  bus.on('share:completed', () => {
    shares += 1
  })
  return {
    bus,
    controller,
    modules,
    stages,
    completed,
    shares: () => shares,
  }
}

function advance(controller: ExperienceController, seconds: number): void {
  let left = seconds
  while (left > 1e-9) {
    const dt = Math.min(0.2, left)
    controller.update(dt)
    left -= dt
  }
}

describe('experience state machine', () => {
  it('registers every frozen module id once', () => {
    const ids = registerModules().map((module) => module.id)
    expect([...ids].sort()).toEqual([...MODULE_IDS].sort())
    expect(new Set(ids).size).toBe(ids.length)
    expect([...EVENT_NAMES].sort()).toEqual(Object.keys(REQUIRED_EVENTS).sort())
  })

  it('boots into the comet shot and hides the gift', () => {
    const { controller, stages, modules } = setup()
    expect(controller.getPhase()).toBe('boot')
    expect(controller.getState()).toBe('loading')
    controller.start({} as SceneContext)
    expect(controller.getState()).toBe('intro-comets')
    expect(controller.getPhase()).toBe('intro')
    expect(stages).toEqual(['intro-comets'])
    expect(controller.getGiftAnchorPhase()).toBe('hidden')
    expect(modules.every((module) => module instanceof StubVisualModule && module.mounted)).toBe(true)
    const gift = modules.find((module) => module.id === 'gift-box')
    expect(gift).toBeInstanceOf(GiftBox)
    expect((gift as GiftBox).getAnchorPhase()).toBe('hidden')
    controller.start({} as SceneContext)
    expect(stages).toEqual(['intro-comets'])
  })

  it('refuses gift, blessing, share, and replay during the intro', () => {
    const { controller, shares } = setup()
    controller.start()
    expect(controller.openGift()).toBe(false)
    expect(controller.showBlessing()).toBe(false)
    expect(controller.closeBlessing()).toBe(false)
    expect(controller.replay()).toBe(false)
    expect(controller.requestShare('system-share')).toEqual({
      ok: false,
      status: 'blessing-required',
      method: 'system-share',
    })
    expect(controller.getState()).toBe('intro-comets')
    expect(shares()).toBe(0)
  })

  it('drops a multi-second delta instead of skipping the intro', () => {
    const { controller } = setup()
    controller.start()
    controller.update(10)
    expect(controller.getState()).toBe('intro-comets')
    expect(controller.getTimeline().cometProgress).toBe(0)
  })

  it('advances comet progress from the supplied delta', () => {
    const { controller } = setup()
    controller.start()
    controller.update(0.5)
    controller.update(0.5)
    controller.update(0.5)
    expect(controller.getTimeline().cometProgress).toBe(0.5)
    expect(controller.getState()).toBe('intro-comets')
  })

  it('skip cuts to the finished intro and reveals the gift anchor', () => {
    const { controller, completed, modules } = setup()
    controller.start()
    controller.update(0.4)
    expect(controller.skip()).toBe(true)
    expect(controller.getState()).toBe('idle-interactive')
    expect(controller.getPhase()).toBe('idle')
    expect(controller.getIntroProgress()).toBe(1)
    const timeline = controller.getTimeline()
    expect(timeline.cometProgress).toBe(1)
    expect(timeline.convergenceStrength).toBe(1)
    expect(timeline.starburstProgress).toBe(1)
    expect(timeline.treeFormationProgress).toBe(1)
    expect(timeline.treeRevealProgress).toBe(1)
    expect(timeline.starRevealProgress).toBe(1)
    expect(timeline.ribbonDrawProgress).toBe(1)
    expect(timeline.greetingRevealProgress).toBe(1)
    expect(timeline.fireworkTrigger).toBe(1)
    expect(timeline.idleBlend).toBe(1)
    expect(controller.getGiftAnchorPhase()).toBe('ready')
    expect((modules.find((module) => module.id === 'gift-box') as GiftBox).getAnchorPhase()).toBe('ready')
    expect(completed).toEqual(['skip'])
    expect(controller.skip()).toBe(false)
    expect(completed).toEqual(['skip'])
  })

  it('plays to idle on the scene clock and keeps the stage order', () => {
    const { controller, stages, completed } = setup()
    controller.start()
    advance(controller, INTRO_DURATION_SECONDS + 0.5)
    expect(controller.getState()).toBe('idle-interactive')
    expect(controller.getPhase()).toBe('idle')
    expect(completed).toEqual(['playback'])
    expect(stages).toEqual(NARRATIVE)
    expect(controller.getGiftAnchorPhase()).toBe('ready')
  })

  it('opens a blessing only after idle and does not emit a completed share', () => {
    const { controller, modules, shares } = setup()
    controller.start()
    controller.skip()
    expect(controller.showBlessing()).toBe(false)
    expect(controller.openGift('html')).toBe(true)
    expect(controller.getState()).toBe('gift-opening')
    expect(controller.getPhase()).toBe('idle')
    expect(controller.requestShare('save-png').status).toBe('blessing-required')
    expect(controller.showBlessing()).toBe(true)
    expect(controller.getState()).toBe('blessing-visible')
    expect(controller.getPhase()).toBe('blessing')
    const card = modules.find((module) => module.id === 'blessing-card') as BlessingCard
    expect(card.isOpen()).toBe(true)
    expect(card.getPresetId()).toBe('winter-starlight')
    expect(controller.requestShare('save-png')).toEqual({
      ok: false,
      status: 'not-implemented',
      method: 'save-png',
      width: 1080,
      height: 1350,
    })
    expect(controller.getState()).toBe('blessing-visible')
    expect(shares()).toBe(0)
    expect(controller.replay()).toBe(false)
    expect(controller.closeBlessing()).toBe(true)
    expect(card.isOpen()).toBe(false)
    expect(controller.getState()).toBe('idle-interactive')
    expect(controller.getPhase()).toBe('idle')
  })

  it('replay restarts the intro from idle only', () => {
    const { controller, completed } = setup()
    controller.start()
    controller.skip()
    expect(completed).toEqual(['skip'])
    expect(controller.replay()).toBe(true)
    expect(controller.getState()).toBe('intro-comets')
    expect(controller.getTimeline().cometProgress).toBe(0)
    expect(controller.getGiftAnchorPhase()).toBe('hidden')
    expect(controller.getIntroProgress()).toBe(0)
    controller.skip()
    expect(completed).toEqual(['skip', 'skip'])
  })

  it('publishes a quality change once and keeps the same profile silent', () => {
    const { controller, bus, modules } = setup()
    controller.start()
    const seen: string[] = []
    bus.on('quality:changed', (payload) => {
      seen.push(`${payload.previous}->${payload.profile.name}`)
    })
    controller.setQuality('low')
    controller.setQuality('high')
    controller.setQuality('high')
    expect(seen).toEqual(['low->high'])
    expect(controller.getQuality().targetFps).toBe(60)
    const tree = modules.find((module) => module.id === 'particle-tree')
    expect(tree).toBeInstanceOf(StubVisualModule)
    expect((tree as StubVisualModule).lastQuality?.name).toBe('high')
  })
})
