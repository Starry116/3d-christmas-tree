/**
 * OWNER: controller.
 * The only intro timeline. Feed it frame deltas from the scene clock.
 * Do not drive key shots with setTimeout or setInterval.
 */

import { buildSample, INTRO_DURATION_SECONDS, INTRO_DURATION_US, toMicroseconds, type IntroSample } from './shots'

export class IntroDirector {
  private elapsedUs = 0
  private playing = false
  skipped = false
  completed = false

  get elapsed(): number {
    return this.elapsedUs / 1_000_000
  }

  get duration(): number {
    return INTRO_DURATION_SECONDS
  }

  play(): void {
    this.playing = !this.completed
  }

  reset(): void {
    this.elapsedUs = 0
    this.playing = false
    this.skipped = false
    this.completed = false
  }

  sampleAt(elapsedSeconds: number): IntroSample {
    return buildSample(Math.min(toMicroseconds(elapsedSeconds), INTRO_DURATION_US), { skipped: false })
  }

  current(): IntroSample {
    return buildSample(this.elapsedUs, { skipped: this.skipped })
  }

  update(deltaSeconds: number): IntroSample {
    if (this.playing && !this.completed) {
      const deltaUs = Math.max(0, Math.round(deltaSeconds * 1_000_000))
      this.elapsedUs = Math.min(INTRO_DURATION_US, this.elapsedUs + deltaUs)
      if (this.elapsedUs >= INTRO_DURATION_US) {
        this.completed = true
        this.playing = false
      }
    }
    return this.current()
  }

  /** Logical cut to the finished intro. Visual blend is a later phase. */
  skip(): IntroSample {
    this.elapsedUs = INTRO_DURATION_US
    this.skipped = true
    this.completed = true
    this.playing = false
    return this.current()
  }
}
