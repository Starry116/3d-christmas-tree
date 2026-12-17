import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { CameraRig } from '../src/core/CameraRig'
import {
  GIFT_ANCHOR,
  PORTRAIT_BANDS,
  TREE_METRICS,
  treeWidthFraction,
  type ViewportLayout,
} from '../src/core/composition'

function layout(overrides: Partial<ViewportLayout> = {}): ViewportLayout {
  return {
    width: 390,
    height: 844,
    aspect: 390 / 844,
    orientation: 'portrait',
    safeArea: { top: 0, right: 0, bottom: 0, left: 0 },
    ...overrides,
  }
}

describe('portrait camera rig', () => {
  it('uses a different fov for portrait and landscape', () => {
    const rig = new CameraRig()
    const camera = new THREE.PerspectiveCamera()
    rig.setIntroProgress(1)
    const portrait = rig.apply(camera, layout())
    const landscape = rig.apply(
      camera,
      layout({
        width: 844,
        height: 390,
        aspect: 844 / 390,
        orientation: 'landscape',
      }),
    )
    expect(portrait.fov).toBe(32)
    expect(landscape.fov).toBe(28)
    expect(portrait.orientation).toBe('portrait')
    expect(landscape.orientation).toBe('landscape')
  })

  it('dollies closer as the intro progress reaches the end', () => {
    const rig = new CameraRig()
    const camera = new THREE.PerspectiveCamera()
    const frame = layout()
    rig.setIntroProgress(0)
    const far = rig.apply(camera, frame)
    rig.setIntroProgress(1)
    const near = rig.apply(camera, frame)
    expect(far.distance).toBeGreaterThan(near.distance)
    expect(near.introProgress).toBe(1)
  })

  it('places the settled portrait tree inside the spec bands', () => {
    const rig = new CameraRig()
    const camera = new THREE.PerspectiveCamera()
    rig.setIntroProgress(1)
    const phone = layout({ width: 375, height: 812, aspect: 375 / 812 })
    const framing = rig.apply(camera, phone)
    const settledHeight = framing.visibleHeight / 1
    expect(TREE_METRICS.height / settledHeight).toBeGreaterThanOrEqual(PORTRAIT_BANDS.treeHeightFraction[0])
    expect(TREE_METRICS.height / settledHeight).toBeLessThanOrEqual(PORTRAIT_BANDS.treeHeightFraction[1])
    const widthFraction = treeWidthFraction(phone.aspect, settledHeight)
    expect(widthFraction).toBeGreaterThanOrEqual(PORTRAIT_BANDS.treeWidthFraction[0])
    expect(widthFraction).toBeLessThanOrEqual(PORTRAIT_BANDS.treeWidthFraction[1])
    const wide = layout({ width: 360, height: 640, aspect: 9 / 16 })
    rig.apply(camera, wide)
    const wideFraction = treeWidthFraction(9 / 16, rig.getFraming().visibleHeight)
    expect(wideFraction).toBeGreaterThanOrEqual(PORTRAIT_BANDS.treeWidthFraction[0])
    expect(wideFraction).toBeLessThanOrEqual(PORTRAIT_BANDS.treeWidthFraction[1])

    const starY = rig.screenYFromTop(TREE_METRICS.height)
    const baseY = rig.screenYFromTop(TREE_METRICS.baseY)
    expect(starY).toBeGreaterThanOrEqual(PORTRAIT_BANDS.star[0])
    expect(starY).toBeLessThanOrEqual(PORTRAIT_BANDS.star[1])
    expect(baseY).toBeGreaterThanOrEqual(PORTRAIT_BANDS.groundHalo[0])
    expect(baseY).toBeLessThanOrEqual(PORTRAIT_BANDS.groundHalo[1])
    expect(PORTRAIT_BANDS.greeting[0]).toBeGreaterThan(baseY)
  })

  it('keeps firework lanes inside the frame and shifts for the bottom inset', () => {
    const rig = new CameraRig()
    const camera = new THREE.PerspectiveCamera()
    rig.setIntroProgress(1)
    rig.apply(camera, layout({ width: 375, height: 812, aspect: 375 / 812 }))
    const halfWidth = rig.getFraming().visibleHeight * rig.getFraming().aspect * 0.5
    const lane = rig.fireworkLaneX()
    expect(lane).toBeGreaterThan(TREE_METRICS.baseRadius)
    expect(lane).toBeLessThan(halfWidth)

    const plain = rig.apply(camera, layout()).lookY
    const lifted = rig.apply(
      camera,
      layout({ safeArea: { top: 0, right: 0, bottom: 80, left: 0 } }),
    ).lookY
    expect(lifted).toBeLessThan(plain)
  })

  it('reserves the gift anchor for idle and keeps it off the intro hero', () => {
    expect(GIFT_ANCHOR.availability).toBe('idle-only')
    expect(GIFT_ANCHOR.position.y).toBeLessThan(0.3)
    expect(Math.abs(GIFT_ANCHOR.position.x)).toBeLessThan(TREE_METRICS.baseRadius)
  })
})
