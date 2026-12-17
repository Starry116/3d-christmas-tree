/** OWNER: controller. Shared empty lifecycle. Agent stubs extend this and still draw nothing. */

import type { ShotId, IntroTimeline, ModuleId } from '../types/experience'
import type { SceneContext, VisualModule } from '../types/modules'
import type { QualityProfile } from '../types/performance'

export class StubVisualModule implements VisualModule {
  readonly id: ModuleId
  mounted = false
  disposed = false
  lastElapsed = 0
  lastDelta = 0
  lastQuality: QualityProfile | null = null
  lastTimeline: IntroTimeline | null = null
  readonly progressByShot: Partial<Record<ShotId, number>> = {}

  constructor(id: ModuleId) {
    this.id = id
  }

  mount(_context: SceneContext): void {
    this.mounted = true
    this.disposed = false
  }

  update(timeSeconds: number, deltaSeconds: number): void {
    this.lastElapsed = timeSeconds
    this.lastDelta = deltaSeconds
  }

  setQuality(profile: QualityProfile): void {
    this.lastQuality = profile
  }

  setProgress(progress: number, shotId: ShotId): void {
    this.progressByShot[shotId] = progress
  }

  applyTimeline(timeline: IntroTimeline): void {
    this.lastTimeline = timeline
  }

  dispose(): void {
    this.mounted = false
    this.disposed = true
  }
}
