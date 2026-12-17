/**
 * OWNER: agent-c.
 * Phase 0 stub. Refuses the share instead of calling a network.
 * Do not add setTimeout or setInterval.
 */

import { StubVisualModule } from '../core/stubModule'
import { SHARE_PNG, type ShareAttempt, type ShareMethod } from '../core/shareContract'
import type { ShareControls } from '../types/modules'

export class ShareManager extends StubVisualModule implements ShareControls {
  constructor() {
    super('share-manager')
  }

  request(method: ShareMethod, blessingVisible: boolean): ShareAttempt {
    if (!blessingVisible) return { ok: false, status: 'blessing-required', method }
    return {
      ok: false,
      status: 'not-implemented',
      method,
      width: SHARE_PNG.width,
      height: SHARE_PNG.height,
    }
  }
}
