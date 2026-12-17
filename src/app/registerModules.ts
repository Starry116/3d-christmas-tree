/** OWNER: controller. Registers modules. Does not implement their effects. */

import { AuroraBackground } from '../effects/AuroraBackground'
import { CometTrails } from '../effects/CometTrails'
import { ConvergenceFlash } from '../effects/ConvergenceFlash'
import { Fireworks } from '../effects/Fireworks'
import { GiftExplosion } from '../effects/GiftExplosion'
import { SnowParticles } from '../effects/SnowParticles'
import { StarField } from '../effects/StarField'
import { StarburstParticles } from '../effects/StarburstParticles'
import { RaycastController } from '../interaction/RaycastController'
import { TouchController } from '../interaction/TouchController'
import { GiftBox } from '../objects/GiftBox'
import { Ornaments } from '../objects/Ornaments'
import { ParticleTree } from '../objects/ParticleTree'
import { SpiralRibbon } from '../objects/SpiralRibbon'
import { TreeStar } from '../objects/TreeStar'
import { DeviceDetector } from '../performance/DeviceDetector'
import { PerformanceManager } from '../performance/PerformanceManager'
import { PerformanceOverlay } from '../performance/PerformanceOverlay'
import type { VisualModule } from '../types/modules'
import { BlessingCard } from '../ui/BlessingCard'
import { GreetingTypography } from '../ui/GreetingTypography'
import { ShareManager } from '../ui/ShareManager'

export function registerModules(): VisualModule[] {
  return [
    new ParticleTree(),
    new TreeStar(),
    new SpiralRibbon(),
    new Ornaments(),
    new AuroraBackground(),
    new StarField(),
    new CometTrails(),
    new ConvergenceFlash(),
    new StarburstParticles(),
    new SnowParticles(),
    new Fireworks(),
    new GiftBox(),
    new GiftExplosion(),
    new TouchController(),
    new RaycastController(),
    new GreetingTypography(),
    new BlessingCard(),
    new ShareManager(),
    new DeviceDetector(),
    new PerformanceManager(),
    new PerformanceOverlay(),
  ]
}
