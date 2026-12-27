// Simulación Asteroids (paquete @arcadekernel/games, ADR-015 / Paso 2.3).
export { AsteroidsGame } from "./AsteroidsGame";
export { AsteroidsDefinition } from "./AsteroidsDefinition";
export * from "./AsteroidsNullGame";
export * from "./AsteroidsMissions";
export * from "./EntityFactory";
export * from "./EntityPool";
export * from "./PlayerIdentity";
export * from "./components/AsteroidsComponents";
export * from "./economy/UpgradeApplier";
export * from "./economy/UpgradeCatalog";
export * from "./scenes/AsteroidsStoryScene";
export * from "./story/EscapeRouteEncounter";
export * from "./story/KeplerEncounters";
export * from "./story/KeplersGhostGraph";
export * from "./story/StoryBeats";
export * from "./types/AsteroidRegistry";
export * from "./types/AsteroidTypes";
export * from "./types/AsteroidConfigSchema";
export * from "./types/AsteroidsGameOptions";
export * from "./types/EconomyTypes";
export * from "./types/GameInterfaces";
export * from "./systems/AsteroidCollisionSystem";
export * from "./systems/AsteroidGameStateSystem";
export * from "./systems/AsteroidInputSystem";
export * from "./systems/HumanInputSystem";
export * from "./systems/MagneticCollectionSystem";
export * from "./systems/ResourceCollectionSystem";
export * from "./systems/SafeSpawn";
export * from "./mods/types";
export * from "./mods/applyVisualMod";
export * from "./mods/builtinThemeModules";
export * from "./mods/gameplayRegistry";
export * from "./mods/classic/ClassicGameplayMod";
export * from "./mods/iceberg/IcebergGameplayMod";
export * from "./mods/iceberg/IcebergGeometry";
export * from "./mods/iceberg/IcebergFracture";
export * from "./mods/iceberg/IcebergPalette";
export * from "./levels/sectorCatalog";
export * from "./types/SectorTypes";
export {
  SectorProgressSystem,
  readSectorProgress,
} from "./systems/SectorProgressSystem";
export { AsteroidsArcadeAdapter } from "./story/EscapeRouteEncounter";
