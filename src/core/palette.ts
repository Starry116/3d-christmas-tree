/** OWNER: controller. Spec colour tokens. Modules must not invent a second palette. */

export const PALETTE = {
  space: {
    navy: '#050817',
    deepBlue: '#08132B',
  },
  aurora: {
    teal: '#18B9A4',
    cyan: '#4DCCD1',
    violet: '#7653C8',
  },
  particle: {
    gold: '#F4C66A',
    champagne: '#FFE5A1',
    roseGold: '#D98B83',
    silver: '#DDE6F3',
  },
  ribbon: {
    red: '#B9363B',
  },
  ornament: {
    red: '#A82E3C',
    gold: '#E4B85D',
  },
  comet: {
    red: '#B9363B',
    gold: '#F4C66A',
    coolWhite: '#DDE6F3',
  },
} as const

/** space.navy as a WebGL clear color. */
export const CLEAR_COLOR = 0x050817
