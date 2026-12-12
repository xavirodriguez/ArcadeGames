import { World, SystemPhase, EventBus, WorldSnapshot, HealthComponent, TransformComponent, CollisionEventsComponent, hashWorldSnapshot } from "@tiny-aster/core";
import { CombatSystem, FactionComponent, DamageComponent } from "@tiny-aster/gameplay-kit";
import { SpaceInvadersCollisionSystem } from "../../../src/games/space-invaders/systems/SpaceInvadersCollisionSystem";
import { ParticlePool, PlayerBulletPool } from "../../../src/games/space-invaders/EntityPool";
import { RollbackSimulation } from "../src/network/RollbackSimulation";
import { SnapshotBuffer } from "../src/snapshots/SnapshotBuffer";
import { SpaceInvadersComponentRegistry, SpaceInvadersEventRegistry, GameStateComponent, InvaderComponent } from "../../../src/games/space-invaders/types/SpaceInvadersTypes";
import { DivergenceDetector } from "../src/replay/DivergenceDetector";
import { Simulation } from "../src/runtime/Simulation";
import { CompactInputFrame } from "../src/input/InputFrame";
import { registerSharedJuiceSystems } from "../../../src/games/shared/rendering/registerSharedJuiceSystems";

class TestSimulationAdapter implements Simulation {
  public world: World<SpaceInvadersComponentRegistry, SpaceInvadersEventRegistry>;

  constructor(world: World<SpaceInvadersComponentRegistry, SpaceInvadersEventRegistry>) {
    this.world = world;
  }

  get tick(): number {
    return this.world.tick;
  }

  get state(): GameStateComponent | undefined {
    return this.world.getSingleton("GameState");
  }

  step(_input: CompactInputFrame): void {
    this.world.update(0.016);
    const eventBus = this.world.getEventBus();
    if (eventBus) {
      this.world.gameplayRandom.unlock();
      try {
        eventBus.flushDeferred();
      } finally {
        this.world.gameplayRandom.lock();
      }
    }
  }

  snapshot(): WorldSnapshot {
    return this.world.snapshot();
  }

  restore(snapshot: WorldSnapshot): void {
    if (snapshot) {
      this.world.restore(snapshot);
    }
  }

  hash(): string {
    // Canonical production hash (issue #1190): `hashWorldSnapshot` covers the
    // full authoritative state — entities, components, tick, seed, the full
    // gameplay RNG state AND the registered snapshot resources
    // (`snapshotResourceKeys` / `snapshotResources`, e.g. `GameplayFreeze`
    // and `JuiceHitStopPolicy`) in both AoS and SoA layouts. The previous
    // hand-rolled JSON hash omitted the registered resources, so a rollback
    // that failed to restore them still compared equal.
    return hashWorldSnapshot(this.snapshot());
  }
}

