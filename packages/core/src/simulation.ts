/**
 * @packageDocumentation
 * Dependency-light entrypoint for ArcadeKernel's deterministic simulation core.
 *
 * Keep this surface limited to ECS, snapshots, deterministic randomness,
 * events and the platform-agnostic game loop. Optional integrations such as
 * validation, networking, rendering, audio and story content belong to the
 * main package entrypoint or dedicated adapter packages.
 */

// ECS primitives
export { packEntity, unpackEntityIndex, unpackEntityGeneration } from "./ecs/Entity";
export type { Entity } from "./ecs/Entity";
export type {
  Component,
  ComponentRegistry,
  ComponentType,
  ComponentOf,
  DeepReadonly
} from "./ecs/Component";
export { World } from "./ecs/World";
export type { BlueprintRegistryMap } from "./ecs/World";
export { Query } from "./ecs/Query";
export { System, SystemPhase } from "./ecs/System";
export type { GameplayFreeze, SystemConfig } from "./ecs/System";
export { Schedule } from "./ecs/Schedule";
export { WorldCommandBuffer } from "./ecs/WorldCommandBuffer";
export type { Command } from "./ecs/WorldCommandBuffer";
export { BlueprintRegistry } from "./ecs/BlueprintRegistry";
export type { BlueprintArgs, BlueprintDefinition } from "./ecs/BlueprintRegistry";
export type { CoreComponentRegistry } from "./ecs/CoreComponents";

// Events
export { EventBus } from "./events/EventBus";
export type {
  EventRegistry,
  CoreEvents,
  CombinedEvents,
  EventHandler
} from "./events/EventBus";

// Snapshots and deterministic state
export type {
  BaseWorldSnapshot,
  AoSWorldSnapshot,
  SoAWorldSnapshot,
  SnapshotDelta,
  WorldSnapshot,
  ComponentDataSnapshot,
  SerializedComponent,
  SoAComponentBlock,
  SoAComponentTypeData
} from "./snapshots/WorldSnapshot";
export { filterSoASnapshot } from "./snapshots/WorldSnapshot";
export { SnapshotSerializer } from "./snapshots/SnapshotSerializer";
export { SnapshotRestore } from "./snapshots/SnapshotRestore";
export { SnapshotSerializerSoA } from "./snapshots/SnapshotSerializerSoA";
export { SnapshotRestoreSoA } from "./snapshots/SnapshotRestoreSoA";
export { SoADeserializer } from "./snapshots/SoADeserializer";
export { hashAoS, hashSoA, hashWorldSnapshot } from "./snapshots/SnapshotHash";
export {
  CanonicalHasher64,
  canonicalSerialize,
  hashCanonicalString64,
  hashCanonicalValue64
} from "./snapshots/CanonicalHash64";
export { SnapshotBuffer } from "./snapshots/SnapshotBuffer";

// Portable UTF-8 and Base64URL encoding
export {
  decodeBase64Url,
  decodeUtf8,
  encodeBase64Url,
  encodeUtf8
} from "./utils/encoding";

// Determinism
export { SeededRandom } from "./random/SeededRandom";
export { DeterministicSimulationBase } from "./runtime/DeterministicSimulation";
export type { SimulationClocks } from "./runtime/DeterministicSimulation";

// Input and simulation contracts
export {
  decodeInputFramesDelta,
  dequantizeAxisInt16,
  encodeInputFramesDelta,
  quantizeAxisInt16
} from "./input/InputFrame";
export type { CompactInputFrame, InputSource } from "./input/InputFrame";
export type { Simulation, SnapshotCapability } from "./runtime/Simulation";

// Pure trail component primitives
export type { TrailComponent } from "./ecs/CoreComponents";
export {
  createTrailComponent,
  decayTrailPoints,
  pushTrailPoint,
  resetTrailComponent
} from "./systems/TrailSystem";

// Deterministic replays, ghosts, and divergence detection
export {
  DeterministicReplayRecorder,
  DeterministicReplayPlayer,
  computeReplayChecksum,
  decodeReplayEnvelope,
  encodeReplayEnvelope
} from "./replay/DeterministicReplay";
export type {
  Replay,
  ReplayEnvelopeV2,
  ReplayMigration,
  ReplayMigrationRegistry
} from "./replay/DeterministicReplay";
export {
  GhostRecorder,
  sampleGhostAtTick
} from "./replay/GhostRecorder";
export type {
  GhostSample,
  GhostSampleOutput
} from "./replay/GhostRecorder";
export { DivergenceDetector } from "./replay/DivergenceDetector";

// Fixed-timestep loop
export { GameLoop } from "./loop/GameLoop";
export type {
  GameLoopConfig,
  GameLoopErrorContext,
  GameLoopStage,
  RenderCallback,
  RenderFrameMeta,
  UpdateCallback
} from "./loop/GameLoop";
export { LoopCoordinator } from "./loop/LoopCoordinator";
export type {
  LoopCoordinatorCallbacks,
  LoopCoordinatorConfig,
  LoopStage,
  RenderSink
} from "./loop/LoopCoordinator";
export { browserFrameScheduler } from "./loop/FrameScheduler";
export type { FrameScheduler } from "./loop/FrameScheduler";

// Pure 2D geometry primitives
export {
  intersectSegmentRectT,
  pointToSegmentDist,
  pointToSegmentDistSq,
  resolveCircleRect,
  rotateVector2D
} from "./physics/utils/geometryPrimitives";
export type {
  Circle2D,
  CircleRectResolution,
  Rect2D
} from "./physics/utils/geometryPrimitives";
