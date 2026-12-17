import type { HudStats } from '../core/types';
import { BLESSING_LINES, BlessingCard } from './BlessingCard';
import { ShareManager } from './ShareManager';

const TREE_ICON = `
<svg class="tree-icon" viewBox="0 0 80 96" aria-hidden="true">
  <polygon points="40,6 52,28 46,28 62,50 48,50 70,74 46,74 46,90 34,90 34,74 10,74 32,50 18,50 34,28 28,28" fill="#14663c" stroke="#e7c98a" stroke-width="2" stroke-linejoin="round"/>
  <polygon points="40,2 45,14 40,11 35,14" fill="#f0d48a"/>
</svg>`;

export class MainInterface {
  readonly stage: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  private readonly bottom: HTMLElement;
  private readonly fallback: HTMLElement;
  private readonly fallbackMessage: HTMLElement;
  private readonly cardLayer: HTMLElement;
  private readonly cardDialog: HTMLElement;
  private readonly previewLayer: HTMLElement;
  private readonly previewImage: HTMLImageElement;
  private readonly previewText: HTMLElement;
  private readonly toastEl: HTMLElement;
  private readonly noticeEl: HTMLElement;
  private readonly flashEl: HTMLElement;
  private readonly hudEl: HTMLElement | null;
  private readonly blessing = new BlessingCard();
  private readonly share: ShareManager;
  private openHandler: () => void = () => {};
  private closeHandler: () => void = () => {};
  private previewUrl: string | null = null;
  private toastTimer = 0;
  private hideTimer = 0;

  constructor(root: HTMLElement) {
    root.innerHTML = `
      <div id="stage" class="stage" data-tree-yaw="0">
        <canvas id="scene" aria-hidden="true"></canvas>
        <div class="vignette" aria-hidden="true"></div>
        <div class="flash" data-testid="flash" aria-hidden="true"></div>
        <header class="masthead">
          <h1>
            <span class="en">MERRY CHRISTMAS</span>
            <span class="zh">星光圣诞</span>
          </h1>
          <p class="sr-only">一棵可旋转、可缩放的三维粒子圣诞树。轻触礼物或使用开启礼物按钮，查看圣诞祝福。</p>
        </header>
        <div class="fallback" data-testid="fallback" hidden>
          <p data-testid="fallback-message"></p>
        </div>
        <div class="bottom">
          <button class="open-gift" type="button" data-testid="open-gift">开启礼物</button>
          <p class="hint">轻触礼物，开启一份圣诞祝福</p>
        </div>
        <div class="card-layer" hidden>
          <article class="card" role="dialog" aria-modal="true" aria-labelledby="card-title" tabindex="-1" data-testid="blessing-card">
            <p class="card-kicker" id="card-title">MERRY CHRISTMAS</p>
            ${TREE_ICON}
            <div class="poem">
              ${BLESSING_LINES.map((line) => `<p>${line}</p>`).join('')}
            </div>
            <div class="actions">
              <button type="button" class="primary" data-testid="save-card">保存图片</button>
              <button type="button" data-testid="share-card">分享祝福</button>
              <button type="button" data-testid="close-card">关闭</button>
            </div>
          </article>
        </div>
        <div class="preview-layer" data-testid="share-preview" hidden>
          <div class="preview-card" role="dialog" aria-modal="true" aria-labelledby="preview-title">
            <h2 id="preview-title">保存这份祝福</h2>
            <img data-testid="card-preview-img" alt="圣诞祝福卡片预览" />
            <p data-testid="preview-message"></p>
            <button type="button" data-testid="close-preview">知道了</button>
          </div>
        </div>
        <p class="toast" data-testid="toast" hidden></p>
        <p class="notice" data-testid="notice" hidden></p>
      </div>
    `;

    const stage = root.querySelector('#stage');
    const canvas = root.querySelector('#scene');
    const bottom = root.querySelector('.bottom');
    const fallback = root.querySelector('.fallback');
    const fallbackMessage = root.querySelector('[data-testid="fallback-message"]');
    const cardLayer = root.querySelector('.card-layer');
    const cardDialog = root.querySelector('[data-testid="blessing-card"]');
    const previewLayer = root.querySelector('.preview-layer');
    const previewImage = root.querySelector('[data-testid="card-preview-img"]');
    const previewText = root.querySelector('[data-testid="preview-message"]');
    const toastEl = root.querySelector('.toast');
    const noticeEl = root.querySelector('.notice');
    const flashEl = root.querySelector('.flash');
    if (
      !(stage instanceof HTMLElement) ||
      !(canvas instanceof HTMLCanvasElement) ||
      !(bottom instanceof HTMLElement) ||
      !(fallback instanceof HTMLElement) ||
      !(fallbackMessage instanceof HTMLElement) ||
      !(cardLayer instanceof HTMLElement) ||
      !(cardDialog instanceof HTMLElement) ||
      !(previewLayer instanceof HTMLElement) ||
      !(previewImage instanceof HTMLImageElement) ||
      !(previewText instanceof HTMLElement) ||
      !(toastEl instanceof HTMLElement) ||
      !(noticeEl instanceof HTMLElement) ||
      !(flashEl instanceof HTMLElement)
    ) {
      throw new Error('界面初始化失败');
    }

    this.stage = stage;
    this.canvas = canvas;
    this.bottom = bottom;
    this.fallback = fallback;
    this.fallbackMessage = fallbackMessage;
    this.cardLayer = cardLayer;
    this.cardDialog = cardDialog;
    this.previewLayer = previewLayer;
    this.previewImage = previewImage;
    this.previewText = previewText;
    this.toastEl = toastEl;
    this.noticeEl = noticeEl;
    this.flashEl = flashEl;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.stage.classList.add('reduce-motion');
    }

