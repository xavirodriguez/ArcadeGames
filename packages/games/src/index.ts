/**
 * @tiny-aster/games — Capa de simulación pura de los minijuegos arcade.
 *
 * ADR-015 (Paso 2.3): contiene las clases `*Game`, systems, types y factories
 * de cada juego, sin presentación (rendering/presentation se queda en la app).
 * Lo consumen la app Expo (vía pantallas/subclases cliente) y el servidor headless.
 *
 * Población incremental: shared (missions/story/blueprints) + space-invaders
 * (piloto) hechos; geometrywars y asteroids pendientes (ver ADR-015).
 */
export * from "./space-invaders/index";
