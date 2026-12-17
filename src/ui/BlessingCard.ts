/**
 * OWNER: agent-c.
 * Preset blessing card. No text field, no custom copy.
 * Do not add setTimeout or setInterval.
 */

import { DEFAULT_BLESSING } from '../core/blessings'
import { MIN_HIT_TARGET_PX } from '../core/interactionContract'
import { StubVisualModule } from '../core/stubModule'
import {
  GIFT_CARD_REVEAL_SECONDS,
  giftSessionElapsed,
  giftSessionGeneration,
  giftSessionOpened,
} from '../objects/GiftBox'
import type { SceneContext } from '../types/modules'
import { getMountedShareManager } from './ShareManager'

interface LooseContext extends Partial<SceneContext> {
  closeBlessing?: () => boolean
}

function ensureStyles(): void {
  if (typeof document === 'undefined') return
  if (document.getElementById('sl-card-style')) return
  const style = document.createElement('style')
  style.id = 'sl-card-style'
  style.textContent = [
    '.sl-card{position:absolute;inset:0;z-index:20;display:grid;place-items:center;',
    'padding:max(16px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right))',
    ' max(16px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left));',
    'background:rgba(5,8,23,0.62);}',
    '.sl-card[hidden]{display:none !important;}',
    '.sl-card__panel{position:relative;width:min(92vw, 420px);',
    'max-height:calc(100dvh - 32px - env(safe-area-inset-top) - env(safe-area-inset-bottom));',
    'overflow:auto;box-sizing:border-box;padding:28px 22px 18px;border-radius:18px;',
    'background:#08132b;color:#ffe5a1;border:1px solid #e4b85d;',
    'box-shadow:0 0 36px rgba(244,198,106,0.18);',
    'font-family:"Iowan Old Style", Palatino, "Songti SC", "STSong", serif;}',
    '.sl-card__mark{margin:0 0 18px;text-align:center;letter-spacing:0.18em;font-size:13px;',
    'color:#f4c66a;}',
    '.sl-card__line{margin:0 0 12px;text-align:center;font-size:clamp(16px, 4.6vw, 20px);line-height:1.7;}',
    '.sl-card__actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:18px;}',
    '.sl-card__actions button{flex:1 1 30%;min-height:44px;padding:0 10px;border-radius:999px;',
    'border:1px solid rgba(228,184,93,0.85);background:transparent;color:#ffe5a1;',
    'font:inherit;font-size:14px;}',
    '.sl-card__actions button.sl-card__close{background:#e4b85d;color:#08132b;}',
    '.sl-card__note{margin:12px 0 0;text-align:center;font-size:12px;line-height:1.5;color:rgba(255,229,161,0.78);}',
    '.sl-card__preview{display:block;width:min(100%, 240px);height:auto;margin:12px auto 0;border-radius:8px;',
    'border:1px solid rgba(228,184,93,0.45);}',
    '.sl-card__preview[hidden]{display:none !important;}',
    '.sl-card__dust{position:absolute;width:4px;height:4px;border-radius:50%;background:#f4c66a;opacity:0.8;}',
  ].join('')
  document.head.append(style)
}

export class BlessingCard extends StubVisualModule {
  private context: LooseContext | null = null
  private root: HTMLElement | null = null
  private closeButton: HTMLButtonElement | null = null
  private preview: HTMLImageElement | null = null
  private previewUrl: string | null = null
  private controllerOpen = false
  private localOpen = false
  private dismissed = false
  private visible = false
  private seenGeneration = 0

  constructor() {
    super('blessing-card')
  }

  override mount(context: SceneContext): void {
    super.mount(context)
    this.context = context
    this.attachDom()
    this.sync()
  }

  override update(timeSeconds: number, deltaSeconds: number): void {
    super.update(timeSeconds, deltaSeconds)
    this.followSession()
    this.sync()
  }

  override dispose(): void {
    if (this.previewUrl) URL.revokeObjectURL(this.previewUrl)
    this.previewUrl = null
    this.root?.remove()
    this.root = null
    this.closeButton = null
    this.preview = null
    this.context = null
    super.dispose()
  }

  setOpen(open: boolean): void {
    const changed = this.controllerOpen !== open
    this.controllerOpen = open
    if (changed && open) this.dismissed = false
    this.sync()
  }

  isOpen(): boolean {
    return this.visible
  }

  getPresetId(): string {
    return DEFAULT_BLESSING.id
  }

