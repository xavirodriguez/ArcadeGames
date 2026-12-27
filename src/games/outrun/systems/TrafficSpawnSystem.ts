import { System, World, createDeferredEntity } from "@arcadekernel/core";
import type {
  OutrunComponentRegistry,
  OutrunEventRegistry,
  RoadData,
  RacerComponent
} from "../types/OutrunTypes";
import { resolveOutrunSystemContext } from "./OutrunSystemUtils";

/**
 * Mutable spawn state stored as a world resource so it survives tick rewinds
 * for deterministic rollback netcode.
 */
export interface TrafficSpawnState {
  type: "TrafficSpawnState";
  /** Elapsed race time in seconds (countdown excluded). */
  elapsedRaceTime: number;
  /** Seconds at the start of the race with no traffic spawns. */
  graceDurationSeconds: number;
  /** Initial seconds between spawns after grace ends. */
  minIntervalSeconds: number;
  /** Final seconds between spawns after the ramp completes. */
  targetIntervalSeconds: number;
  /** Seconds over which the interval ramps from min to target. */
  rampDurationSeconds: number;
  /** Maximum simultaneous active traffic cars. */
  maxCars: number;
  /** Accumulator for spawn interval timing. */
  accumulator: number;
}

/**
 * Spawns traffic rivals progressively: no cars during the grace period, then
 * an increasing spawn rate up to a maximum number of simultaneous cars.
 *
 * State lives in a world resource (`TrafficSpawnState`) rather than on the
 * system instance, preserving snapshot/rollback determinism.
 */
export class TrafficSpawnSystem extends System<
  OutrunComponentRegistry,
  OutrunEventRegistry
> {
  public override update(
    world: World<OutrunComponentRegistry, OutrunEventRegistry>,
    deltaTime: number
  ): void {
    const ctx = resolveOutrunSystemContext(world);
    if (!ctx) return;
    const { state, config } = ctx;

    if (state.racePhase !== "racing") return;

    // Lazily initialize spawn state resource.
    let spawnState = world.getResource<TrafficSpawnState>("TrafficSpawnState");
    if (!spawnState) {
      spawnState = {
        type: "TrafficSpawnState",
        elapsedRaceTime: 0,
        graceDurationSeconds: 15,
        minIntervalSeconds: 20,
        targetIntervalSeconds: 6,
        rampDurationSeconds: 60,
        maxCars: 8,
        accumulator: 0,
      };
      world.setResource("TrafficSpawnState", spawnState);
    }

    spawnState.elapsedRaceTime += deltaTime;

    // Grace period: no traffic at the start of the race.
    if (spawnState.elapsedRaceTime < spawnState.graceDurationSeconds) return;

    // Linearly ramp the spawn interval down over the ramp duration.
    const rampProgress = Math.min(
      1,
      (spawnState.elapsedRaceTime - spawnState.graceDurationSeconds) /
        spawnState.rampDurationSeconds
    );
    const currentInterval =
      spawnState.minIntervalSeconds -
      rampProgress * (spawnState.minIntervalSeconds - spawnState.targetIntervalSeconds);

    spawnState.accumulator += deltaTime;
    if (spawnState.accumulator < currentInterval) return;

    // Respect the maximum simultaneous car limit.
    const racers = world.query("Racer");
    let activeCars = 0;
    for (let i = 0; i < racers.length; i++) {
      const racer = world.getComponent(racers[i], "Racer");
      if (racer?.active) activeCars += 1;
    }
    if (activeCars >= spawnState.maxCars) return;

    spawnState.accumulator -= currentInterval;

    const roadData = world.getResource<RoadData>("RoadData");
    if (!roadData || roadData.trackLength <= 0) return;

    const rng = world.gameplayRandom;
    const playerZ = state.playerZ;
    const trackLength = roadData.trackLength;

    // Spawn ahead of the player so cars don't materialize out of thin air.
    const spawnOffset = 4000 + rng.next() * 8000; // 4 000 – 12 000 units ahead
    let spawnZ = playerZ + spawnOffset;
    while (spawnZ >= trackLength) spawnZ -= trackLength;

    const lateralX = (rng.next() - 0.5) * 1.4;
    const speed = config.maxSpeed * (0.35 + rng.next() * 0.4);
    const colorIndex = Math.floor(rng.next() * 64);

    const { entity: ent, add } = createDeferredEntity(world);
    add({
      type: "Racer",
      z: spawnZ,
      lateralX,
      speed,
      colorIndex,
      active: true
    } satisfies RacerComponent);
    add({
      type: "Render",
      shape: "outrun_racer",
      order: 5,
      visible: true,
      opacity: 1,
      rotation: 0,
      angularVelocity: 0,
      hitFlashFrames: 0,
      ignoreCamera: true
    });
    add({
      type: "Transform",
      x: 0,
      y: 0,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      worldX: 0,
      worldY: 0,
      worldRotation: 0,
      worldScaleX: 1,
      worldScaleY: 1,
      dirty: false
    });
  }
}
