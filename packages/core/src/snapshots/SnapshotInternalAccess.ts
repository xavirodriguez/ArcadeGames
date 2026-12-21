import type { World } from "../ecs/World";
import type { WorldSnapshot } from "./WorldSnapshot";
import type { ComponentRegistry } from "../ecs/Component";
import { Query } from "../ecs/Query";
import { ComponentStorage, MapStorage, SparseSetStorage } from "../ecs/storage";
import { restoreSnapshotResources } from "./SnapshotResourceState";

/**
 * Internal access interface exposing World metadata and index properties for snapshot restoration.
 * @internal
 */
export interface InternalWorldAccess<TComponents extends ComponentRegistry = ComponentRegistry> {
  activeEntities: Set<number>;
  cachedEntities: ReadonlyArray<number> | null;
  nextEntityId: number;
  freeEntities: number[];
  generations: number[];
  _structureVersion: number;
  _stateVersion: number;
  _tick: number;
  resources: Map<string, unknown>;
  snapshotResourceNames: Set<string>;
  entityComponentSets: Map<number, Set<string>>;
  componentMaps: Map<string, ComponentStorage<unknown>>;
  componentIndex: Map<string, Set<number>>;
  componentVersions: Map<string, Map<number, number>>;
  queries: Query<TComponents>[];
  useSparseSetStorage?: boolean;
}

function isSnapshotRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function assertSnapshotInteger(
  value: unknown,
  field: string,
  minimum = 0
): asserts value is number {
  if (!Number.isSafeInteger(value) || typeof value !== "number" || value < minimum) {
    throw new Error(`Snapshot restore: invalid ${field}; expected a safe integer >= ${minimum}.`);
  }
}

/**
 * JSON serializes sparse generation slots as null. Normalize both null and
 * undefined back to absent slots so createEntity can initialize them to generation 1.
 */
function normalizeGenerationSlots(generations: number[] | undefined): number[] {
  if (!generations) return [];

  const normalized: number[] = new Array(generations.length);
  const values: readonly unknown[] = generations;
  for (let index = 0; index < values.length; index++) {
    const generation = values[index];
    if (generation === null || generation === undefined) continue;
    normalized[index] = Number(generation);
  }
  return normalized;
}

function validateRandomState(state: number[] | undefined, field: string): void {
  if (state === undefined) return;
  if (
    !Array.isArray(state) ||
    state.length !== 4 ||
    state.some(word => !Number.isInteger(word) || word < 0 || word > 0xffff_ffff) ||
    state.every(word => word === 0)
  ) {
    throw new Error(`Snapshot restore: invalid ${field}; expected four non-zero uint32 words.`);
  }
}

/**
 * Validates snapshot metadata that restoration relies on before mutating World.
 * Component payload hydration remains the responsibility of the selected layout restorer.
 * @internal
 */
export function validateWorldSnapshotForRestore(state: WorldSnapshot): void {
  if (!isSnapshotRecord(state)) {
    throw new Error("Snapshot restore: expected a snapshot object.");
  }

  if (state.isSoA !== undefined && state.isSoA !== true && state.isSoA !== false) {
    throw new Error("Snapshot restore: invalid snapshot layout discriminator.");
  }

  if (state.rngVersion === undefined) {
    throw new Error("Snapshot restore: legacy LCG snapshot (missing rngVersion) is not supported; resimulate from seed.");
  }
  if (state.rngVersion !== 1) {
    throw new Error(`Snapshot restore: unsupported rngVersion ${state.rngVersion}`);
  }


  if (!Array.isArray(state.entities)) {
    throw new Error("Snapshot restore: entities must be an array.");
  }
  const activeEntityIds = new Set<number>();
  for (const entity of state.entities) {
    if (
      !Number.isSafeInteger(entity) ||
      entity < -0x8000_0000 ||
      entity > 0x7fff_ffff ||
      activeEntityIds.has(entity)
    ) {
      throw new Error("Snapshot restore: entities must contain unique signed 32-bit integer IDs.");
    }
    activeEntityIds.add(entity);
  }

  assertSnapshotInteger(state.nextEntityId, "nextEntityId", 1);
  assertSnapshotInteger(state.structureVersion, "structureVersion");
  assertSnapshotInteger(state.stateVersion, "stateVersion");
  assertSnapshotInteger(state.tick, "tick");

  if (!Array.isArray(state.freeEntities)) {
    throw new Error("Snapshot restore: freeEntities must be an array.");
  }
  for (const entityIndex of state.freeEntities) {
    assertSnapshotInteger(entityIndex, "freeEntities entry", 1);
  }

  if (state.generations !== undefined) {
    if (!Array.isArray(state.generations)) {
      throw new Error("Snapshot restore: generations must be an array when provided.");
    }
    const generationValues: readonly unknown[] = state.generations;
    for (const generation of generationValues) {
      // Sparse array holes become null after JSON.stringify/parse.
      if (
        generation !== undefined &&
        generation !== null &&
        (
          typeof generation !== "number" ||
          !Number.isSafeInteger(generation) ||
          generation < 0 ||
          generation > 0x0fff
        )
      ) {
        throw new Error("Snapshot restore: generations contains an invalid entity generation.");
      }
    }
  }

  if (state.isSoA === true) {
    if (!isSnapshotRecord(state.soaComponentData)) {
      throw new Error("Snapshot restore: SoA snapshot is missing soaComponentData.");
    }
  } else if (!isSnapshotRecord(state.componentData)) {
    throw new Error("Snapshot restore: AoS snapshot is missing componentData.");
  }

  validateRandomState(state.gameplayRngState, "gameplayRngState");
  validateRandomState(state.renderRngStateV2, "renderRngStateV2");

  if (
    state.gameplayRngState === undefined &&
    state.rngState === undefined &&
    state.seed === undefined
  ) {
    throw new Error("Snapshot restore: snapshot is missing gameplay RNG state.");
  }
  if (state.rngState !== undefined && !Number.isFinite(state.rngState)) {
    throw new Error("Snapshot restore: rngState must be finite.");
  }
  if (state.seed !== undefined && !Number.isFinite(state.seed)) {
    throw new Error("Snapshot restore: seed must be finite.");
  }
  if (state.renderRngState !== undefined && !Number.isFinite(state.renderRngState)) {
    throw new Error("Snapshot restore: renderRngState must be finite.");
  }
}

