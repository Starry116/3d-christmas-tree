/**
 * OWNER: agent-d.
 * Dev-only corner readout. Production builds must not mount it.
 * import.meta.env.DEV is false in a production bundle, so the mount path does not run.
 */

import { StubVisualModule } from '../core/stubModule'
import type { SceneContext } from '../types/modules'
import { CONSERVATIVE_PROFILE_NAME, getQualityProfile } from './QualityProfiles'
import { readPublishedPerformance, type PerformanceSnapshot } from './PerformanceManager'

export function isOverlayEnabled(isDev: boolean): boolean {
  return isDev === true
}

export function isPerformanceOverlayAllowed(isDev: boolean): boolean {
  return isOverlayEnabled(isDev)
}

export function formatPerformanceOverlay(snapshot: PerformanceSnapshot | null): string {
  const profile = snapshot?.budget ?? getQualityProfile(CONSERVATIVE_PROFILE_NAME)
  const fps = snapshot == null ? null : snapshot.estimatedFps
  const fpsText = fps == null ? '—' : String(Math.round(fps))
  return [
    `FPS ${fpsText}`,
    `档位 ${profile.name}`,
    `粒子预算 ${profile.treeParticleCount}`,
    `DPR ${profile.pixelRatioCap}`,
  ].join('\n')
}

const OVERLAY_STYLE = [
  'position:absolute',
  'top:8px',
  'right:8px',
  'z-index:5',
  'padding:6px 8px',
  'font:11px/1.35 ui-monospace,monospace',
  'color:#ffe5a1',
  'background:rgba(5,8,23,0.78)',
  'border-radius:4px',
  'pointer-events:none',
  'white-space:pre',
  'max-width:46vw',
].join(';')

export class PerformanceOverlay extends StubVisualModule {
  private readonly dev: boolean
  private panelMounted = false
  private node: HTMLElement | null = null
  private parent: HTMLElement | null = null

  constructor(dev: boolean = import.meta.env.DEV) {
    super('performance-overlay')
    this.dev = dev
  }

  override mount(context: SceneContext): void {
    super.mount(context)
    this.closePanel()
    if (!import.meta.env.DEV || !isPerformanceOverlayAllowed(this.dev)) return
    const parent = context.renderer?.domElement?.parentElement
    if (!parent || typeof document === 'undefined') return
    const node = document.createElement('aside')
    node.setAttribute('data-performance-overlay', 'dev')
    node.setAttribute('data-testid', 'performance-overlay')
    node.setAttribute('aria-hidden', 'true')
    node.style.cssText = OVERLAY_STYLE
    node.textContent = formatPerformanceOverlay(readPublishedPerformance())
    parent.appendChild(node)
    this.node = node
    this.parent = parent
    this.panelMounted = true
  }

  override update(timeSeconds: number, deltaSeconds: number): void {
    super.update(timeSeconds, deltaSeconds)
    if (!import.meta.env.DEV || this.node == null) return
    this.node.textContent = formatPerformanceOverlay(readPublishedPerformance())
  }

  override dispose(): void {
    this.closePanel()
    super.dispose()
  }

  isPanelMounted(): boolean {
    return this.panelMounted
  }

  private closePanel(): void {
    if (this.node && this.parent) this.parent.removeChild(this.node)
    this.node = null
    this.parent = null
    this.panelMounted = false
  }
}
