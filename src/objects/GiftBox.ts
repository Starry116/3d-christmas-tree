/**
 * OWNER: agent-c.
 * Phase 0 stub. No gift mesh. The anchor stays hidden during the intro.
 * Do not add setTimeout or setInterval.
 */

import { StubVisualModule } from '../core/stubModule'
import type { GiftAnchorPhase } from '../types/experience'
import type { GiftAnchorControls } from '../types/modules'

export class GiftBox extends StubVisualModule implements GiftAnchorControls {
  private phase: GiftAnchorPhase = 'hidden'

  constructor() {
    super('gift-box')
  }

  setAnchorPhase(phase: GiftAnchorPhase): void {
    this.phase = phase
  }

  getAnchorPhase(): GiftAnchorPhase {
    return this.phase
  }
}
