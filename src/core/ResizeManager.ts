/** OWNER: controller. */

export class ResizeManager {
  private observer: ResizeObserver | null = null
  private readonly onWindow = (): void => {
    this.onResize()
  }

  constructor(
    private readonly host: HTMLElement,
    private readonly onResize: () => void,
  ) {}

  mount(): void {
    if (typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(() => {
        this.onResize()
      })
      this.observer.observe(this.host)
    }
    window.addEventListener('resize', this.onWindow)
  }

  dispose(): void {
    this.observer?.disconnect()
    this.observer = null
    window.removeEventListener('resize', this.onWindow)
  }
}