    this.share = new ShareManager({
      showPreview: (url, message) => this.showPreview(url, message),
      toast: (message) => this.toast(message),
    });

    this.hudEl = import.meta.env.DEV ? this.mountHud() : null;
    this.bind();
  }

  get isCardOpen(): boolean {
    return !this.cardLayer.hidden;
  }

  onOpenGift(handler: () => void): void {
    this.openHandler = handler;
  }

  onCloseCard(handler: () => void): void {
    this.closeHandler = handler;
  }

  requestClose(): void {
    this.closeHandler();
  }

  setYaw(yaw: number): void {
    this.stage.dataset.treeYaw = yaw.toFixed(3);
  }

  setFlash(amount: number): void {
    this.flashEl.style.opacity = String(Math.min(0.7, Math.max(0, amount)));
  }

  showFallback(message: string): void {
    this.canvas.hidden = true;
    this.fallback.hidden = false;
    this.fallbackMessage.textContent = message;
  }

  showNotice(message: string): void {
    this.noticeEl.hidden = false;
    this.noticeEl.textContent = message;
  }

  hideNotice(): void {
    this.noticeEl.hidden = true;
  }

  showCard(): void {
    window.clearTimeout(this.hideTimer);
    this.bottom.hidden = true;
    this.cardLayer.hidden = false;
    window.requestAnimationFrame(() => this.cardLayer.classList.add('is-open'));
    this.cardDialog.focus();
  }

  hideCard(): void {
    this.cardLayer.classList.remove('is-open');
    this.bottom.hidden = false;
    const finish = () => {
      this.cardLayer.hidden = true;
    };
    if (this.stage.classList.contains('reduce-motion')) finish();
    else this.hideTimer = window.setTimeout(finish, 280);
  }

  updateHud(stats: HudStats): void {
    if (!this.hudEl) return;
    const cells = this.hudEl.querySelectorAll('b');
    const values = [
      stats.fps.toFixed(0),
      `${stats.frameTime.toFixed(1)} ms`,
      stats.tierLabel,
      String(stats.particles),
      stats.dpr.toFixed(2),
      String(stats.drawCalls),
      String(stats.triangles),
    ];
    cells.forEach((cell, index) => {
      cell.textContent = values[index] ?? '';
    });
  }

  private bind(): void {
    this.stage.querySelector('[data-testid="open-gift"]')?.addEventListener('click', () => this.openHandler());
    this.stage.querySelector('[data-testid="close-card"]')?.addEventListener('click', () => this.requestClose());
    this.stage.querySelector('[data-testid="save-card"]')?.addEventListener('click', () => {
      void this.blessing.rasterize().then((canvas) => this.share.save(canvas));
    });
    this.stage.querySelector('[data-testid="share-card"]')?.addEventListener('click', () => {
      void this.blessing.rasterize().then((canvas) => this.share.share(canvas));
    });
    this.stage.querySelector('[data-testid="close-preview"]')?.addEventListener('click', () => this.hidePreview());
    this.cardLayer.addEventListener('keydown', (event) => this.trapFocus(event));
  }

  private trapFocus(event: KeyboardEvent): void {
    if (event.key !== 'Tab') return;
    const items = [...this.cardLayer.querySelectorAll<HTMLButtonElement>('button')];
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  private showPreview(url: string, message: string): void {
    if (this.previewUrl) URL.revokeObjectURL(this.previewUrl);
    this.previewUrl = url;
    this.previewImage.src = url;
    this.previewText.textContent = message;
    this.previewLayer.hidden = false;
  }

  private hidePreview(): void {
    this.previewLayer.hidden = true;
    this.previewImage.removeAttribute('src');
    if (this.previewUrl) URL.revokeObjectURL(this.previewUrl);
    this.previewUrl = null;
  }

  private toast(message: string): void {
    this.toastEl.hidden = false;
    this.toastEl.textContent = message;
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.hidden = true;
    }, 3200);
  }

  private mountHud(): HTMLElement {
    const hud = document.createElement('aside');
    hud.className = 'perf';
    hud.dataset.testid = 'perf-hud';
    hud.innerHTML = `
      <div>FPS <b>--</b></div>
      <div>Frame Time <b>--</b></div>
      <div>当前性能档位 <b>--</b></div>
      <div>当前粒子数量 <b>--</b></div>
      <div>当前渲染倍率 <b>--</b></div>
      <div>Draw Calls <b>--</b></div>
      <div>Triangle Count <b>--</b></div>
    `;
    this.stage.appendChild(hud);
    return hud;
  }
}
