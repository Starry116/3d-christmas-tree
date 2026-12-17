/**
 * OWNER: agent-d.
 * Phase 0 stub. recommendProfile() is the conservative policy, not a benchmark.
 * Do not add setTimeout or setInterval.
 */

import { StubVisualModule } from '../core/stubModule'
import type { QualityProfileName } from '../types/performance'
import { CONSERVATIVE_PROFILE_NAME } from './QualityProfiles'

export class PerformanceManager extends StubVisualModule {
  constructor() {
    super('performance-manager')
  }

  recommendProfile(): QualityProfileName {
    return CONSERVATIVE_PROFILE_NAME
  }
}
