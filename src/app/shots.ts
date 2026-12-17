/**
 * OWNER: controller.
 * The only intro shot list. Interior boundaries are estimates from the reference video.
 * Container duration is the ffprobe measurement, not a frame-accurate beat sheet.
 * Modules must not rebuild this sequence with setTimeout or setInterval.
 */

import type { ExperienceState, IntroTimeline, ModuleId, ShotId } from '../types/experience'

/** ffprobe format.duration for the reference container: 20.016667s. */
export const INTRO_DURATION_US = 20_016_667

export const INTRO_DURATION_SECONDS = INTRO_DURATION_US / 1_000_000

/**
 * Spec asks for a 0.5–0.8s visual blend on skip.
 * Phase 0 skip() cuts the logical state immediately and does not start a second timer.
 * Phase 3 should consume this duration for the blend.
 */
export const SKIP_VISUAL_BLEND_US = 650_000

/** Video: the ribbon winds from the top downward. The spec text says bottom to top. */
export const RIBBON_DRAW_DIRECTION = 'top-to-bottom' as const

export const GREETING_GLYPH_END_US = 10_000_000
export const GREETING_GLYPH_END_TIMING = 'estimate' as const

export const FIREWORK_CUES = [
  { side: 'left', timeUs: 11_250_000, timing: 'estimate' },
  { side: 'right', timeUs: 12_500_000, timing: 'estimate' },
] as const

export type ShotTiming = 'estimate' | 'measured'

export interface ShotDefinition {
  id: ShotId
  startUs: number
  endUs: number
  startTiming: ShotTiming
  endTiming: ShotTiming
  narrative: boolean
  experienceState: ExperienceState | null
  modules: readonly ModuleId[]
  progressMode: 'window' | 'visible-from-start'
  note: string
}

export const SHOTS: readonly ShotDefinition[] = [
  {
    id: 'aurora-starfield',
    startUs: 0,
    endUs: INTRO_DURATION_US,
    startTiming: 'measured',
    endTiming: 'measured',
    narrative: false,
    experienceState: null,
    modules: ['aurora-background', 'star-field'],
    progressMode: 'visible-from-start',
    note: '第一帧极光和星空已经在。这不是一段无彗星的前奏。进度保持 1，缓慢流动留给 update()。',
  },
  {
    id: 'comet-converge',
    startUs: 0,
    endUs: 3_000_000,
    startTiming: 'measured',
    endTiming: 'estimate',
    narrative: true,
    experienceState: 'intro-comets',
    modules: ['comet-trails'],
    progressMode: 'window',
    note: '红、金、冷白三股从画面边缘旋向中心。文档与视频观察都落在约 0–3s，结束点仍是 estimate。',
  },
  {
    id: 'convergence-flash',
    startUs: 3_000_000,
    endUs: 3_500_000,
    startTiming: 'estimate',
    endTiming: 'estimate',
    narrative: true,
    experienceState: 'intro-convergence',
    modules: ['convergence-flash'],
    progressMode: 'window',
    note: '视频里中心闪光大约只占 3.0–3.5s，短于文档表的 3–4s。',
  },
  {
    id: 'starburst',
    startUs: 3_500_000,
    endUs: 5_000_000,
    startTiming: 'estimate',
    endTiming: 'estimate',
    narrative: true,
    experienceState: 'intro-starburst',
    modules: ['starburst-particles'],
    progressMode: 'window',
    note: '径向星爆在闪光后很快展开，早于文档表的 4.0–5.2s。',
  },
  {
    id: 'tree-forming',
    startUs: 5_000_000,
    endUs: 6_000_000,
    startTiming: 'estimate',
    endTiming: 'estimate',
    narrative: true,
    experienceState: 'intro-tree-forming',
    modules: ['particle-tree'],
    progressMode: 'window',
    note: '粒子由外转内，红/金/白旋臂收成树廓。这属于 ParticleTree，不是稍后那条螺旋光带。文档原为 5.2–6.8s。',
  },
  {
    id: 'tree-reveal',
    startUs: 6_000_000,
    endUs: 8_500_000,
    startTiming: 'estimate',
    endTiming: 'estimate',
    narrative: true,
    experienceState: 'intro-tree-reveal',
    modules: ['particle-tree', 'ornaments'],
    progressMode: 'window',
    note: '树体密度和装饰变清晰。与星星、光带并行，叙事状态仍是 tree-reveal，直到祝福文字开始。',
  },
  {
    id: 'star-reveal',
    startUs: 6_000_000,
    endUs: 6_800_000,
    startTiming: 'estimate',
    endTiming: 'estimate',
    narrative: false,
    experienceState: null,
    modules: ['tree-star'],
    progressMode: 'window',
    note: '约 6.0s 树顶已经能看见金色五角星，早于文档 6.8s。6.0–6.8s 只是点亮窗口，不是逐帧时长。',
  },
  {
    id: 'ribbon-draw',
    startUs: 6_000_000,
    endUs: 8_000_000,
    startTiming: 'estimate',
    endTiming: 'estimate',
    narrative: false,
    experienceState: null,
    modules: ['spiral-ribbon'],
    progressMode: 'window',
    note: '红金光带约在 8.0s 盘完。方向以视频为准：自树顶向树底。文档 3.4 写的是由下向上。',
  },
  {
    id: 'greeting-reveal',
    startUs: 8_500_000,
    endUs: 11_200_000,
    startTiming: 'estimate',
    endTiming: 'estimate',
    narrative: true,
    experienceState: 'intro-greeting',
    modules: ['greeting-typography'],
    progressMode: 'window',
    note: '金色手写 Merry Christmas。文档与视频都约在 8.5–11.2s。主字约 10.0s 写完，下划拖尾收到 11.2s，两处都是 estimate。',
  },
  {
    id: 'fireworks-showcase',
    startUs: 11_200_000,
    endUs: INTRO_DURATION_US,
    startTiming: 'estimate',
    endTiming: 'measured',
    narrative: true,
    experienceState: 'intro-fireworks',
    modules: ['fireworks', 'snow-particles'],
    progressMode: 'window',
    note: '先左后右的错峰烟花。开始时刻是 estimate。结束用容器实测时长，不用观察记录里的 19.75s。雪的进度跟着这段走，不表示此前天空被证明为空。',
  },
  {
    id: 'idle-blend',
    startUs: 18_000_000,
    endUs: INTRO_DURATION_US,
    startTiming: 'estimate',
    endTiming: 'measured',
    narrative: false,
    experienceState: null,
    modules: [],
    progressMode: 'window',
    note: '只把待机混合交给模块。画面不切，烟花和极光继续动。18s 这个起点是工程 estimate。',
  },
]

