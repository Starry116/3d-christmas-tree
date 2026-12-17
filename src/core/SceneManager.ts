import * as THREE from 'three';
import skyFrag from '../shaders/sky.frag?raw';
import skyVert from '../shaders/sky.vert?raw';
import { GiftExplosion } from '../effects/GiftExplosion';
import { GlowEffect } from '../effects/GlowEffect';
import { SnowParticles } from '../effects/SnowParticles';
import { StarField } from '../effects/StarField';
import { AnimationController } from '../interaction/AnimationController';
import { AUTO_YAW_SPEED } from '../interaction/gestures';
import { RaycastController } from '../interaction/RaycastController';
import { TouchController } from '../interaction/TouchController';
import { GiftBox } from '../objects/GiftBox';
import { GoldenParticles } from '../objects/GoldenParticles';
import { generateGolden, generateOrnaments, generateSnow, generateStars, generateTree } from '../objects/layout';
import { Ornaments } from '../objects/Ornaments';
import { ParticleTree } from '../objects/ParticleTree';
import { TreeStar } from '../objects/TreeStar';
import type { MainInterface } from '../ui/MainInterface';
import { CameraManager } from './CameraManager';
import { estimateInitialTier, readDeviceProfile } from './DeviceDetector';
import { clampFrameDelta, defaultIndexForTier, PerformanceManager, QUALITY_LADDER, tierLabel } from './PerformanceManager';
import { RendererManager } from './RendererManager';
import type { QualityLevel } from './types';

export class SceneManager {
  private readonly cameras = new CameraManager();
  private readonly animation = new AnimationController();
  private readonly raycaster: RaycastController;
  private readonly touch: TouchController;
  private readonly rendererManager: RendererManager;
  private readonly performance: PerformanceManager;
  private readonly scene = new THREE.Scene();
  private readonly treeGroup = new THREE.Group();
  private readonly tree: ParticleTree;
  private readonly golden: GoldenParticles;
  private readonly snow: SnowParticles;
  private readonly stars: StarField;
  private readonly ornaments: Ornaments;
  private readonly star: TreeStar;
  private readonly gift: GiftBox;
  private readonly glow: GlowEffect;
  private readonly explosion: GiftExplosion;
  private readonly sky: THREE.Mesh;
  private readonly starWorld = new THREE.Vector3();
  private readonly burstWorld = new THREE.Vector3();
  private readonly motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  private motion = 1;
  private pixelRatio = 1;
  private treeYaw = 0;
  private elapsed = 0;
  private lastTime = -1;
  private hudAccum = 0;
  private yawAccum = 0;
  private disposed = false;

