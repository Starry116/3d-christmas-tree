import * as THREE from 'three';

export class RendererManager {
  readonly renderer: THREE.WebGLRenderer;
  private contextLost = false;
  private readonly handleLost: (event: Event) => void;
  private readonly handleRestored: () => void;

  constructor(
    canvas: HTMLCanvasElement,
    antialias: boolean,
    handlers: { onLost: () => void; onRestored: () => void },
  ) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias,
      alpha: false,
      stencil: false,
      depth: true,
      powerPreference: 'default',
      preserveDrawingBuffer: false,
      failIfMajorPerformanceCaveat: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = false;
    this.renderer.setClearColor(0x070b16, 1);
    if (import.meta.env.DEV) this.renderer.debug.checkShaderErrors = true;

    this.handleLost = (event) => {
      event.preventDefault();
      this.contextLost = true;
      handlers.onLost();
    };
    this.handleRestored = () => {
      this.contextLost = false;
      handlers.onRestored();
    };
    canvas.addEventListener('webglcontextlost', this.handleLost);
    canvas.addEventListener('webglcontextrestored', this.handleRestored);
  }

  get lost(): boolean {
    return this.contextLost;
  }

  setExposure(value: number): void {
    this.renderer.toneMappingExposure = value;
  }

  setPixelRatio(pixelRatio: number): void {
    this.renderer.setPixelRatio(pixelRatio);
  }

  setSize(width: number, height: number): void {
    this.renderer.setSize(Math.max(1, width), Math.max(1, height), false);
  }

  setLoop(loop: ((time: number) => void) | null): void {
    this.renderer.setAnimationLoop(loop);
  }

  render(scene: THREE.Scene, camera: THREE.Camera): void {
    this.renderer.render(scene, camera);
  }

  get drawCalls(): number {
    return this.renderer.info.render.calls;
  }

  get triangles(): number {
    return this.renderer.info.render.triangles;
  }

  dispose(): void {
    this.setLoop(null);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('webglcontextlost', this.handleLost);
    canvas.removeEventListener('webglcontextrestored', this.handleRestored);
    this.renderer.dispose();
  }
}
