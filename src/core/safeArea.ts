/** OWNER: controller. Reads CSS safe-area insets once per resize. */

import type { SafeAreaInsets } from './composition'

const ZERO: SafeAreaInsets = { top: 0, right: 0, bottom: 0, left: 0 }

export function readSafeAreaInsets(): SafeAreaInsets {
  if (typeof document === 'undefined') return { ...ZERO }
  const probe = document.createElement('div')
  probe.style.cssText = [
    'position:fixed',
    'visibility:hidden',
    'pointer-events:none',
    'padding-top:env(safe-area-inset-top)',
    'padding-right:env(safe-area-inset-right)',
    'padding-bottom:env(safe-area-inset-bottom)',
    'padding-left:env(safe-area-inset-left)',
  ].join(';')
  document.body.appendChild(probe)
  const style = getComputedStyle(probe)
  const read = (value: string) => {
    const parsed = Number.parseFloat(value)
    return Number.isFinite(parsed) ? parsed : 0
  }
  const insets = {
    top: read(style.paddingTop),
    right: read(style.paddingRight),
    bottom: read(style.paddingBottom),
    left: read(style.paddingLeft),
  }
  probe.remove()
  return insets
}
