// Migración de la campaña combinatoria de 20 escenarios desde
// arcade-esteroids (espejo canónico @ 856e8f8, ADR-022).
// Capa de simulación pura sobre @tiny-aster/core + @tiny-aster/gameplay-kit:
// sin dependencias de render, React ni plataforma.
export {
  AsteroidsCampaignGame,
  ASTEROIDS_INPUT_BITS,
  type AsteroidsCampaignGameOptions,
} from "./AsteroidsCampaignGame";
export { ASTEROIDS_LAYERS, spawnBullet, unitFromSeed } from "./EntityFactory";
export * from "./scenarioMath";
export * from "./types/components";
export * from "./types/config";
export * from "./types/events";
export * from "./types/state";
