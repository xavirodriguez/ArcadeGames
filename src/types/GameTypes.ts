import { Entity, WorldSnapshot, IEntityPool } from "@arcadekernel/core";

export type { Entity, WorldSnapshot, IEntityPool };

/**
 * Hub for re-exporting types for backward compatibility and centralized access.
 * Note: Game-specific types are increasingly located in their respective game folders.
 */

// Re-export Asteroids types for backward compatibility from local games directory
export { ASTEROIDS_INITIAL_GAME_STATE as INITIAL_GAME_STATE } from "@arcadekernel/games";
export type { AsteroidsGameStateComponent as GameStateComponent, AsteroidsInputState as InputState, ShipComponent, BulletComponent, UfoComponent, AsteroidsInputComponent as InputComponent } from "@arcadekernel/games";
