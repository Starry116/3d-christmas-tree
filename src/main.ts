/** OWNER: controller. Boot the scaffold. No HUD and no reference video. */

import './styles/main.css'
import { createExperience } from './app/createExperience'

const parent = document.querySelector<HTMLElement>('#app')
if (!parent) throw new Error('找不到 #app')

const experience = createExperience(parent)
experience.start()

if (import.meta.env.DEV) {
  window.__STARLIGHT_DEV__ = {
    skip: () => experience.controller.skip(),
    state: () => experience.controller.getState(),
    phase: () => experience.controller.getPhase(),
    elapsed: () => experience.controller.getElapsed(),
  }
}
