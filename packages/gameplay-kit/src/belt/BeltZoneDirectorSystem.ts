import {
  System,
  type Component,
  type Entity,
  type World,
  type ComponentRegistry,
  type EventRegistry,
  type TransformComponent,
  type HealthComponent,
} from "@arcadekernel/core";
import {
  BELT_CAMERA_STATE_RESOURCE,
  BELT_SPAWN_CALLBACK_RESOURCE,
  BELT_ZONES_RESOURCE,
  BELT_ZONE_STATE_RESOURCE,
  type BeltActorStateComponent,
  type BeltCameraState,
  type BeltSectionEnemyComponent,
  type BeltSpawnCallback,
  type BeltWaveDefinition,
  type BeltZoneDefinition,
  type BeltZoneDirectorState,
} from "./BeltComponents";

interface BeltEmitter {
  emit(event: string, payload?: unknown): void;
}

interface BeltCommandQueue {
  addComponent(entity: Entity, component: Component): void;
}

/**
 * Zone & wave director for horizontal belt-scroller levels (`SystemPhase.GameRules`).
 * @public
 */
export class BeltZoneDirectorSystem<
  TComponents extends ComponentRegistry = ComponentRegistry,
  TEvents extends EventRegistry = EventRegistry
> extends System<TComponents, TEvents> {
  public update(world: World<TComponents, TEvents>, _deltaTime: number): void {
    if (world.getResource("IsPaused") === true) return;

    const zones = world.getResource<readonly BeltZoneDefinition[]>(BELT_ZONES_RESOURCE);
    if (!zones || zones.length === 0) return;

    let state = world.getResource<BeltZoneDirectorState>(BELT_ZONE_STATE_RESOURCE);
    if (!state) {
      state = {
        nextZoneIndex: 0,
        activeZoneId: null,
        activeZoneIndex: -1,
        waveIndex: 0,
        spawnedInActiveWave: false,
        clearedZoneIds: [],
        goArrowActive: false,
      };
      if (typeof world.registerSnapshotResource === "function") {
        world.registerSnapshotResource(BELT_ZONE_STATE_RESOURCE);
      }
      world.setResource(BELT_ZONE_STATE_RESOURCE, state);
    }

    const camState = world.getResource<BeltCameraState>(BELT_CAMERA_STATE_RESOURCE);
    const eventBus = world.getEventBus() as BeltEmitter | undefined;

    if (state.activeZoneId === null) {
      const nextZone = zones[state.nextZoneIndex];
      if (!nextZone) return;

      const maxPlayerX = this.getLeadPlayerX(world);
      if (maxPlayerX === null || maxPlayerX < nextZone.triggerX) return;

      state.activeZoneId = nextZone.id;
      state.activeZoneIndex = state.nextZoneIndex;
      state.waveIndex = 0;
      state.spawnedInActiveWave = false;
      state.goArrowActive = false;

      if (camState) {
        camState.locked = true;
        camState.lockMinX = nextZone.lockMinX;
        camState.lockMaxX = nextZone.lockMaxX;
      }

      eventBus?.emit("belt:zone_locked", {
        zoneId: nextZone.id,
        zoneIndex: state.activeZoneIndex,
      });
    }

    const activeZone = zones[state.activeZoneIndex];
    if (!activeZone) return;

    if (!state.spawnedInActiveWave) {
      const wave = activeZone.waves[state.waveIndex];
      if (wave) {
        this.spawnWave(world, activeZone.id, state.activeZoneIndex, state.waveIndex, wave);
        state.spawnedInActiveWave = true;
        eventBus?.emit("belt:wave_spawned", {
          zoneId: activeZone.id,
          waveIndex: state.waveIndex,
        });
        return;
      }
    }

    const alive = this.countAliveZoneEnemies(world, activeZone.id);
    if (alive > 0) return;

    if (state.waveIndex + 1 < activeZone.waves.length) {
      state.waveIndex += 1;
      const nextWave = activeZone.waves[state.waveIndex];
      if (nextWave) {
        this.spawnWave(world, activeZone.id, state.activeZoneIndex, state.waveIndex, nextWave);
        state.spawnedInActiveWave = true;
        eventBus?.emit("belt:wave_spawned", {
          zoneId: activeZone.id,
          waveIndex: state.waveIndex,
        });
      } else {
        state.spawnedInActiveWave = false;
      }
      return;
    }

    state.clearedZoneIds.push(activeZone.id);
    state.activeZoneId = null;
    state.activeZoneIndex = -1;
    state.nextZoneIndex += 1;
    state.waveIndex = 0;
    state.spawnedInActiveWave = false;
    state.goArrowActive = true;

    if (camState) {
      camState.locked = false;
    }

    eventBus?.emit("belt:zone_cleared", {
      zoneId: activeZone.id,
      allCleared: state.nextZoneIndex >= zones.length,
    });
  }

  private getLeadPlayerX(world: World<TComponents, TEvents>): number | null {
    const stateKey = "BeltActorState" as Extract<keyof TComponents, string>;
    const transformKey = "Transform" as Extract<keyof TComponents, string>;
    const actors = world.query(stateKey, transformKey);
    let leadX: number | null = null;
    for (let i = 0; i < actors.length; i++) {
      const actor = world.getComponent(actors[i], stateKey) as BeltActorStateComponent | undefined;
      if (!actor || actor.team !== "player" || actor.action === "dead") continue;
      const t = world.getComponent(actors[i], transformKey) as TransformComponent | undefined;
      if (!t) continue;
      if (leadX === null || t.x > leadX) {
        leadX = t.x;
      }
    }
    return leadX;
  }

  private spawnWave(
    world: World<TComponents, TEvents>,
    zoneId: string,
    sectionIndex: number,
    waveIndex: number,
    wave: BeltWaveDefinition
  ): void {
    const spawnCb = world.getResource<BeltSpawnCallback>(BELT_SPAWN_CALLBACK_RESOURCE);
    const sectionKey = "BeltSectionEnemy" as Extract<keyof TComponents, string>;

    let ordinal = 0;
    for (let i = 0; i < wave.spawns.length; i++) {
      const entry = wave.spawns[i];
      const count = Math.max(1, entry.count ?? 1);
      for (let c = 0; c < count; c++) {
        const entity = spawnCb?.(world, entry, zoneId, waveIndex, ordinal++);
        if (entity !== undefined && !world.hasComponent(entity, sectionKey)) {
          const tag: BeltSectionEnemyComponent = {
            type: "BeltSectionEnemy",
            sectionIndex,
            zoneId,
            waveIndex,
          };
          if (world.isUpdating) {
            (world.getCommandBuffer() as BeltCommandQueue).addComponent(entity, tag);
          } else {
            (world as { addComponent(e: Entity, c: Component): void }).addComponent(entity, tag);
          }
        }
      }
    }
  }

  private countAliveZoneEnemies(
    world: World<TComponents, TEvents>,
    zoneId: string
  ): number {
    const sectionKey = "BeltSectionEnemy" as Extract<keyof TComponents, string>;
    const healthKey = "Health" as Extract<keyof TComponents, string>;
    const stateKey = "BeltActorState" as Extract<keyof TComponents, string>;
    const deadKey = "Dead" as Extract<keyof TComponents, string>;

    const enemies = world.query(sectionKey);
    let alive = 0;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (world.hasComponent(e, deadKey)) continue;
      const tag = world.getComponent(e, sectionKey) as BeltSectionEnemyComponent | undefined;
      if (!tag || tag.zoneId !== zoneId) continue;

      const actor = world.getComponent(e, stateKey) as BeltActorStateComponent | undefined;
      if (actor && actor.action === "dead") continue;

      const hp = world.getComponent(e, healthKey) as HealthComponent | undefined;
      if (hp && hp.current <= 0) continue;

      alive++;
    }
    return alive;
  }
}
