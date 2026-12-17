/** OWNER: controller. One place to release GPU resources. Phase 0 tracks nothing yet. */

import type { ResourceTracker } from '../types/modules'

export class ResourceRegistry implements ResourceTracker {
  private resources: Array<{ dispose: () => void }> = []

  track<T extends { dispose: () => void }>(resource: T): T {
    this.resources.push(resource)
    return resource
  }

  disposeAll(): void {
    const pending = this.resources.splice(0)
    for (const resource of pending) resource.dispose()
  }
}
