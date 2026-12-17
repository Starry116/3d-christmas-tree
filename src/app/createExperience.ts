/** OWNER: controller. Wires the scaffold. The clear color is a night-sky placeholder, not the final picture. */

import { SceneManager } from '../core/SceneManager'
import { MainInterface } from '../ui/MainInterface'
import { EventBus } from './EventBus'
import { ExperienceController } from './ExperienceController'
import { registerModules } from './registerModules'

export interface ExperienceHandle {
  controller: ExperienceController
  scene: SceneManager
  ui: MainInterface
  start: () => void
  dispose: () => void
}

export function createExperience(parent: HTMLElement): ExperienceHandle {
  const bus = new EventBus()
  const controller = new ExperienceController({
    bus,
    modules: registerModules(),
  })
  const ui = new MainInterface()
  ui.mount(parent)
  const scene = new SceneManager({
    host: ui.canvasHost,
    bus,
    controller,
    showFallback: (message) => {
      ui.showFallback(message)
    },
  })
  return {
    controller,
    scene,
    ui,
    start() {
      // start() writes DeviceDetector's ceiling. The active profile stays conservative until the manager tier changes.
      const ready = scene.mount()
      if (!ready) return
      controller.start(scene.context)
      scene.startLoop()
    },
    dispose() {
      scene.dispose()
      controller.dispose()
      ui.dispose()
    },
  }
}