/**
 * Restores metadata, entity bookkeeping, and RNG state on the target world from a snapshot.
 * @internal
 */
export function restoreWorldMetadata<TComponents extends ComponentRegistry>(
  world: World<TComponents>,
  state: WorldSnapshot
): InternalWorldAccess<TComponents> {
  const internal = world.getSerializationView();

  // Validate and restore registered resources before changing entity metadata.
  // restoreSnapshotResources validates/clones the complete resource payload before applying it.
  validateWorldSnapshotForRestore(state);
  restoreSnapshotResources(internal, state);

  internal.activeEntities = new Set(state.entities);
  internal.cachedEntities = null;
  internal.nextEntityId = state.nextEntityId;
  internal.freeEntities = [...state.freeEntities];
  internal.generations = normalizeGenerationSlots(state.generations);
  internal._structureVersion = state.structureVersion;
  internal._stateVersion = state.stateVersion;
  internal._tick = state.tick;
  internal.useSparseSetStorage = world.getResource("UseSparseSetStorage") === true;
  // Core scheduler resources remain registered even when absent from the snapshot resource set.
  world.registerSnapshotResource("GameplayFreeze");
  world.registerSnapshotResource("TimeScale");

  if (state.rngVersion === undefined) {
    throw new Error("Snapshot restore: legacy LCG snapshot (missing rngVersion) is not supported; resimulate from seed.");
  }
  if (state.rngVersion !== 1) {
    throw new Error(`Snapshot restore: unsupported rngVersion ${state.rngVersion}`);
  }
  if (state.gameplayRngState) {
    world.gameplayRandom.setState(new Uint32Array(state.gameplayRngState));
  } else if (state.rngState !== undefined) {
    world.gameplayRandom.setSeed(state.rngState);
  } else if (state.seed !== undefined) {
    world.gameplayRandom.setSeed(state.seed);
  }

  if (state.renderRngStateV2) {
    world.renderRandom.setState(new Uint32Array(state.renderRngStateV2));
  } else if (state.renderRngState !== undefined) {
    world.renderRandom.setSeed(state.renderRngState);
  }

  internal.entityComponentSets.clear();
  internal.componentMaps.clear();
  internal.componentIndex.clear();
  internal.componentVersions.clear();

  return internal;
}

/**
 * Rebuilds all active query indexes using the restored active entities and component sets.
 * @internal
 */
export function rebuildQueries<TComponents extends ComponentRegistry>(
  world: World<TComponents>
): void {
  const internal = world.getSerializationView();
  internal.queries.forEach(query => {
    query.rebuild(internal.activeEntities, internal.entityComponentSets);
  });
}

/**
 * Initializes and registers componentMaps, componentIndex, and componentVersions for a given component type.
 * @internal
 */
export function restoreComponentStorage(
  internal: InternalWorldAccess,
  type: string
): {
  storage: ComponentStorage<unknown>;
  index: Set<number>;
  versions: Map<number, number>;
} {
  const storage = internal.useSparseSetStorage
    ? new SparseSetStorage<unknown>()
    : new MapStorage<unknown>();
  const index = new Set<number>();
  const versions = new Map<number, number>();

  internal.componentMaps.set(type, storage);
  internal.componentIndex.set(type, index);
  internal.componentVersions.set(type, versions);

  return { storage, index, versions };
}

/**
 * Registers a component type in an entity's component set within internal entityComponentSets.
 * @internal
 */
export function registerEntityComponent(
  internal: InternalWorldAccess,
  entityId: number,
  type: string
): void {
  let componentSet = internal.entityComponentSets.get(entityId);
  if (!componentSet) {
    componentSet = new Set();
    internal.entityComponentSets.set(entityId, componentSet);
  }
  componentSet.add(type);
}
