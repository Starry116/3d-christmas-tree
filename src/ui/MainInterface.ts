/** OWNER: controller. Shell only. No skip button, no perf panel, no watermark. */

export class MainInterface {
  readonly root: HTMLElement
  readonly canvasHost: HTMLElement
  readonly fallback: HTMLElement

  constructor() {
    this.root = document.createElement('div')
    this.root.className = 'shell'
    this.canvasHost = document.createElement('div')
    this.canvasHost.className = 'stage'
    this.fallback = document.createElement('div')
    this.fallback.className = 'webgl-fallback'
    this.fallback.setAttribute('role', 'alert')
    this.root.append(this.canvasHost, this.fallback)
  }

  mount(parent: HTMLElement): void {
    parent.replaceChildren(this.root)
  }

  showFallback(message: string): void {
    this.fallback.textContent = message
    this.fallback.classList.add('is-visible')
  }

  dispose(): void {
    this.root.remove()
  }
}
