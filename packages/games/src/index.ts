/**
 * @arcadekernel/games — Capa de simulación pura de los minijuegos arcade.
 *
 * ADR-015 (Paso 2.3): contiene las clases `*Game`, systems, types y factories
 * de cada juego, sin presentación (rendering/presentation se queda en la app).
 * Lo consumen la app Expo (vía pantallas/subclases cliente) y el servidor headless.
 *
 * Población incremental: shared (missions/story/blueprints) + space-invaders
 * (piloto) hechos; geometrywars y asteroids pendientes (ver ADR-015).
 */
export * from "./space-invaders/index";
export * from "./geometrywars/index";
export * from "./asteroids/index";
// Desambiguación: varios juegos exportan los mismos nombres genéricos.
export type { PlayerComponent } from "./space-invaders/types/SpaceInvadersTypes";
export type { PlayerComponent as GeometryWarsPlayerComponent } from "./geometrywars/types/GeometryWarsRegistry";
export { INITIAL_GAME_STATE, ParticlePool, classicGameplayMod } from "./space-invaders/index";
export type { GameStateComponent, InputComponent, InputState } from "./space-invaders/index";
export {
  INITIAL_GAME_STATE as ASTEROIDS_INITIAL_GAME_STATE,
  ParticlePool as AsteroidsParticlePool,
  classicGameplayMod as asteroidsClassicGameplayMod,
} from "./asteroids/index";
export type {
  GameStateComponent as AsteroidsGameStateComponent,
  InputComponent as AsteroidsInputComponent,
  InputState as AsteroidsInputState,
} from "./asteroids/index";
