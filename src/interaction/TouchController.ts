/**
 * OWNER: agent-c.
 * Phase 0 stub. Limits are frozen in the controller contract. No pointer listeners yet.
 * Do not add setTimeout or setInterval.
 */

import { StubVisualModule } from '../core/stubModule'

export { MIN_HIT_TARGET_PX, ROTATION_LIMIT_DEG, ZOOM_SCALE } from '../core/interactionContract'

export class TouchController extends StubVisualModule {
  constructor() {
    super('touch-controller')
  }
}
