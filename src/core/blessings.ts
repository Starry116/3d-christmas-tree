/** OWNER: controller. Preset copy only. No custom input. */

export const BLESSING_PRESETS = [
  {
    id: 'winter-starlight',
    mark: 'MERRY CHRISTMAS',
    lines: [
      '愿星光照亮你的每一个冬日。',
      '愿所有温柔与美好，都如期而至。',
      '愿这个圣诞，平安、喜乐，心有所愿。',
    ],
  },
] as const

export type BlessingPresetId = (typeof BLESSING_PRESETS)[number]['id']

export const DEFAULT_BLESSING = BLESSING_PRESETS[0]
