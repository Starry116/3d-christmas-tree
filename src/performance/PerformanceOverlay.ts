/**
 * OWNER: agent-d.
 * The panel may exist only in dev builds. Phase 0 does not mount one in either mode.
 * Do not add setTimeout or setInterval.
 */

import { StubVisualModule } from '../core/stubModule'
import type { SceneContext } from '../types/modules'

export function isPerformanceOverlayAllowed(isDev: boolean): boolean {
  return isDev
}

export class PerformanceOverlay extends StubVisualModule {
  private panelMounted = false

  constructor() {
    super('performance-overlay')
  }

  override mount(context: SceneContext): void {
    super.mount(context)
    this.panelMounted = false
    if (!isPerformanceOverlayAllowed(import.meta.env.DEV)) return
  }

  isPanelMounted(): boolean {
    return this.panelMounted
  }
}
