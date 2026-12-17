/** OWNER: controller. Owns the single perspective camera and delegates framing to CameraRig. */

import * as THREE from 'three'
import { CameraRig } from './CameraRig'
import type { ViewportLayout } from './composition'

export class CameraManager {
  readonly camera = new THREE.PerspectiveCamera(32, 1, 0.1, 80)
  readonly rig = new CameraRig()

  apply(layout: ViewportLayout, introProgress: number): void {
    this.rig.setIntroProgress(introProgress)
    this.rig.apply(this.camera, layout)
  }
}
