export * from "./combat";
export * from "./belt";
export * from "./spawn";
export * from "./spawn/EntityBlueprintSchema";
export * from "./spawn/BlueprintInterpreter";
export * from "./arcade";
export * from "./types/CollisionLayers";
export * from "./pooling/ProjectilePoolConfig";
export * from "./combat/systems/ContactDamageUtils";
export { computeChainDetonations } from "./combat/chainExplosion";
export type { ChainBlast, ChainExplosionTarget } from "./combat/chainExplosion";
export {
  computeGravityForce,
  computeMagnetForce,
  computeCurrentForce,
  reflectVelocity,
  computeLeadAngle,
  computeDtScaleAt,
  isPointShelteredFromSolar,
  computeScenarioStars,
} from "./physics/fieldMath";
export type { Vec2, FieldZone, ShelterObstacle } from "./physics/fieldMath";
export {
  intersectSegmentRectT,
  raycastObstacles,
  hasLineOfSight,
  pointToSegmentDistSq,
  pointToSegmentDist,
  resolveCircleRect,
  rotateVector2D,
  isWithinDirectionalArc,
  computeBallisticHeight,
} from "./physics/geometry2d";
export type {
  Rect2D,
  Circle2D,
  RayRectHit2D,
  CircleRectResolution,
} from "./physics/geometry2d";
export {
  appendVoronoiCrater,
  appendVoronoiShards,
  computeVoronoiCells,
  createVoronoiCrater,
  createVoronoiShards,
} from "./juice/voronoi2d";
export type {
  VoronoiFXBudget,
  VoronoiRandomSource,
  VoronoiCell,
  VoronoiShard,
} from "./juice/voronoi2d";
export * from "./story/BaseMiniGameEncounter";
export * from "./juice/HitStopSystem";
export * from "./juice/VFXPrimitives";
export * from "./juice/JuiceSpawner";
export * from "./juice/ExplosionProfiles";
export * from "./mutators/MutatorRegistry";
export * from "./theme/colors";
export * from "./theme/GameplayColorMap";
export * from "./theme/VisualTheme";
export * from "./theme/gameAccents";
