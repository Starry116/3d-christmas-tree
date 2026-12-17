/**
 * OWNER: agent-d.
 * Phase 0 stub. Does not read a user agent and does not report FPS.
 * Shot timing stays in IntroDirector. Do not add setTimeout or setInterval.
 */

import { StubVisualModule } from '../core/stubModule'

export interface DeviceSnapshot {
  tier: 'unknown'
  measuredFps: null
  notes: 'phase-0-no-probe'
}

export class DeviceDetector extends StubVisualModule {
  constructor() {
    super('device-detector')
  }

  snapshot(): DeviceSnapshot {
    return {
      tier: 'unknown',
      measuredFps: null,
      notes: 'phase-0-no-probe',
    }
  }
}
