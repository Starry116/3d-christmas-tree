/**
 * OWNER: controller.
 * Portrait composition is a real camera, not a cropped 16:9 frame.
 * The dolly is a scaffold. It is not matched to the reference video.
 */

import * as THREE from 'three'
import {
  LANDSCAPE_TREE_HEIGHT_FRACTION,
  PORTRAIT_TREE_HEIGHT_FRACTION,
  TREE_METRICS,
  type CameraFraming,
  type ViewportLayout,
} from './composition'

const PORTRAIT_FOV = 32
const LANDSCAPE_FOV = 28
const INTRO_DOLLY_START = 1.18
const PORTRAIT_LIFT = 0.06
const LANDSCAPE_LIFT = 0.02

export class CameraRig {
  private introProgress = 0
  /** Degrees from interaction:rotate. TouchController already limits these. */
  private userYawDeg = 0
  private userPitchDeg = 0
  /** Scale from interaction:zoom. 1 keeps the portrait dolly. */
  private userZoom = 1
  private framing: CameraFraming = {
    orientation: 'portrait',
    fov: PORTRAIT_FOV,
    distance: 1,
    lookY: 0,
    visibleHeight: 1,
    aspect: 1,
    introProgress: 0,
  }

  setIntroProgress(progress: number): void {
    if (!Number.isFinite(progress)) {
      this.introProgress = 0
      return
    }
    this.introProgress = Math.min(1, Math.max(0, progress))
  }

  setUserOrientation(yawDeg: number, pitchDeg: number): void {
    if (!Number.isFinite(yawDeg) || !Number.isFinite(pitchDeg)) return
    this.userYawDeg = yawDeg
    this.userPitchDeg = pitchDeg
  }

  setUserZoom(scale: number): void {
    if (!Number.isFinite(scale) || scale <= 0) return
    this.userZoom = scale
  }

  getFraming(): CameraFraming {
    return this.framing
  }

  apply(camera: THREE.PerspectiveCamera, layout: ViewportLayout): CameraFraming {
    const portrait = layout.orientation === 'portrait'
    const fov = portrait ? PORTRAIT_FOV : LANDSCAPE_FOV
    const treeFraction = portrait ? PORTRAIT_TREE_HEIGHT_FRACTION : LANDSCAPE_TREE_HEIGHT_FRACTION
    const baseVisible = TREE_METRICS.height / treeFraction
    const dolly = THREE.MathUtils.lerp(INTRO_DOLLY_START, 1, this.introProgress)
    const visibleHeight = baseVisible * dolly
    const halfAngle = THREE.MathUtils.degToRad(fov / 2)
    const distance = visibleHeight * 0.5 / Math.tan(halfAngle)
    const treeCenterY = TREE_METRICS.baseY + TREE_METRICS.height * 0.5
    const lift = portrait ? PORTRAIT_LIFT : LANDSCAPE_LIFT
    let lookY = treeCenterY - lift * baseVisible
    const height = layout.height > 0 ? layout.height : 1
    const bottomRatio = layout.safeArea.bottom / height
    const topRatio = layout.safeArea.top / height
    lookY -= (bottomRatio - topRatio) * baseVisible * 0.5

    camera.fov = fov
    camera.aspect = layout.aspect > 0 ? layout.aspect : 1
    camera.near = 0.1
    camera.far = 80
    const yaw = THREE.MathUtils.degToRad(this.userYawDeg)
    const pitch = THREE.MathUtils.degToRad(this.userPitchDeg)
    const radius = distance / this.userZoom
    const cosPitch = Math.cos(pitch)
    camera.position.set(
      radius * Math.sin(yaw) * cosPitch,
      lookY + radius * Math.sin(pitch),
      radius * Math.cos(yaw) * cosPitch,
    )
    camera.lookAt(0, lookY, 0)
    camera.updateProjectionMatrix()

    this.framing = {
      orientation: layout.orientation,
      fov,
      distance,
      lookY,
      visibleHeight,
      aspect: camera.aspect,
      introProgress: this.introProgress,
    }
    return this.framing
  }

  /** Horizontal offset that stays inside the current frame, beside the tree. */
  fireworkLaneX(): number {
    const halfWidth = this.framing.visibleHeight * this.framing.aspect * 0.5
    return halfWidth * 0.78
  }

  /** 0 at the top of the frame, 1 at the bottom. Ignores lens shift beyond look-at. */
  screenYFromTop(worldY: number): number {
    const half = this.framing.visibleHeight * 0.5
    const ndcY = (worldY - this.framing.lookY) / half
    return 0.5 - ndcY * 0.5
  }
}
