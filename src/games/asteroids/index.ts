// Barrel de la app para Asteroids (Fase 2.3): la simulación vive en
// `@arcadekernel/games`; aquí solo se expone la subclase cliente (con registro
// de presentación) bajo el mismo nombre histórico `AsteroidsGame`, más los
// mods visuales/registro que permanecen en la app.
export { AsteroidsGameClient as AsteroidsGame } from "./AsteroidsGameClient";
// Las versiones de la app ganan en las colisiones con el paquete (nombres genéricos de Asteroids).
export { ASTEROIDS_INITIAL_GAME_STATE as INITIAL_GAME_STATE, AsteroidsParticlePool as ParticlePool } from "@arcadekernel/games";
export type {
  AsteroidsGameStateComponent as GameStateComponent,
  AsteroidsInputComponent as InputComponent,
  AsteroidsInputState as InputState,
} from "@arcadekernel/games";
// Las versiones de la app ganan en las colisiones con el paquete (applyVisualMod de mods).
export { applyVisualMod } from "./mods/applyVisualMod";
export type { VisualModGameOptions } from "./mods/applyVisualMod";
export type { AsteroidsVisualModId } from "./mods/types";
export * from "@arcadekernel/games";
export * from "./mods";
