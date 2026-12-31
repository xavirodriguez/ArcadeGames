import {
  World,
  SystemPhase,
  createDeferredEntity,
  type CoreComponentRegistry,
  type TransformComponent,
  type HealthComponent,
} from "@arcadekernel/core";
import {
  BeltCameraSystem,
  BeltZoneDirectorSystem,
  BELT_CAMERA_CONFIG_RESOURCE,
  BELT_CAMERA_STATE_RESOURCE,
  BELT_SPAWN_CALLBACK_RESOURCE,
  BELT_ZONES_RESOURCE,
  BELT_ZONE_STATE_RESOURCE,
  createBeltActorStateComponent,
  createBeltBodyComponent,
  type BeltActorStateComponent,
  type BeltBodyComponent,
  type BeltCameraConfig,
  type BeltCameraState,
  type BeltSectionEnemyComponent,
  type BeltSpawnCallback,
  type BeltZoneDefinition,
  type BeltZoneDirectorState,
} from "../index";

type ZoneTestRegistry = CoreComponentRegistry & {
  BeltBody: BeltBodyComponent;
  BeltActorState: BeltActorStateComponent;
  BeltSectionEnemy: BeltSectionEnemyComponent;
};

describe("BeltCameraSystem & BeltZoneDirectorSystem", () => {
  it("locks camera on triggerX, spawns sequential waves, unlocks on clear, and preserves determinism across snapshot restore", () => {
    const world = new World<ZoneTestRegistry>();
    world.addSystem(new BeltCameraSystem<ZoneTestRegistry>(), {
      phase: SystemPhase.Transform,
    });
    world.addSystem(new BeltZoneDirectorSystem<ZoneTestRegistry>(), {
      phase: SystemPhase.GameRules,
    });

    const camConfig: BeltCameraConfig = {
      viewportWidth: 800,
      worldMinX: 0,
      worldMaxX: 2400,
      followSpeed: 20,
      lookAheadX: 0,
      forwardOnly: true,
    };
    world.setResource(BELT_CAMERA_CONFIG_RESOURCE, camConfig);

    const zones: BeltZoneDefinition[] = [
      {
        id: "gate_1",
        triggerX: 400,
        lockMinX: 200,
        lockMaxX: 1000,
        waves: [
          { spawns: [{ archetype: "grunt", x: 700, z: 360, count: 1 }] },
          { spawns: [{ archetype: "grunt", x: 850, z: 380, count: 1 }] },
        ],
      },
    ];
    world.setResource(BELT_ZONES_RESOURCE, zones);

    const spawnedIds: number[] = [];
    const spawnCb: BeltSpawnCallback = (w, entry) => {
      const typedW = w as World<ZoneTestRegistry>;
      const { entity: e, add } = createDeferredEntity(typedW);
      add({
        type: "Transform",
        x: entry.x,
        y: entry.z,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        worldX: entry.x,
        worldY: entry.z,
        worldRotation: 0,
        worldScaleX: 1,
        worldScaleY: 1,
        dirty: false,
      } satisfies TransformComponent);
      add({ type: "Health", current: 10, max: 10 } satisfies HealthComponent);
      add(createBeltBodyComponent());
      add(createBeltActorStateComponent("enemy"));
      spawnedIds.push(e);
      return e;
    };
    world.setResource(BELT_SPAWN_CALLBACK_RESOURCE, spawnCb);

    const player = world.createEntity();
    world.addComponent(player, {
      type: "Transform",
      x: 420,
      y: 360,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      worldX: 420,
      worldY: 360,
      worldRotation: 0,
      worldScaleX: 1,
      worldScaleY: 1,
      dirty: false,
    });
    world.addComponent(player, createBeltBodyComponent());
    world.addComponent(player, createBeltActorStateComponent("player"));

    // Tick 1: crosses triggerX -> locks camera + spawns wave 0
    world.update(1 / 60);
    const camState = world.getResource<BeltCameraState>(BELT_CAMERA_STATE_RESOURCE)!;
    const zoneState = world.getResource<BeltZoneDirectorState>(BELT_ZONE_STATE_RESOURCE)!;

    expect(camState.locked).toBe(true);
    expect(zoneState.activeZoneId).toBe("gate_1");
    expect(zoneState.waveIndex).toBe(0);
    expect(spawnedIds).toHaveLength(1);

    // Snapshot while wave 0 is active
    const snap = world.snapshot();

    // Defeat wave 0 enemy -> wave 1 spawns
    world.getMutableComponent(spawnedIds[0], "Health")!.current = 0;
    world.update(1 / 60);
    expect(world.getResource<BeltZoneDirectorState>(BELT_ZONE_STATE_RESOURCE)!.waveIndex).toBe(1);
    expect(spawnedIds).toHaveLength(2);

    // Defeat wave 1 enemy -> zone clears, camera unlocks, GO arrow active
    world.getMutableComponent(spawnedIds[1], "Health")!.current = 0;
    world.update(1 / 60);
    const clearedState = world.getResource<BeltZoneDirectorState>(BELT_ZONE_STATE_RESOURCE)!;
    expect(clearedState.activeZoneId).toBeNull();
    expect(clearedState.goArrowActive).toBe(true);
    expect(clearedState.clearedZoneIds).toEqual(["gate_1"]);
    expect(world.getResource<BeltCameraState>(BELT_CAMERA_STATE_RESOURCE)!.locked).toBe(false);

    // Restore snapshot -> camera locked & wave 0 state restored cleanly
    world.restore(snap);
    expect(world.getResource<BeltCameraState>(BELT_CAMERA_STATE_RESOURCE)!.locked).toBe(true);
    expect(world.getResource<BeltZoneDirectorState>(BELT_ZONE_STATE_RESOURCE)!.waveIndex).toBe(0);
  });
});
