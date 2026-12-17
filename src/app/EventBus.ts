/** OWNER: controller. */

import type { AppEventMap } from '../types/events'

type Handler<K extends keyof AppEventMap> = (payload: AppEventMap[K]) => void

export class EventBus {
  private readonly handlers = new Map<keyof AppEventMap, Set<Handler<keyof AppEventMap>>>()

  on<K extends keyof AppEventMap>(type: K, handler: Handler<K>): () => void {
    let bucket = this.handlers.get(type)
    if (!bucket) {
      bucket = new Set()
      this.handlers.set(type, bucket)
    }
    bucket.add(handler as Handler<keyof AppEventMap>)
    return () => {
      bucket?.delete(handler as Handler<keyof AppEventMap>)
    }
  }

  emit<K extends keyof AppEventMap>(type: K, payload: AppEventMap[K]): void {
    const bucket = this.handlers.get(type)
    if (!bucket) return
    for (const handler of [...bucket]) {
      ;(handler as Handler<K>)(payload)
    }
  }
}