  constructor(private readonly ui: MainInterface) {
    const profile = readDeviceProfile();
    const tier = estimateInitialTier(profile);
    this.performance = new PerformanceManager(defaultIndexForTier(tier));
    const initial = this.performance.level;
    const antialias = initial.antialias && !profile.coarsePointer && !profile.isSoftware;
    this.rendererManager = new RendererManager(ui.canvas, antialias, {
      onLost: () => {
        this.rendererManager.setLoop(null);
        this.ui.showNotice('画面恢复中…');
      },
      onRestored: () => {
        this.lastTime = -1;
        this.resize();
        this.ui.hideNotice();
        if (!document.hidden) this.rendererManager.setLoop(this.loop);
      },
    });

    const max = QUALITY_LADDER[QUALITY_LADDER.length - 1];
    this.tree = new ParticleTree(generateTree(max.tree));
    this.golden = new GoldenParticles(generateGolden(max.golden));
    this.snow = new SnowParticles(generateSnow(max.snow));
    this.stars = new StarField(generateStars(max.stars));
    this.ornaments = new Ornaments(generateOrnaments(max.ornaments));
    this.star = new TreeStar();
    this.gift = new GiftBox();
    this.glow = new GlowEffect();
    this.explosion = new GiftExplosion(max.burst);
    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(80, 32, 24),
      new THREE.ShaderMaterial({
        uniforms: {},
        vertexShader: skyVert,
        fragmentShader: skyFrag,
        side: THREE.BackSide,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;

    this.scene.add(new THREE.HemisphereLight(0xc5d4ff, 0x1c2a1a, 0.9));
    const key = new THREE.DirectionalLight(0xfff0d2, 1.45);
    key.position.set(-2.4, 6.8, 5.2);
    const fill = new THREE.DirectionalLight(0x8fb4ff, 0.38);
    fill.position.set(4.2, 2.2, -3);
    this.scene.add(key, fill);

    this.treeGroup.add(this.tree.points, this.golden.points, this.ornaments.gold, this.ornaments.green, this.star.group);
    this.scene.add(this.sky, this.stars.points, this.snow.points, this.treeGroup, this.gift.group, this.glow.group, this.explosion.points);

    this.raycaster = new RaycastController(this.cameras.camera);
    this.touch = new TouchController(ui.canvas, {
      onDrag: (_dx, dy) => {
        this.treeYaw -= _dx * 0.0058;
        this.cameras.drag(dy);
      },
      onZoom: (factor) => this.cameras.zoomBy(factor),
      onTap: (x, y) => {
        this.gift.group.updateWorldMatrix(true, true);
        if (this.raycaster.hitsGift(this.ui.canvas, x, y, this.gift.hit)) this.openGift();
      },
    });
    this.motion = this.motionQuery.matches ? 0 : 1;
    this.touch.setReducedMotion(this.motionQuery.matches);
    this.motionQuery.addEventListener('change', this.onMotionChange);
    window.addEventListener('resize', this.resize);
    window.visualViewport?.addEventListener('resize', this.resize);
    document.addEventListener('visibilitychange', this.onVisibility);
    window.addEventListener('keydown', this.onKey);
    this.applyQuality(initial);
    this.resize();
    this.rendererManager.setLoop(this.loop);
  }

  openGift(): void {
    if (this.ui.isCardOpen) return;
    this.animation.open();
  }

  closeCard(): void {
    this.animation.close();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.rendererManager.setLoop(null);
    this.motionQuery.removeEventListener('change', this.onMotionChange);
    window.removeEventListener('resize', this.resize);
    window.visualViewport?.removeEventListener('resize', this.resize);
    document.removeEventListener('visibilitychange', this.onVisibility);
    window.removeEventListener('keydown', this.onKey);
    this.touch.dispose();
    this.tree.dispose();
    this.golden.dispose();
    this.snow.dispose();
    this.stars.dispose();
    this.ornaments.dispose();
    this.star.dispose();
    this.gift.dispose();
    this.glow.dispose();
    this.explosion.dispose();
    this.sky.geometry.dispose();
    (this.sky.material as THREE.Material).dispose();
    this.rendererManager.dispose();
  }

  private applyQuality(level: QualityLevel): void {
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, level.maxDpr);
    this.rendererManager.setPixelRatio(this.pixelRatio);
    this.tree.setCount(level.tree);
    this.golden.setCount(level.golden);
    this.snow.setCount(level.snow);
    this.stars.setCount(level.stars);
    this.ornaments.setCount(level.ornaments);
    this.explosion.setCount(level.burst);
    this.glow.setLevel(level.glow);
    const ratio = this.rendererManager.renderer.getPixelRatio();
    this.tree.setPixelRatio(ratio);
    this.golden.setPixelRatio(ratio);
    this.snow.setPixelRatio(ratio);
    this.stars.setPixelRatio(ratio);
    this.explosion.setPixelRatio(ratio);
    this.resize();
  }

  private readonly resize = (): void => {
    const width = this.ui.stage.clientWidth || window.innerWidth;
    const height = this.ui.stage.clientHeight || window.innerHeight;
    this.rendererManager.setSize(width, height);
    this.cameras.setAspect(width / Math.max(1, height));
  };

  private readonly onVisibility = (): void => {
    if (document.hidden) {
      this.rendererManager.setLoop(null);
      return;
    }
    if (!this.rendererManager.lost) {
      this.lastTime = -1;
      this.rendererManager.setLoop(this.loop);
    }
  };

  private readonly onMotionChange = (): void => {
    this.motion = this.motionQuery.matches ? 0 : 1;
    this.touch.setReducedMotion(this.motionQuery.matches);
    this.ui.stage.classList.toggle('reduce-motion', this.motionQuery.matches);
  };

  private readonly onKey = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' && this.ui.isCardOpen) {
      event.preventDefault();
      this.ui.requestClose();
      return;
    }
    if (this.ui.isCardOpen) return;
    if (event.key === 'ArrowLeft') this.turn(0.08, event);
    else if (event.key === 'ArrowRight') this.turn(-0.08, event);
    else if (event.key === 'ArrowUp') this.pitch(0.04, event);
    else if (event.key === 'ArrowDown') this.pitch(-0.04, event);
    else if (event.key === '+' || event.key === '=') this.zoom(0.94, event);
    else if (event.key === '-' || event.key === '_') this.zoom(1.06, event);
  };

  private turn(delta: number, event: KeyboardEvent): void {
    this.treeYaw += delta;
    this.touch.notifyActivity();
    event.preventDefault();
  }

  private pitch(delta: number, event: KeyboardEvent): void {
    this.cameras.nudgePitch(delta);
    this.touch.notifyActivity();
    event.preventDefault();
  }

  private zoom(factor: number, event: KeyboardEvent): void {
    this.cameras.zoomBy(factor);
    this.touch.notifyActivity();
    event.preventDefault();
  }

  private readonly loop = (time: number): void => {
    if (this.rendererManager.lost) return;
    const rawMs = this.lastTime < 0 ? 16.7 : time - this.lastTime;
    this.lastTime = time;
    const dt = clampFrameDelta(rawMs / 1000);
    this.elapsed += dt;
    this.performance.record(Math.min(Math.max(rawMs, 0), 100));
    const decision = this.performance.evaluate(time);
    if (decision.changed) this.applyQuality(decision.level);

    this.touch.tick(dt);
    if (this.touch.shouldAutoRotate()) this.treeYaw += dt * AUTO_YAW_SPEED;
    this.treeGroup.rotation.y = this.treeYaw;
    this.cameras.update();

    const frame = this.animation.update(dt);
    this.gift.apply(frame);
    this.rendererManager.setExposure(frame.exposure);
    this.ui.setFlash((Math.max(0, frame.exposure - 1) / 0.16) * 0.7);
    if (frame.burstEdge) this.explosion.trigger(this.elapsed, this.gift.burstOrigin(this.burstWorld));
    if (frame.cardEdge) this.ui.showCard();

    this.tree.setTime(this.elapsed);
    this.tree.setMotion(this.motion);
    this.golden.setTime(this.elapsed);
    this.golden.setMotion(this.motion);
    this.snow.setTime(this.elapsed);
    this.snow.setMotion(this.motion);
    this.stars.setTime(this.elapsed);
    this.stars.setMotion(this.motion);
    this.star.update(dt, this.motion);
    this.ornaments.update(this.elapsed, this.motion);
    this.explosion.setTime(this.elapsed);
    this.sky.position.copy(this.cameras.camera.position);
    this.glow.update(this.star.getWorldPosition(this.starWorld), this.cameras.camera);
    this.rendererManager.render(this.scene, this.cameras.camera);

    this.hudAccum += dt;
    if (this.hudAccum >= 0.25) {
      this.hudAccum = 0;
      const sample = this.performance.sample();
      const level = this.performance.level;
      this.ui.updateHud({
        fps: sample.fps,
        frameTime: sample.frameTime,
        tierLabel: tierLabel(level),
        particles: level.tree + level.golden + level.snow + level.stars + level.ornaments,
        dpr: this.pixelRatio,
        drawCalls: this.rendererManager.drawCalls,
        triangles: this.rendererManager.triangles,
      });
    }

    this.yawAccum += dt;
    if (this.yawAccum >= 0.45) {
      this.yawAccum = 0;
      this.ui.setYaw(this.treeYaw);
    }
  };
}