  close(): void {
    this.dismissed = true
    this.localOpen = false
    const closeBlessing = this.context?.closeBlessing
    if (typeof closeBlessing === 'function') closeBlessing()
    else {
      this.controllerOpen = false
      this.context?.bus?.emit('blessing:closed', { presetId: DEFAULT_BLESSING.id })
    }
    this.sync()
  }

  private followSession(): void {
    const generation = giftSessionGeneration()
    if (generation !== this.seenGeneration) {
      this.seenGeneration = generation
      this.dismissed = false
      this.localOpen = false
    }
    if (!giftSessionOpened()) {
      this.localOpen = false
      return
    }
    if (!this.dismissed && giftSessionElapsed() >= GIFT_CARD_REVEAL_SECONDS) this.localOpen = true
  }

  private sync(): void {
    const wasVisible = this.visible
    this.visible = !this.dismissed && (this.controllerOpen || this.localOpen)
    if (this.root) this.root.hidden = !this.visible
    if (this.visible && !wasVisible) this.closeButton?.focus()
  }

  private attachDom(): void {
    if (typeof document === 'undefined' || this.root) return
    const parent = this.context?.renderer?.domElement?.parentElement
    if (!parent) return
    ensureStyles()
    const root = document.createElement('section')
    root.className = 'sl-card'
    root.hidden = true
    root.setAttribute('role', 'dialog')
    root.setAttribute('aria-modal', 'true')
    root.setAttribute('aria-labelledby', 'sl-blessing-mark')
    const panel = document.createElement('div')
    panel.className = 'sl-card__panel'
    for (const [top, left] of [
      ['18px', '22px'],
      ['36px', '78%'],
      ['64%', '16px'],
    ] as const) {
      const dust = document.createElement('span')
      dust.className = 'sl-card__dust'
      dust.setAttribute('aria-hidden', 'true')
      dust.style.top = top
      dust.style.left = left
      panel.append(dust)
    }
    const mark = document.createElement('p')
    mark.id = 'sl-blessing-mark'
    mark.className = 'sl-card__mark'
    mark.textContent = DEFAULT_BLESSING.mark
    panel.append(mark)
    for (const line of DEFAULT_BLESSING.lines) {
      const paragraph = document.createElement('p')
      paragraph.className = 'sl-card__line'
      paragraph.textContent = line
      panel.append(paragraph)
    }
    const actions = document.createElement('div')
    actions.className = 'sl-card__actions'
    const closeButton = document.createElement('button')
    closeButton.type = 'button'
    closeButton.className = 'sl-card__close'
    closeButton.textContent = '关闭'
    closeButton.style.minHeight = `${MIN_HIT_TARGET_PX}px`
    closeButton.addEventListener('click', () => this.close())
    const saveButton = document.createElement('button')
    saveButton.type = 'button'
    saveButton.textContent = '保存图片'
    saveButton.style.minHeight = `${MIN_HIT_TARGET_PX}px`
    saveButton.addEventListener('click', () => {
      void this.onSave()
    })
    const shareButton = document.createElement('button')
    shareButton.type = 'button'
    shareButton.textContent = '分享'
    shareButton.style.minHeight = `${MIN_HIT_TARGET_PX}px`
    shareButton.addEventListener('click', () => {
      void this.onShare()
    })
    actions.append(closeButton, saveButton, shareButton)
    const note = document.createElement('p')
    note.className = 'sl-card__note'
    note.textContent = '保存会下载 PNG。若系统支持分享，会调用系统分享并带上这张图片。'
    const preview = document.createElement('img')
    preview.className = 'sl-card__preview'
    preview.alt = '祝福卡片预览'
    preview.hidden = true
    panel.append(actions, note, preview)
    root.append(panel)
    parent.append(root)
    this.root = root
    this.closeButton = closeButton
    this.preview = preview
  }

  private async onSave(): Promise<void> {
    const blob = await getMountedShareManager()?.saveToDevice()
    if (blob) this.showPreview(blob)
  }

  private async onShare(): Promise<void> {
    const blob = await getMountedShareManager()?.shareWithSystem()
    if (blob) this.showPreview(blob)
  }

  private showPreview(blob: Blob): void {
    const preview = this.preview
    if (!preview || typeof URL === 'undefined') return
    if (this.previewUrl) URL.revokeObjectURL(this.previewUrl)
    this.previewUrl = URL.createObjectURL(blob)
    preview.src = this.previewUrl
    preview.hidden = false
  }
}
