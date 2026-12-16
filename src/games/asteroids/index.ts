// Barrel de la app para Asteroids (Fase 2.3): la simulación vive en
// `@tiny-aster/games`; aquí solo se expone la subclase cliente (con registro
// de presentación) bajo el mismo nombre histórico `AsteroidsGame`, más los
// mods visuales/registro que permanecen en la app.
export { AsteroidsGameClient as AsteroidsGame } from "./AsteroidsGameClient";
// Las versiones de la app ganan en las colisiones con el paquete (nombres genéricos de Asteroids).
export { ASTEROIDS_INITIAL_GAME_STATE as INITIAL_GAME_STATE, AsteroidsParticlePool as ParticlePool } from "@tiny-aster/games";
export type {
  AsteroidsGameStateComponent as GameStateComponent,
  AsteroidsInputComponent as InputComponent,
  AsteroidsInputState as InputState,
} from "@tiny-aster/games";
// Las versiones de la app ganan en las colisiones con el paquete (applyVisualMod de mods).
export { applyVisualMod } from "./mods/applyVisualMod";
export type { VisualModGameOptions } from "./mods/applyVisualMod";
export type { AsteroidsVisualModId } from "./mods/types";
export * from "@tiny-aster/games";
export * from "./mods";
