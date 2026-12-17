/**
 * OWNER: agent-c.
 * Phase 0 stub. Preset copy is readable; nothing is drawn.
 * Do not add setTimeout or setInterval. No custom text input.
 */

import { DEFAULT_BLESSING } from '../core/blessings'
import { StubVisualModule } from '../core/stubModule'
import type { BlessingCardControls } from '../types/modules'

export class BlessingCard extends StubVisualModule implements BlessingCardControls {
  private open = false

  constructor() {
    super('blessing-card')
  }

  setOpen(open: boolean): void {
    this.open = open
  }

  isOpen(): boolean {
    return this.open
  }

  getPresetId(): string {
    return DEFAULT_BLESSING.id
  }
}
