import { isTap, pinchFactor, shouldResumeAutoRotate } from './gestures';

export interface TouchBinding {
  onDrag(dx: number, dy: number): void;
  onZoom(factor: number): void;
  onTap(clientX: number, clientY: number): void;
}

interface PointerPoint {
  x: number;
  y: number;
}

export class TouchController {
  private readonly pointers = new Map<number, PointerPoint>();
  private lastX = 0;
  private lastY = 0;
  private lastPinch = 0;
  private moved = 0;
  private downAt = 0;
  private interacting = false;
  private idleMs = 10_000;
  private reducedMotion = false;
  enabled = true;

  private readonly onDown: (event: PointerEvent) => void;
  private readonly onMove: (event: PointerEvent) => void;
  private readonly onUp: (event: PointerEvent) => void;
  private readonly onWheel: (event: WheelEvent) => void;
  private readonly onMenu: (event: Event) => void;

  constructor(
    private readonly element: HTMLElement,
    private readonly binding: TouchBinding,
  ) {
    this.onDown = (event) => this.handleDown(event);
    this.onMove = (event) => this.handleMove(event);
    this.onUp = (event) => this.handleUp(event);
    this.onWheel = (event) => this.handleWheel(event);
    this.onMenu = (event) => event.preventDefault();
    element.addEventListener('pointerdown', this.onDown);
    element.addEventListener('pointermove', this.onMove);
    element.addEventListener('pointerup', this.onUp);
    element.addEventListener('pointercancel', this.onUp);
    element.addEventListener('wheel', this.onWheel, { passive: false });
    element.addEventListener('contextmenu', this.onMenu);
  }

  setReducedMotion(value: boolean): void {
    this.reducedMotion = value;
  }

  get prefersReducedMotion(): boolean {
    return this.reducedMotion;
  }

  notifyActivity(): void {
    this.idleMs = 0;
  }

  tick(dt: number): void {
    if (!this.interacting) this.idleMs += dt * 1000;
  }

  shouldAutoRotate(): boolean {
    return shouldResumeAutoRotate(this.idleMs, this.interacting, this.reducedMotion);
  }

  dispose(): void {
    this.element.removeEventListener('pointerdown', this.onDown);
    this.element.removeEventListener('pointermove', this.onMove);
    this.element.removeEventListener('pointerup', this.onUp);
    this.element.removeEventListener('pointercancel', this.onUp);
    this.element.removeEventListener('wheel', this.onWheel);
    this.element.removeEventListener('contextmenu', this.onMenu);
  }

  private handleDown(event: PointerEvent): void {
    if (!this.enabled || (event.pointerType === 'mouse' && event.button !== 0)) return;
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    try {
      this.element.setPointerCapture(event.pointerId);
    } catch {
      // Capture can fail if the pointer already ended; the gesture still tracks.
    }
    this.interacting = true;
    this.idleMs = 0;
    this.moved = 0;
    this.downAt = performance.now();
    this.lastX = event.clientX;
    this.lastY = event.clientY;
    if (this.pointers.size === 2) this.lastPinch = this.pinchDistance();
  }

  private handleMove(event: PointerEvent): void {
    if (!this.pointers.has(event.pointerId)) return;
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    this.idleMs = 0;
    if (this.pointers.size >= 2) {
      const distance = this.pinchDistance();
      if (this.lastPinch > 0) this.binding.onZoom(pinchFactor(this.lastPinch, distance));
      this.lastPinch = distance;
      this.moved = TAP_BLOCK;
      return;
    }
    const dx = event.clientX - this.lastX;
    const dy = event.clientY - this.lastY;
    this.lastX = event.clientX;
    this.lastY = event.clientY;
    this.moved += Math.hypot(dx, dy);
    if (dx !== 0 || dy !== 0) this.binding.onDrag(dx, dy);
  }

  private handleUp(event: PointerEvent): void {
    if (!this.pointers.has(event.pointerId)) return;
    this.pointers.delete(event.pointerId);
    if (this.pointers.size < 2) this.lastPinch = 0;
    if (this.pointers.size === 0) {
      const duration = performance.now() - this.downAt;
      if (isTap(this.moved, duration)) this.binding.onTap(event.clientX, event.clientY);
      this.interacting = false;
      return;
    }
    const remaining = this.pointers.values().next().value;
    if (remaining) {
      this.lastX = remaining.x;
      this.lastY = remaining.y;
    }
  }

  private handleWheel(event: WheelEvent): void {
    if (!this.enabled) return;
    event.preventDefault();
    this.idleMs = 0;
    this.binding.onZoom(Math.exp(event.deltaY * 0.0011));
  }

  private pinchDistance(): number {
    const points = [...this.pointers.values()];
    if (points.length < 2) return 0;
    return Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
  }
}

const TAP_BLOCK = 10_000;