describe("Combat Death Rollback Determinism & Side Effects (Regression)", () => {
  let world: World<SpaceInvadersComponentRegistry, SpaceInvadersEventRegistry>;
  let particlePool: ParticlePool;
  let playerBulletPool: PlayerBulletPool;

  beforeEach(() => {
    world = new World<SpaceInvadersComponentRegistry, SpaceInvadersEventRegistry>();

    const eventBus = new EventBus<SpaceInvadersEventRegistry>();
    world.setResource("EventBus", eventBus);
    registerSharedJuiceSystems(world, { hitStop: true, kineticFlow: false });

    const mockConfig = {
      KEYS: { LEFT: "ArrowLeft", RIGHT: "ArrowRight", SHOOT: "Space" },
      PLAYER_INITIAL_LIVES: 3,
      PLAYER_BULLET_SPEED: 500,
      PLAYER_BULLET_SIZE: 4,
      PLAYER_BULLET_TTL: 2000,
      ENEMY_BULLET_SPEED: 250,
      ENEMY_BULLET_SIZE: 4,
      ENEMY_BULLET_TTL: 3000,
      PARTICLE_COUNT: 8,
      COMBO_TIMEOUT: 2000,
      MAX_MULTIPLIER: 5,
    };
    world.setResource("GameConfig", mockConfig);

    particlePool = new ParticlePool();
    playerBulletPool = new PlayerBulletPool();

    world.setResource("ParticlePool", particlePool);
    world.setResource("PlayerBulletPool", playerBulletPool);

    world.addSystem(new CombatSystem(), { phase: SystemPhase.Collision });
    world.addSystem(new SpaceInvadersCollisionSystem(particlePool), { phase: SystemPhase.GameRules });
  });

  // Case 1 — Normal execution
  it("Case 1: enemy dies -> deterministic state correct & external side effect exactly once", () => {
    const eventBus = world.getEventBus()!;
    const sfxList: string[] = [];
    eventBus.on("PlaySFX", (evt) => sfxList.push(evt.name));

    const gs = world.createEntity();
    world.addComponent(gs, { type: "GameState", score: 0, lives: 3, level: 1, invadersRemaining: 1, isGameOver: false, screenShake: null, kamikazesActive: 0, readyRemaining: 0, intermissionRemaining: 0, continueCountdownRemaining: 0, continuesRemaining: 3 } as GameStateComponent);
    const combo = world.createEntity();
    world.addComponent(combo, { type: "Combo", combo: 0, multiplier: 1, timerRemaining: 0, timerDuration: 2 } as SpaceInvadersComponentRegistry["Combo"]);

    const invader = world.createEntity();
    world.addComponent(invader, { type: "Invader", points: 50, row: 0, col: 0 } as InvaderComponent);
    world.addComponent(invader, { type: "Transform", x: 100, y: 100 } as TransformComponent);
    world.addComponent(invader, { type: "Health", current: 10, max: 10 } as HealthComponent);
    world.addComponent(invader, { type: "Faction", faction: "enemy", value: "enemy" } as FactionComponent);

    const bullet = playerBulletPool.acquire(world, { x: 100, y: 100, dx: 0, dy: -100, size: 4, color: "green", ttl: 2000 });
    world.mutateComponent(bullet, "Damage", (d) => { d.amount = 10; });

    world.addComponent(invader, { type: "CollisionEvents", collisions: [{ otherEntity: bullet, normalX: 0, normalY: 0, depth: 0, contactPoints: [] }], activeTriggers: [], triggersEntered: [], triggersExited: [] } as CollisionEventsComponent);
    world.addComponent(bullet, { type: "CollisionEvents", collisions: [{ otherEntity: invader, normalX: 0, normalY: 0, depth: 0, contactPoints: [] }], activeTriggers: [], triggersEntered: [], triggersExited: [] } as CollisionEventsComponent);

    const simulation = new TestSimulationAdapter(world);
    simulation.step({ t: 0, b: 0 });

    const gsComp = world.getComponent(gs, "GameState");
    expect(gsComp?.score).toBe(50);
    expect(sfxList.filter(s => s.startsWith("explosion")).length).toBe(1);
  });

  // Case 2 & 4 — Rollback & Hash Equality
  it("Case 2 & 4: rollback before death -> deterministic final state unchanged & normal hash == resimulated hash", () => {
    // Setup initial world
    const simNormal = new TestSimulationAdapter(world);
    const gs = world.createEntity();
    world.addComponent(gs, { type: "GameState", score: 0, lives: 3, level: 1, invadersRemaining: 1, isGameOver: false, screenShake: null, kamikazesActive: 0, readyRemaining: 0, intermissionRemaining: 0, continueCountdownRemaining: 0, continuesRemaining: 3 } as GameStateComponent);
    const combo = world.createEntity();
    world.addComponent(combo, { type: "Combo", combo: 0, multiplier: 1, timerRemaining: 0, timerDuration: 2 } as SpaceInvadersComponentRegistry["Combo"]);

    const invader = world.createEntity();
    world.addComponent(invader, { type: "Invader", points: 50, row: 0, col: 0 } as InvaderComponent);
    world.addComponent(invader, { type: "Transform", x: 100, y: 100 } as TransformComponent);
    world.addComponent(invader, { type: "Health", current: 10, max: 10 } as HealthComponent);
    world.addComponent(invader, { type: "Faction", faction: "enemy", value: "enemy" } as FactionComponent);

    const bullet = playerBulletPool.acquire(world, { x: 100, y: 100, dx: 0, dy: -100, size: 4, color: "green", ttl: 2000 });
    world.mutateComponent(bullet, "Damage", (d) => { d.amount = 10; });

    world.addComponent(invader, { type: "CollisionEvents", collisions: [{ otherEntity: bullet, normalX: 0, normalY: 0, depth: 0, contactPoints: [] }], activeTriggers: [], triggersEntered: [], triggersExited: [] } as CollisionEventsComponent);
    world.addComponent(bullet, { type: "CollisionEvents", collisions: [{ otherEntity: invader, normalX: 0, normalY: 0, depth: 0, contactPoints: [] }], activeTriggers: [], triggersEntered: [], triggersExited: [] } as CollisionEventsComponent);

    const rollbackBuffer = new SnapshotBuffer(10);

    // Save snapshot of tick 0 BEFORE step 0
    rollbackBuffer.saveSnapshot(0, simNormal.snapshot());

    simNormal.step({ t: 0, b: 0 }); // Tick 0: Death occurs (advances world.tick to 1)

    // Save snapshot of tick 1 BEFORE step 1
    rollbackBuffer.saveSnapshot(1, simNormal.snapshot());

    simNormal.step({ t: 1, b: 0 }); // Tick 1 (advances world.tick to 2)

    const hashNormal = simNormal.hash();

    // Rollback to tick 0 (restores snapshot at start of tick 0, step 0, then step 1)
    const rollback = new RollbackSimulation(simNormal, rollbackBuffer);
    const inputs = new Map<number, CompactInputFrame>();
    inputs.set(0, { t: 0, b: 0 });
    inputs.set(1, { t: 1, b: 0 });

    rollback.processRollback(0, { t: 0, b: 0 }, 1, inputs);

    const hashResimulated = simNormal.hash();
    expect(hashResimulated).toBe(hashNormal);
  });

  // Case 3 — Side Effects Non-Duplication
  it("Case 3: resimulation -> external death side effect is not duplicated", () => {
    const eventBus = world.getEventBus()!;
    const resimSfx: string[] = [];
    eventBus.on("PlaySFX", (evt) => {
      if (world.isReSimulating) {
        resimSfx.push(evt.name);
      }
    });

    const gs = world.createEntity();
    world.addComponent(gs, { type: "GameState", score: 0, lives: 3, level: 1, invadersRemaining: 1, isGameOver: false, screenShake: null, kamikazesActive: 0, readyRemaining: 0, intermissionRemaining: 0, continueCountdownRemaining: 0, continuesRemaining: 3 } as GameStateComponent);
    const combo = world.createEntity();
    world.addComponent(combo, { type: "Combo", combo: 0, multiplier: 1, timerRemaining: 0, timerDuration: 2 } as SpaceInvadersComponentRegistry["Combo"]);

    const invader = world.createEntity();
    world.addComponent(invader, { type: "Invader", points: 50, row: 0, col: 0 } as InvaderComponent);
    world.addComponent(invader, { type: "Transform", x: 100, y: 100 } as TransformComponent);
    world.addComponent(invader, { type: "Health", current: 10, max: 10 } as HealthComponent);
    world.addComponent(invader, { type: "Faction", faction: "enemy", value: "enemy" } as FactionComponent);

    const bullet = playerBulletPool.acquire(world, { x: 100, y: 100, dx: 0, dy: -100, size: 4, color: "green", ttl: 2000 });
    world.mutateComponent(bullet, "Damage", (d) => { d.amount = 10; });

    const sim = new TestSimulationAdapter(world);
    const rollbackBuffer = new SnapshotBuffer(10);
    rollbackBuffer.saveSnapshot(0, sim.snapshot());

    world.addComponent(invader, { type: "CollisionEvents", collisions: [{ otherEntity: bullet, normalX: 0, normalY: 0, depth: 0, contactPoints: [] }], activeTriggers: [], triggersEntered: [], triggersExited: [] } as CollisionEventsComponent);
    world.addComponent(bullet, { type: "CollisionEvents", collisions: [{ otherEntity: invader, normalX: 0, normalY: 0, depth: 0, contactPoints: [] }], activeTriggers: [], triggersEntered: [], triggersExited: [] } as CollisionEventsComponent);

    sim.step({ t: 0, b: 0 });
    rollbackBuffer.saveSnapshot(1, sim.snapshot());
    sim.step({ t: 1, b: 0 });

    const rollback = new RollbackSimulation(sim, rollbackBuffer);
    const inputs = new Map<number, CompactInputFrame>();
    inputs.set(0, { t: 0, b: 0 });
    inputs.set(1, { t: 1, b: 0 });

    rollback.processRollback(0, { t: 0, b: 0 }, 1, inputs);

    expect(resimSfx).toEqual([]);
  });

  // Case 5 — DivergenceDetector
  it("Case 5: DivergenceDetector indicates no divergence after rollback resimulation", () => {
    const gs = world.createEntity();
    world.addComponent(gs, { type: "GameState", score: 0, lives: 3, level: 1, invadersRemaining: 1, isGameOver: false, screenShake: null, kamikazesActive: 0, readyRemaining: 0, intermissionRemaining: 0, continueCountdownRemaining: 0, continuesRemaining: 3 } as GameStateComponent);
    const combo = world.createEntity();
    world.addComponent(combo, { type: "Combo", combo: 0, multiplier: 1, timerRemaining: 0, timerDuration: 2 } as SpaceInvadersComponentRegistry["Combo"]);

    const invader = world.createEntity();
    world.addComponent(invader, { type: "Invader", points: 50, row: 0, col: 0 } as InvaderComponent);
    world.addComponent(invader, { type: "Transform", x: 100, y: 100 } as TransformComponent);
    world.addComponent(invader, { type: "Health", current: 10, max: 10 } as HealthComponent);
    world.addComponent(invader, { type: "Faction", faction: "enemy", value: "enemy" } as FactionComponent);

    const bullet = playerBulletPool.acquire(world, { x: 100, y: 100, dx: 0, dy: -100, size: 4, color: "green", ttl: 2000 });
    world.mutateComponent(bullet, "Damage", (d) => { d.amount = 10; });

    world.addComponent(invader, { type: "CollisionEvents", collisions: [{ otherEntity: bullet, normalX: 0, normalY: 0, depth: 0, contactPoints: [] }], activeTriggers: [], triggersEntered: [], triggersExited: [] } as CollisionEventsComponent);
    world.addComponent(bullet, { type: "CollisionEvents", collisions: [{ otherEntity: invader, normalX: 0, normalY: 0, depth: 0, contactPoints: [] }], activeTriggers: [], triggersEntered: [], triggersExited: [] } as CollisionEventsComponent);

    const sim = new TestSimulationAdapter(world);
    const initialSnap = sim.snapshot();
    const replayInputs = [{ t: 0, b: 0 }, { t: 1, b: 0 }];

    // Record expected hashes from direct step
    const expectedHashes: string[] = [];
    sim.step(replayInputs[0]);
    expectedHashes.push(sim.hash());
    sim.step(replayInputs[1]);
    expectedHashes.push(sim.hash());

    // Check with DivergenceDetector on fresh sim with same inputs
    const freshWorld = new World<SpaceInvadersComponentRegistry, SpaceInvadersEventRegistry>();
    freshWorld.setResource("EventBus", new EventBus<SpaceInvadersEventRegistry>());
    freshWorld.setResource("GameConfig", world.getResource("GameConfig"));
    freshWorld.setResource("ParticlePool", particlePool);
    freshWorld.setResource("PlayerBulletPool", playerBulletPool);
    registerSharedJuiceSystems(freshWorld, { hitStop: true, kineticFlow: false });
    freshWorld.addSystem(new CombatSystem(), { phase: SystemPhase.Collision });
    freshWorld.addSystem(new SpaceInvadersCollisionSystem(particlePool), { phase: SystemPhase.GameRules });

    const fGs = freshWorld.createEntity();
    freshWorld.addComponent(fGs, { type: "GameState", score: 0, lives: 3, level: 1, invadersRemaining: 1, isGameOver: false, screenShake: null, kamikazesActive: 0, readyRemaining: 0, intermissionRemaining: 0, continueCountdownRemaining: 0, continuesRemaining: 3 } as GameStateComponent);
    const fCombo = freshWorld.createEntity();
    freshWorld.addComponent(fCombo, { type: "Combo", combo: 0, multiplier: 1, timerRemaining: 0, timerDuration: 2 } as SpaceInvadersComponentRegistry["Combo"]);

    const fInvader = freshWorld.createEntity();
    freshWorld.addComponent(fInvader, { type: "Invader", points: 50, row: 0, col: 0 } as InvaderComponent);
    freshWorld.addComponent(fInvader, { type: "Transform", x: 100, y: 100 } as TransformComponent);
    freshWorld.addComponent(fInvader, { type: "Health", current: 10, max: 10 } as HealthComponent);
    freshWorld.addComponent(fInvader, { type: "Faction", faction: "enemy", value: "enemy" } as FactionComponent);

    const fBullet = playerBulletPool.acquire(freshWorld, { x: 100, y: 100, dx: 0, dy: -100, size: 4, color: "green", ttl: 2000 });
    freshWorld.mutateComponent(fBullet, "Damage", (d) => { d.amount = 10; });

    freshWorld.addComponent(fInvader, { type: "CollisionEvents", collisions: [{ otherEntity: fBullet, normalX: 0, normalY: 0, depth: 0, contactPoints: [] }], activeTriggers: [], triggersEntered: [], triggersExited: [] } as CollisionEventsComponent);
    freshWorld.addComponent(fBullet, { type: "CollisionEvents", collisions: [{ otherEntity: fInvader, normalX: 0, normalY: 0, depth: 0, contactPoints: [] }], activeTriggers: [], triggersEntered: [], triggersExited: [] } as CollisionEventsComponent);

    const freshSim = new TestSimulationAdapter(freshWorld);

    const divergenceTick = DivergenceDetector.findDivergenceTick(freshSim, { version: 1, game: "space-invaders", seed: 42, initialSnapshot: initialSnap, inputs: replayInputs }, expectedHashes);

    expect(divergenceTick).toBe(-1);
  });

  // Case 6 — Multiple deaths protection
  it("Case 6: resimulation protection does not suppress legitimate deaths of different entities", () => {
    const eventBus = world.getEventBus()!;
    const explosionCount = () => sfxList.filter(s => s.startsWith("explosion")).length;
    const sfxList: string[] = [];
    eventBus.on("PlaySFX", (evt) => sfxList.push((evt as { name: string }).name));

    const gs = world.createEntity();
    world.addComponent(gs, { type: "GameState", score: 0, lives: 3, level: 1, invadersRemaining: 2, isGameOver: false, screenShake: null, kamikazesActive: 0, readyRemaining: 0, intermissionRemaining: 0, continueCountdownRemaining: 0, continuesRemaining: 3 } as GameStateComponent);
    const combo = world.createEntity();
    world.addComponent(combo, { type: "Combo", combo: 0, multiplier: 1, timerRemaining: 0, timerDuration: 2 } as SpaceInvadersComponentRegistry["Combo"]);

    // Invader 1
    const inv1 = world.createEntity();
    world.addComponent(inv1, { type: "Invader", points: 50, row: 0, col: 0 } as InvaderComponent);
    world.addComponent(inv1, { type: "Transform", x: 100, y: 100 } as TransformComponent);
    world.addComponent(inv1, { type: "Health", current: 10, max: 10 } as HealthComponent);
    world.addComponent(inv1, { type: "Faction", faction: "enemy", value: "enemy" } as FactionComponent);

    // Invader 2
    const inv2 = world.createEntity();
    world.addComponent(inv2, { type: "Invader", points: 50, row: 0, col: 1 } as InvaderComponent);
    world.addComponent(inv2, { type: "Transform", x: 150, y: 100 } as TransformComponent);
    world.addComponent(inv2, { type: "Health", current: 10, max: 10 } as HealthComponent);
    world.addComponent(inv2, { type: "Faction", faction: "enemy", value: "enemy" } as FactionComponent);

    const bullet1 = playerBulletPool.acquire(world, { x: 100, y: 100, dx: 0, dy: -100, size: 4, color: "green", ttl: 2000 });
    world.mutateComponent(bullet1, "Damage", (d) => { d.amount = 10; });

    const bullet2 = playerBulletPool.acquire(world, { x: 150, y: 100, dx: 0, dy: -100, size: 4, color: "green", ttl: 2000 });
    world.mutateComponent(bullet2, "Damage", (d) => { d.amount = 10; });

    world.addComponent(inv1, { type: "CollisionEvents", collisions: [{ otherEntity: bullet1, normalX: 0, normalY: 0, depth: 0, contactPoints: [] }], activeTriggers: [], triggersEntered: [], triggersExited: [] } as CollisionEventsComponent);
    world.addComponent(bullet1, { type: "CollisionEvents", collisions: [{ otherEntity: inv1, normalX: 0, normalY: 0, depth: 0, contactPoints: [] }], activeTriggers: [], triggersEntered: [], triggersExited: [] } as CollisionEventsComponent);
    world.addComponent(inv2, { type: "CollisionEvents", collisions: [{ otherEntity: bullet2, normalX: 0, normalY: 0, depth: 0, contactPoints: [] }], activeTriggers: [], triggersEntered: [], triggersExited: [] } as CollisionEventsComponent);
    world.addComponent(bullet2, { type: "CollisionEvents", collisions: [{ otherEntity: inv2, normalX: 0, normalY: 0, depth: 0, contactPoints: [] }], activeTriggers: [], triggersEntered: [], triggersExited: [] } as CollisionEventsComponent);

    const sim = new TestSimulationAdapter(world);
    sim.step({ t: 0, b: 0 });

    expect(explosionCount()).toBe(2);
  });

  // Case 7 — Subsequent real death after rollback
  it("Case 7: after rollback, a new legitimate death generates external side effects once", () => {
    const eventBus = world.getEventBus()!;
    const sfxList: string[] = [];
    eventBus.on("PlaySFX", (evt) => sfxList.push((evt as { name: string }).name));

    const gs = world.createEntity();
    world.addComponent(gs, { type: "GameState", score: 0, lives: 3, level: 1, invadersRemaining: 2, isGameOver: false, screenShake: null, kamikazesActive: 0, readyRemaining: 0, intermissionRemaining: 0, continueCountdownRemaining: 0, continuesRemaining: 3 } as GameStateComponent);
    const combo = world.createEntity();
    world.addComponent(combo, { type: "Combo", combo: 0, multiplier: 1, timerRemaining: 0, timerDuration: 2 } as SpaceInvadersComponentRegistry["Combo"]);

    // Invader 1 dies at tick 0
    const inv1 = world.createEntity();
    world.addComponent(inv1, { type: "Invader", points: 50, row: 0, col: 0 } as InvaderComponent);
    world.addComponent(inv1, { type: "Transform", x: 100, y: 100 } as TransformComponent);
    world.addComponent(inv1, { type: "Health", current: 10, max: 10 } as HealthComponent);
    world.addComponent(inv1, { type: "Faction", faction: "enemy", value: "enemy" } as FactionComponent);

    const bullet1 = playerBulletPool.acquire(world, { x: 100, y: 100, dx: 0, dy: -100, size: 4, color: "green", ttl: 2000 });
    world.mutateComponent(bullet1, "Damage", (d) => { d.amount = 10; });

    const sim = new TestSimulationAdapter(world);
    const rollbackBuffer = new SnapshotBuffer(10);
    rollbackBuffer.saveSnapshot(0, sim.snapshot());

    world.addComponent(inv1, { type: "CollisionEvents", collisions: [{ otherEntity: bullet1, normalX: 0, normalY: 0, depth: 0, contactPoints: [] }], activeTriggers: [], triggersEntered: [], triggersExited: [] } as CollisionEventsComponent);
    world.addComponent(bullet1, { type: "CollisionEvents", collisions: [{ otherEntity: inv1, normalX: 0, normalY: 0, depth: 0, contactPoints: [] }], activeTriggers: [], triggersEntered: [], triggersExited: [] } as CollisionEventsComponent);

    sim.step({ t: 0, b: 0 }); // Tick 0: Invader 1 dies
    expect(sfxList.filter(s => s.startsWith("explosion")).length).toBe(1);

    rollbackBuffer.saveSnapshot(1, sim.snapshot());
    sim.step({ t: 1, b: 0 }); // Tick 1

    // Rollback resimulate tick 0..1
    const rollback = new RollbackSimulation(sim, rollbackBuffer);
    const inputs = new Map<number, CompactInputFrame>();
    inputs.set(0, { t: 0, b: 0 });
    inputs.set(1, { t: 1, b: 0 });
    rollback.processRollback(0, { t: 0, b: 0 }, 1, inputs);

    // After rollback resimulation, explosion count remains 1
    expect(sfxList.filter(s => s.startsWith("explosion")).length).toBe(1);

    // Now at tick 2 (normal execution), Invader 2 dies!
    const inv2 = world.createEntity();
    world.addComponent(inv2, { type: "Invader", points: 50, row: 0, col: 1 } as InvaderComponent);
    world.addComponent(inv2, { type: "Transform", x: 150, y: 100 } as TransformComponent);
    world.addComponent(inv2, { type: "Health", current: 10, max: 10 } as HealthComponent);
    world.addComponent(inv2, { type: "Faction", faction: "enemy", value: "enemy" } as FactionComponent);

    const bullet2 = playerBulletPool.acquire(world, { x: 150, y: 100, dx: 0, dy: -100, size: 4, color: "green", ttl: 2000 });
    world.mutateComponent(bullet2, "Damage", (d) => { d.amount = 10; });

    world.addComponent(inv2, { type: "CollisionEvents", collisions: [{ otherEntity: bullet2, normalX: 0, normalY: 0, depth: 0, contactPoints: [] }], activeTriggers: [], triggersEntered: [], triggersExited: [] } as CollisionEventsComponent);
    world.addComponent(bullet2, { type: "CollisionEvents", collisions: [{ otherEntity: inv2, normalX: 0, normalY: 0, depth: 0, contactPoints: [] }], activeTriggers: [], triggersEntered: [], triggersExited: [] } as CollisionEventsComponent);

    sim.step({ t: 2, b: 0 });

    // Invader 2 death in normal execution correctly emits second explosion SFX!
    expect(sfxList.filter(s => s.startsWith("explosion")).length).toBe(2);
  });

  // Case 8 — Registered snapshot resources survive rollback (Issue #1190)
  it("Case 8: rollback restores registered snapshot resources identically (GameplayFreeze / JuiceHitStopPolicy)", () => {
    const gs = world.createEntity();
    world.addComponent(gs, { type: "GameState", score: 0, lives: 3, level: 1, invadersRemaining: 1, isGameOver: false, screenShake: null, kamikazesActive: 0, readyRemaining: 0, intermissionRemaining: 0, continueCountdownRemaining: 0, continuesRemaining: 3 } as GameStateComponent);
    const combo = world.createEntity();
    world.addComponent(combo, { type: "Combo", combo: 0, multiplier: 1, timerRemaining: 0, timerDuration: 2 } as SpaceInvadersComponentRegistry["Combo"]);

    const invader = world.createEntity();
    world.addComponent(invader, { type: "Invader", points: 50, row: 0, col: 0 } as InvaderComponent);
    world.addComponent(invader, { type: "Transform", x: 100, y: 100 } as TransformComponent);
    world.addComponent(invader, { type: "Health", current: 10, max: 10 } as HealthComponent);
    world.addComponent(invader, { type: "Faction", faction: "enemy", value: "enemy" } as FactionComponent);

    const bullet = playerBulletPool.acquire(world, { x: 100, y: 100, dx: 0, dy: -100, size: 4, color: "green", ttl: 2000 });
    world.mutateComponent(bullet, "Damage", (d) => { d.amount = 10; });

    world.addComponent(invader, { type: "CollisionEvents", collisions: [{ otherEntity: bullet, normalX: 0, normalY: 0, depth: 0, contactPoints: [] }], activeTriggers: [], triggersEntered: [], triggersExited: [] } as CollisionEventsComponent);
    world.addComponent(bullet, { type: "CollisionEvents", collisions: [{ otherEntity: invader, normalX: 0, normalY: 0, depth: 0, contactPoints: [] }], activeTriggers: [], triggersEntered: [], triggersExited: [] } as CollisionEventsComponent);

    const sim = new TestSimulationAdapter(world);
    const rollbackBuffer = new SnapshotBuffer(10);
    // Snapshot AFTER staging the collision so rollback replays the death tick
    // (same ordering as Case 2). Capturing before the CollisionEvents were
    // added would restore a world where the death never happens and the
    // resimulation compares against a timeline that never produced hit-stop.
    rollbackBuffer.saveSnapshot(0, sim.snapshot());

    sim.step({ t: 0, b: 0 }); // Tick 0: death -> "alien:destroyed" requests hit-stop

    // Premise guard: the death tick really wrote the registered freeze resource.
    // If hit-stop replay regresses, this fails here instead of comparing two
    // resource-free states.
    expect(world.getResource("GameplayFreeze")).toBeDefined();

    rollbackBuffer.saveSnapshot(1, sim.snapshot());
    sim.step({ t: 1, b: 0 }); // Tick 1

    const hashNormal = sim.hash();
    const policyNormal = world.getResource<{ priority: number; cooldownRemaining: number; active: boolean }>("JuiceHitStopPolicy");
    expect(policyNormal).toBeDefined();
    const freezeNormal = world.getResource<{ remaining?: number; source?: string }>("GameplayFreeze") ?? null;

    // Sensitivity guard: the canonical hash must notice a registered-resource
    // change. The previous hand-rolled test hash omitted `snapshotResources`
    // and passed this tamper undetected.
    const policySnapshot = { ...policyNormal! };
    world.setResource("JuiceHitStopPolicy", { ...policySnapshot, priority: 999 });
    expect(sim.hash()).not.toBe(hashNormal);
    world.setResource("JuiceHitStopPolicy", policySnapshot);
    expect(sim.hash()).toBe(hashNormal);

    const rollback = new RollbackSimulation(sim, rollbackBuffer);
    const inputs = new Map<number, CompactInputFrame>();
    inputs.set(0, { t: 0, b: 0 });
    inputs.set(1, { t: 1, b: 0 });
    rollback.processRollback(0, { t: 0, b: 0 }, 1, inputs);

    // Complete authoritative state — including registered resources — must be
    // identical after rollback + resimulation.
    expect(sim.hash()).toBe(hashNormal);
    expect(world.getResource("JuiceHitStopPolicy")).toEqual(policySnapshot);
    expect(world.getResource("GameplayFreeze") ?? null).toEqual(freezeNormal);
  });
});
