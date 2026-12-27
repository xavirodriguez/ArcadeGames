import type { World } from "@arcadekernel/core";
import type { ShogunConfig } from "../types/ShogunConfigSchema";
import type {
  MetaStateComponent,
  RoadObstacleComponent,
  ShogunComponentRegistry,
  ShogunEventRegistry,
  ShogunStateComponent,
} from "../types/ShogunTypes";

export interface ShogunTickContext {
  shogun: ShogunStateComponent;
  meta: MetaStateComponent;
  config: ShogunConfig | undefined;
  dt: number;
}

/**
 * Resolves active Shogun singletons and scaled fixed-timestep delta,
 * returning `null` when the game is not initialized or already over.
 */
export function resolveShogunTick(
  world: World<ShogunComponentRegistry, ShogunEventRegistry>,
  deltaTime: number
): ShogunTickContext | null {
  const shogun = world.getSingleton("ShogunState");
  const meta = world.getSingleton("MetaState");
  if (!shogun || !meta || shogun.isGameOver) return null;
  const config = world.getResource<ShogunConfig>("GameConfig");
  const timeScale = Math.max(0.25, Math.min(2, config?.timeScale ?? 1));
  const dt = Math.min(Math.max(0, deltaTime), 0.05) * timeScale;
  return { shogun, meta, config, dt };
}

export interface ShogunObstacleSpec {
  kind: "cart" | "walker" | "merchant";
  laneX: number;
  speed: number;
  halfWidth: number;
  variant: number;
  walkDir: number;
}

/**
 * Deterministically picks a road obstacle spec using world.gameplayRandom.
 * Matches archive `pickObstacleSpec()` roll distribution.
 */
export function pickShogunObstacleSpec(
  world: World<ShogunComponentRegistry, ShogunEventRegistry>
): ShogunObstacleSpec {
  const rng = world.gameplayRandom;
  const roll = rng.nextFloat();
  if (roll < 0.5) {
    const laneChoices = [-0.62, -0.22, 0.22, 0.62];
    const laneX = laneChoices[Math.floor(rng.nextFloat() * laneChoices.length)]!;
    return {
      kind: "cart",
      laneX,
      speed: 950 + rng.nextFloat() * 750,
      halfWidth: 0.25,
      variant: Math.floor(rng.nextFloat() * 4),
      walkDir: 0,
    };
  }
  const kind: "walker" | "merchant" = roll < 0.78 ? "walker" : "merchant";
  const side = rng.nextFloat() < 0.5 ? -1 : 1;
  const laneX = side * (0.48 + rng.nextFloat() * 0.42);
  return {
    kind,
    laneX,
    speed: 260 + rng.nextFloat() * 380,
    halfWidth: 0.14,
    variant: Math.floor(rng.nextFloat() * 4),
    walkDir: -side * (0.35 + rng.nextFloat() * 0.4),
  };
}

export function createRoadObstacleComponent(
  spec: ShogunObstacleSpec,
  z: number
): RoadObstacleComponent {
  return {
    type: "RoadObstacle",
    kind: spec.kind,
    laneX: spec.laneX,
    z,
    speed: spec.speed,
    halfWidth: spec.halfWidth,
    variant: spec.variant,
    passed: false,
    walkDir: spec.walkDir,
  };
}
