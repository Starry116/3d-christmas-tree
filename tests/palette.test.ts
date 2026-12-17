import { describe, expect, it } from 'vitest'
import { CLEAR_COLOR, PALETTE } from '../src/core/palette'

describe('palette', () => {
  it('matches the spec tokens', () => {
    expect(PALETTE.space.navy).toBe('#050817')
    expect(PALETTE.space.deepBlue).toBe('#08132B')
    expect(PALETTE.aurora.teal).toBe('#18B9A4')
    expect(PALETTE.aurora.cyan).toBe('#4DCCD1')
    expect(PALETTE.aurora.violet).toBe('#7653C8')
    expect(PALETTE.particle.gold).toBe('#F4C66A')
    expect(PALETTE.particle.champagne).toBe('#FFE5A1')
    expect(PALETTE.particle.roseGold).toBe('#D98B83')
    expect(PALETTE.particle.silver).toBe('#DDE6F3')
    expect(PALETTE.ribbon.red).toBe('#B9363B')
    expect(PALETTE.ornament.red).toBe('#A82E3C')
    expect(PALETTE.ornament.gold).toBe('#E4B85D')
    expect(CLEAR_COLOR).toBe(0x050817)
    expect(PALETTE.comet.red).toBe(PALETTE.ribbon.red)
    expect(PALETTE.comet.gold).toBe(PALETTE.particle.gold)
    expect(PALETTE.comet.coolWhite).toBe(PALETTE.particle.silver)
  })
})
