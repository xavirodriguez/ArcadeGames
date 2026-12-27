/**
 * JuiceOrchestrator (app): subclase cliente de `JuiceSpawner` (gameplay-kit).
 *
 * El núcleo (catálogo, hit-stop, shake, spawn de entidades ECS) vive en
 * `@arcadekernel/gameplay-kit` para que la simulación de los juegos pueda
 * usarlo en servidor headless. Esta subclase añade lo propio de presentación:
 * resolución de descriptores VFX (`spawnEffect`) vía VFXEffectIR, el perfil
 * visual activo desde el tema del mundo y el `VFXWorldState` completo.
 */
import { JuiceSpawner } from "@arcadekernel/gameplay-kit";
import type { VFXVisualProfileId } from "@arcadekernel/gameplay-kit";
import {
  resolveActiveVFXProfileId,
  resolveVFXPlacement,
  resolveVFXSemanticColor,
  VFX_VISUAL_PROFILES,
  type VFXEffectDescriptor,
} from "./VFXEffectIR";
import { getVFXState, type VFXWorldState } from "./SharedVFXInternal";
import { spawnLayeredExplosion as spawnVisualLayeredExplosion } from "../../space-invaders/rendering/ExplosionParticlePool";

export {
  JUICE_CATALOG,
} from "@arcadekernel/gameplay-kit";
export type {
  BaseJuiceOptions,
  JuiceSpawnOptions,
  JuiceProfile,
  SupportedGameId,
  GameJuiceEventMap,
  JuiceEventContext,
  JuiceWorldState,
  VFXFamily,
  SharedVFXPrimitiveName,
} from "@arcadekernel/gameplay-kit";

export class JuiceOrchestrator<
  TComponents extends import("@arcadekernel/core").CoreComponentRegistry = import("@arcadekernel/core").CoreComponentRegistry
> extends JuiceSpawner<TComponents> {
  public override spawnVisualExplosion(x: number, y: number, color: string, intensity = 1.0): void {
    spawnVisualLayeredExplosion(x, y, color, intensity);
  }

  protected override resolveProfileId(): VFXVisualProfileId | undefined {
    return resolveActiveVFXProfileId(this.world);
  }

  /**
   * Dispatches a typed semantic effect through the existing Juice/ECS lifecycle.
   * The descriptor adds meaning and profile resolution; spawn remains the sole
   * entity, TTL, rollback and presentation-side-effect boundary.
   */
  public spawnEffect(descriptor: VFXEffectDescriptor): number | null {
    const profile = VFX_VISUAL_PROFILES[descriptor.profile];
    return this.spawn(descriptor.primitive, {
      ...resolveVFXPlacement(descriptor),
      tint: resolveVFXSemanticColor(profile, descriptor.family),
      profile: descriptor.profile,
      family: descriptor.family
    });
  }

  public override getState(): VFXWorldState {
    return getVFXState(this.world);
  }

  /**
   * Escribe en AMBOS stores: el WeakMap de `JuiceSpawner` (gameplay-kit), que es
   * el que lee `spawnInternal`, y el `VFXWorldState` de la capa de presentación
   * (SharedVFXInternal), que leen los efectos de dibujo.
   */
  public override setJuiceLevel(level: number, lowStimulationMode = false): void {
    super.setJuiceLevel(level, lowStimulationMode);
    const state = getVFXState(this.world);
    state.juiceLevel = Math.max(0, Math.min(1.5, level));
    state.lowStimulationMode = lowStimulationMode || level === 0;
  }
}
