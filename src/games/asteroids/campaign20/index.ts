// Migración de la campaña combinatoria de 20 escenarios desde
// arcade-esteroids (espejo canónico @ 856e8f8 / archive-db3134d, ADR-022, ADR-023).
// Simulación pura + presentación Canvas2D MVP (Skia diferido).
export {
  AsteroidsCampaignGame,
  ASTEROIDS_CAMPAIGN_CONFIG,
  ASTEROIDS_CAMPAIGN_SCENARIOS,
  ASTEROIDS_INPUT_BITS,
  type AsteroidsCampaignGameOptions,
} from "./AsteroidsCampaignGame";
export { registerAsteroidsCampaignVisuals } from "./rendering/AsteroidsCanvasVisuals";
export { ASTEROIDS_BIOMES, ASTEROIDS_TOKENS, type BiomePalette } from "./presentation/AsteroidsVisualTokens";
export { ASTEROIDS_LAYERS, spawnBullet, unitFromSeed } from "./EntityFactory";
export * from "./scenarioMath";
export * from "./types/components";
export * from "./types/config";
export * from "./types/events";
export * from "./types/state";