export interface IntroSample {
  elapsed: number
  duration: number
  elapsedUs: number
  completed: boolean
  skipped: boolean
  narrativeState: ExperienceState
  primaryShotId: ShotId | null
  introProgress: number
  timeline: IntroTimeline
  moduleProgress: ReadonlyArray<{ moduleId: ModuleId; shotId: ShotId; progress: number }>
}

export function toMicroseconds(seconds: number): number {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0
  return Math.round(seconds * 1_000_000)
}

export function microsecondsToSeconds(microseconds: number): number {
  return microseconds / 1_000_000
}

function findShot(id: ShotId): ShotDefinition {
  const shot = SHOTS.find((item) => item.id === id)
  if (!shot) throw new Error(`缺少镜头 ${id}`)
  return shot
}

export function shotProgress(shot: ShotDefinition, elapsedUs: number): number {
  if (shot.progressMode === 'visible-from-start') return 1
  if (elapsedUs <= shot.startUs) return 0
  if (elapsedUs >= shot.endUs) return 1
  return (elapsedUs - shot.startUs) / (shot.endUs - shot.startUs)
}

function timelineAt(elapsedUs: number): IntroTimeline {
  return {
    cometProgress: shotProgress(findShot('comet-converge'), elapsedUs),
    convergenceStrength: shotProgress(findShot('convergence-flash'), elapsedUs),
    starburstProgress: shotProgress(findShot('starburst'), elapsedUs),
    treeFormationProgress: shotProgress(findShot('tree-forming'), elapsedUs),
    treeRevealProgress: shotProgress(findShot('tree-reveal'), elapsedUs),
    starRevealProgress: shotProgress(findShot('star-reveal'), elapsedUs),
    ribbonDrawProgress: shotProgress(findShot('ribbon-draw'), elapsedUs),
    greetingRevealProgress: shotProgress(findShot('greeting-reveal'), elapsedUs),
    fireworkTrigger: shotProgress(findShot('fireworks-showcase'), elapsedUs),
    idleBlend: shotProgress(findShot('idle-blend'), elapsedUs),
  }
}

export function buildSample(elapsedUs: number, flags: { skipped: boolean }): IntroSample {
  const clamped = Math.min(Math.max(0, elapsedUs), INTRO_DURATION_US)
  const completed = clamped >= INTRO_DURATION_US
  const narrative = SHOTS.filter(
    (shot) => shot.narrative && clamped >= shot.startUs && clamped < shot.endUs,
  )
  const primary = narrative.length > 0 ? narrative[narrative.length - 1] : undefined
  let narrativeState: ExperienceState = 'intro-fireworks'
  let primaryShotId: ShotId | null = 'fireworks-showcase'
  if (!completed) {
    if (!primary?.experienceState) {
      throw new Error(`入场时间 ${clamped}µs 没有落在任何叙事镜头里`)
    }
    narrativeState = primary.experienceState
    primaryShotId = primary.id
  }
  const moduleProgress: Array<{ moduleId: ModuleId; shotId: ShotId; progress: number }> = []
  for (const shot of SHOTS) {
    const progress = shotProgress(shot, clamped)
    for (const moduleId of shot.modules) {
      moduleProgress.push({ moduleId, shotId: shot.id, progress })
    }
  }
  return {
    elapsed: microsecondsToSeconds(clamped),
    duration: INTRO_DURATION_SECONDS,
    elapsedUs: clamped,
    completed,
    skipped: flags.skipped,
    narrativeState,
    primaryShotId,
    introProgress: clamped / INTRO_DURATION_US,
    timeline: timelineAt(clamped),
    moduleProgress,
  }
}
