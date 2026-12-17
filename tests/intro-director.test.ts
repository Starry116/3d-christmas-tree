import { describe, expect, it } from 'vitest'
import { IntroDirector } from '../src/app/IntroDirector'
import {
  buildSample,
  FIREWORK_CUES,
  GREETING_GLYPH_END_TIMING,
  GREETING_GLYPH_END_US,
  INTRO_DURATION_SECONDS,
  INTRO_DURATION_US,
  microsecondsToSeconds,
  RIBBON_DRAW_DIRECTION,
  SHOTS,
  SKIP_VISUAL_BLEND_US,
  toMicroseconds,
} from '../src/app/shots'
import { SHOT_IDS } from '../src/types/experience'

describe('IntroDirector shot list', () => {
  it('uses the measured container duration and estimate boundaries', () => {
    expect(INTRO_DURATION_US).toBe(20_016_667)
    expect(INTRO_DURATION_SECONDS).toBeCloseTo(20.016667, 6)
    expect(toMicroseconds(microsecondsToSeconds(INTRO_DURATION_US))).toBe(INTRO_DURATION_US)
    expect(SHOTS.map((shot) => shot.id)).toEqual([...SHOT_IDS])
    expect(RIBBON_DRAW_DIRECTION).toBe('top-to-bottom')
    expect(GREETING_GLYPH_END_US).toBe(10_000_000)
    expect(GREETING_GLYPH_END_TIMING).toBe('estimate')
    expect(SKIP_VISUAL_BLEND_US).toBeGreaterThanOrEqual(500_000)
    expect(SKIP_VISUAL_BLEND_US).toBeLessThanOrEqual(800_000)
  })

  it('keeps narrative shots contiguous from the file start to the measured end', () => {
    const narrative = SHOTS.filter((shot) => shot.narrative)
    expect(narrative[0]?.startUs).toBe(0)
    expect(narrative[0]?.startTiming).toBe('measured')
    for (let index = 1; index < narrative.length; index += 1) {
      expect(narrative[index]?.startUs).toBe(narrative[index - 1]?.endUs)
    }
    const last = narrative[narrative.length - 1]
    expect(last?.id).toBe('fireworks-showcase')
    expect(last?.endUs).toBe(INTRO_DURATION_US)
    expect(last?.endTiming).toBe('measured')
    expect(last?.startTiming).toBe('estimate')
    for (const shot of SHOTS) {
      if (shot.id === 'aurora-starfield') continue
      if (shot.startUs === 0) continue
      expect(shot.startTiming).toBe('estimate')
    }
  })

  it('samples the video-led beats without claiming frame locks', () => {
    const director = new IntroDirector()
    expect(director.sampleAt(0).narrativeState).toBe('intro-comets')
    expect(director.sampleAt(0).timeline.cometProgress).toBe(0)
    expect(director.sampleAt(0).timeline.greetingRevealProgress).toBe(0)
    expect(buildSample(1_500_000, { skipped: false }).timeline.cometProgress).toBe(0.5)

    const flash = buildSample(3_000_000, { skipped: false })
    expect(flash.narrativeState).toBe('intro-convergence')
    expect(flash.timeline.cometProgress).toBe(1)
    expect(flash.timeline.convergenceStrength).toBe(0)

    expect(buildSample(3_250_000, { skipped: false }).timeline.convergenceStrength).toBe(0.5)
    expect(buildSample(4_250_000, { skipped: false }).narrativeState).toBe('intro-starburst')
    expect(buildSample(4_250_000, { skipped: false }).timeline.starburstProgress).toBe(0.5)
    expect(buildSample(5_500_000, { skipped: false }).narrativeState).toBe('intro-tree-forming')
    expect(buildSample(5_500_000, { skipped: false }).timeline.treeFormationProgress).toBe(0.5)

    const forming = buildSample(7_000_000, { skipped: false })
    expect(forming.narrativeState).toBe('intro-tree-reveal')
    expect(forming.timeline.treeRevealProgress).toBeCloseTo(0.4, 6)
    expect(forming.timeline.starRevealProgress).toBe(1)
    expect(forming.timeline.ribbonDrawProgress).toBe(0.5)
    expect(forming.timeline.greetingRevealProgress).toBe(0)

    const greeting = buildSample(9_850_000, { skipped: false })
    expect(greeting.narrativeState).toBe('intro-greeting')
    expect(greeting.timeline.greetingRevealProgress).toBe(0.5)
    expect(greeting.timeline.ribbonDrawProgress).toBe(1)

    const fireworks = buildSample(11_200_000, { skipped: false })
    expect(fireworks.narrativeState).toBe('intro-fireworks')
    expect(fireworks.timeline.fireworkTrigger).toBe(0)
    expect(fireworks.timeline.greetingRevealProgress).toBe(1)
    expect(fireworks.completed).toBe(false)

    const done = director.sampleAt(INTRO_DURATION_SECONDS)
    expect(done.completed).toBe(true)
    expect(done.timeline.fireworkTrigger).toBe(1)
    expect(done.timeline.idleBlend).toBe(1)
    expect(done.introProgress).toBe(1)
  })

  it('keeps the star and ribbon overlapping the tree reveal', () => {
    const sample = buildSample(6_400_000, { skipped: false })
    expect(sample.narrativeState).toBe('intro-tree-reveal')
    expect(sample.timeline.starRevealProgress).toBeGreaterThan(0)
    expect(sample.timeline.starRevealProgress).toBeLessThan(1)
    expect(sample.timeline.ribbonDrawProgress).toBeGreaterThan(0)
    expect(sample.timeline.treeRevealProgress).toBeGreaterThan(0)
    const treeShots = sample.moduleProgress.filter((entry) => entry.moduleId === 'particle-tree')
    expect(treeShots.map((entry) => entry.shotId)).toEqual(['tree-forming', 'tree-reveal'])
  })

  it('places firework cues after the greeting and inside the showcase', () => {
    expect(FIREWORK_CUES.map((cue) => cue.side)).toEqual(['left', 'right'])
    for (const cue of FIREWORK_CUES) {
      expect(cue.timing).toBe('estimate')
      expect(cue.timeUs).toBeGreaterThan(11_200_000)
      expect(cue.timeUs).toBeLessThan(INTRO_DURATION_US)
    }
    expect(FIREWORK_CUES[0]?.timeUs).toBeLessThan(FIREWORK_CUES[1]?.timeUs ?? 0)
  })

  it('skip is synchronous and latches the end state', () => {
    const director = new IntroDirector()
    director.play()
    director.update(1)
    const sample = director.skip()
    expect(sample.skipped).toBe(true)
    expect(sample.completed).toBe(true)
    expect(sample.elapsedUs).toBe(INTRO_DURATION_US)
    expect(sample.timeline.cometProgress).toBe(1)
    const after = director.update(5)
    expect(after.elapsedUs).toBe(INTRO_DURATION_US)
  })

  it('does not move backward through narrative states', () => {
    const order = [
      'intro-comets',
      'intro-convergence',
      'intro-starburst',
      'intro-tree-forming',
      'intro-tree-reveal',
      'intro-greeting',
      'intro-fireworks',
    ]
    let cursor = 0
    for (let elapsedUs = 0; elapsedUs < INTRO_DURATION_US; elapsedUs += 100_000) {
      const sample = buildSample(elapsedUs, { skipped: false })
      const index = order.indexOf(sample.narrativeState)
      expect(index).toBeGreaterThanOrEqual(cursor)
      cursor = index
    }
  })
})
