import {
  CoreComponentRegistry,
  EventBus,
  NullAudioPlayer,
  SnapshotRestore,
  SnapshotSerializer,
  System,
  SystemPhase,
  THEME_RESOURCE_KEY,
  World,
  enterGameplayFreeze,
  hashWorldSnapshot,
  type IAudioPlayer,
} from "@arcadekernel/core";
import { CombatSystem, createThemeFromGameAccents } from "@arcadekernel/gameplay-kit";
import {
  HitStopPriority,
  HitStopSystem,
  isHitStopActive,
  isHitStopSystemRegistered,
  requestHitStop,
  type JuiceHitStopPolicyState,
} from "../HitStopSystem";
import {
  AsteroidsGame,
  GeometryWarsGame,
  SpaceInvadersGame,
  SpaceInvadersCollisionSystem,
  GeometryWarsGameStateSystem,
  KineticAccumulatorSystem,
  ParticlePool as SpaceInvadersParticlePool,
  DEFAULT_CONFIG as GW_DEFAULT_CONFIG,
  registerGeometryWarsBlueprints,
  GeometryWarsEntityFactory,
  type SpaceInvadersComponentRegistry,
  type SpaceInvadersEventRegistry,
  type GeometryWarsComponentRegistry,
  type GeometryWarsEventRegistry,
} from "@arcadekernel/games";
import { AsteroidsGameClient } from "../../../asteroids/AsteroidsGameClient";
import { SpaceInvadersGameClient } from "../../../space-invaders/SpaceInvadersGameClient";
import { GeometryWarsGameClient } from "../../../geometrywars/GeometryWarsGameClient";
import { PongGame } from "../../../pong/PongGame";
import { ArkanoidGame } from "../../../arkanoid/ArkanoidGame";
import { registerHitRunFeedback } from "../../../hitandrun/systems/registerHitRunFeedback";
import { HIT_STOP_KILL_SECONDS, HIT_STOP_NORMAL_SECONDS } from "../../../hitandrun/systems/HitRunFeedbackTypes";
import { VerticalShmupGame } from "../../../vertical-shmup/VerticalShmupGame";
import { ShmupCollisionSystem } from "../../../vertical-shmup/systems/ShmupCollisionSystem";
import type { ShmupComponentRegistry, ShmupEventRegistry } from "../../../vertical-shmup/types/ShmupTypes";
import { PlatformerGame } from "../../../platformer/PlatformerGame";
import { ShogunGame } from "../../../shogun/ShogunGame";
import { ShogunTrafficSystem } from "../../../shogun/systems/ShogunTrafficSystem";
import { createDefaultShogunState, type ShogunComponentRegistry, type ShogunEventRegistry } from "../../../shogun/types/ShogunTypes";
import { StreetsGame } from "../../../streets/StreetsGame";
import { StreetsCombatRulesSystem } from "../../../streets/systems/StreetsCombatRulesSystem";
import { createDefaultStreetState, type StreetsComponentRegistry, type StreetsEventRegistry } from "../../../streets/types/StreetsTypes";
import { createVFXLabSimulation } from "../VFXVisualLabSimulation";

const FIXED_DT = 1 / 60;

class TickProbeSystem extends System<CoreComponentRegistry> {
  public ticks = 0;
  public override update(): void {
    this.ticks += 1;
  }
}

function createSilentAudio(): IAudioPlayer & { played: string[] } {
  const played: string[] = [];
  const base = new NullAudioPlayer();
  return Object.assign(base, {
    played,
    playSFX: jest.fn((id: string) => {
      played.push(id);
    }),
  });
}

describe("Canonical Juice Hit-Stop Contract Integration", () => {
  describe("1. Game composition registration & tick-0 policy initialization", () => {
    const compositionCases: Array<{
      name: string;
      boot: () => Promise<{ world: World<any, any, any>; cleanup: () => void }>;
    }> = [
      {
        name: "AsteroidsGame (headless)",
        boot: async () => {
          const g = new AsteroidsGame({ headless: true, manualLoop: true, gameOptions: { seed: 101 } });
          await g.init();
          return { world: g.getWorld(), cleanup: () => g.destroy() };
        },
      },
      {
        name: "AsteroidsGameClient",
        boot: async () => {
          const g = new AsteroidsGameClient({ headless: true, manualLoop: true, gameOptions: { seed: 101 } });
          await g.init();
          return { world: g.getWorld(), cleanup: () => g.destroy() };
        },
      },
      {
        name: "SpaceInvadersGame (headless)",
        boot: async () => {
          const g = new SpaceInvadersGame({ headless: true, manualLoop: true, gameOptions: { seed: 202 } });
          await g.init();
          return { world: g.getWorld(), cleanup: () => g.destroy() };
        },
      },
      {
        name: "SpaceInvadersGameClient",
        boot: async () => {
          const g = new SpaceInvadersGameClient({ headless: true, manualLoop: true, gameOptions: { seed: 202 } });
          await g.init();
          return { world: g.getWorld(), cleanup: () => g.destroy() };
        },
      },
      {
        name: "GeometryWarsGame (headless)",
        boot: async () => {
          const g = new GeometryWarsGame({ headless: true, gameOptions: { seed: 303 } });
          await g.init();
          return { world: g.getWorld(), cleanup: () => g.destroy() };
        },
      },
      {
        name: "GeometryWarsGameClient",
        boot: async () => {
          const g = new GeometryWarsGameClient({ headless: true, gameOptions: { seed: 303 } });
          await g.init();
          return { world: g.getWorld(), cleanup: () => g.destroy() };
        },
      },
      {
        name: "PongGame",
        boot: async () => {
          const g = new PongGame({ seed: 404 });
          await g.init();
          return { world: g.getWorld(), cleanup: () => g.destroy() };
        },
      },
      {
        name: "ArkanoidGame",
        boot: async () => {
          const g = new ArkanoidGame({ headless: true, seed: 505 });
          await g.init();
          return { world: g.getWorld(), cleanup: () => g.destroy() };
        },
      },
      {
        name: "VerticalShmupGame",
        boot: async () => {
          const g = new VerticalShmupGame({ headless: true, manualLoop: true, gameOptions: { seed: 707 } });
          await g.init();
          return { world: g.getWorld(), cleanup: () => g.destroy() };
        },
      },
      {
        name: "PlatformerGame",
        boot: async () => {
          const g = new PlatformerGame({ seed: 808 });
          await g.init();
          return { world: g.getWorld(), cleanup: () => g.destroy() };
        },
      },
      {
        name: "ShogunGame",
        boot: async () => {
          const g = new ShogunGame({ seed: 909, headless: true });
          await g.init();
          return { world: g.getWorld(), cleanup: () => g.destroy() };
        },
      },
      {
        name: "StreetsGame",
        boot: async () => {
          const g = new StreetsGame({ seed: 1010, headless: true });
          await g.init();
          return { world: g.getWorld(), cleanup: () => g.destroy() };
        },
      },
      {
        name: "VFXVisualLabSimulation",
        boot: async () => {
          const sim = createVFXLabSimulation({
            profile: "arcade-neon",
            juiceLevel: 1,
            lowStimulation: false,
            simulateMotion: false,
          });
          return { world: sim.world, cleanup: () => {} };
        },
      },
    ];

    it.each(compositionCases)(
      "$name registers exactly one HitStopSystem and initializes JuiceHitStopPolicy at boot",
      async ({ boot }) => {
        const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
        const { world, cleanup } = await boot();
        try {
          expect(isHitStopSystemRegistered(world)).toBe(true);
          const hitStopInstances = world.schedule
            .getSystems()
            .filter((s) => s instanceof HitStopSystem);
          expect(hitStopInstances).toHaveLength(1);
          expect(world.isSnapshotResourceRegistered("JuiceHitStopPolicy")).toBe(true);
          expect(world.getResource("JuiceHitStopPolicy")).toEqual({
            priority: 0,
            cooldownRemaining: 0,
            active: false,
          });
        } finally {
          cleanup();
          warnSpy.mockRestore();
        }
      }
    );

    it("standalone registerHitRunFeedback initializes HitStopSystem once and stays idempotent", () => {
      const world = new World<CoreComponentRegistry>();
      world.setResource("EventBus", new EventBus());
      registerHitRunFeedback(world);
      registerHitRunFeedback(world);

      const hitStopInstances = world.schedule.getSystems().filter((s) => s instanceof HitStopSystem);
      expect(hitStopInstances).toHaveLength(1);
      expect(world.isSnapshotResourceRegistered("JuiceHitStopPolicy")).toBe(true);
    });
  });

  describe("2. Space Invaders real combat pipeline arbitration", () => {
    function createSpaceInvadersCombatWorld() {
      const world = new World<SpaceInvadersComponentRegistry, SpaceInvadersEventRegistry>();
      const eventBus = new EventBus<SpaceInvadersEventRegistry>();
      world.setResource("EventBus", eventBus);
      world.setResource("GameConfig", {
        PARTICLE_TTL_BASE: 0.3,
        COMBO_TIMEOUT: 2000,
        MAX_MULTIPLIER: 10,
      });
      world.addSystem(new HitStopSystem<SpaceInvadersComponentRegistry, SpaceInvadersEventRegistry>(), {
        phase: SystemPhase.Simulation,
        priority: 100,
      });
      world.addSystem(new CombatSystem<SpaceInvadersComponentRegistry, SpaceInvadersEventRegistry>(), {
        phase: SystemPhase.Collision,
      });
      world.addSystem(new SpaceInvadersCollisionSystem(new SpaceInvadersParticlePool()), {
        phase: SystemPhase.GameRules,
      });

      const gs = world.createEntity();
      world.addComponent(gs, {
        type: "GameState",
        score: 0,
        lives: 3,
        level: 1,
        invadersRemaining: 2,
        isGameOver: false,
        screenShake: null,
        kamikazesActive: 0,
        readyRemaining: 0,
        intermissionRemaining: 0,
        continueCountdownRemaining: 0,
        continuesRemaining: 3,
      });
      const combo = world.createEntity();
      world.addComponent(combo, {
        type: "Combo",
        combo: 0,
        multiplier: 1,
        timerRemaining: 0,
        timerDuration: 2,
      });

      return { world, eventBus };
    }

    it("routes non-lethal alien:hit as LOW (20 ms) so lethal alien:destroyed (NORMAL, 40 ms) can preempt it", () => {
      const { world } = createSpaceInvadersCombatWorld();

      // 1. Non-lethal invader hit: 1 damage against 5 HP invader
      const invaderA = world.createEntity();
      world.addComponent(invaderA, { type: "Invader", row: 0, col: 0, points: 30 });
      world.addComponent(invaderA, { type: "Health", current: 5, max: 5 });
      world.addComponent(invaderA, { type: "Faction", faction: "enemy", value: "enemy" });
      world.addComponent(invaderA, { type: "Transform", x: 100, y: 100, rotation: 0, scaleX: 1, scaleY: 1, worldX: 100, worldY: 100, worldRotation: 0, worldScaleX: 1, worldScaleY: 1, dirty: false });
      world.addComponent(invaderA, { type: "Render", shape: "invader", size: 20, color: "#fff", visible: true, opacity: 1, order: 0, rotation: 0, angularVelocity: 0, hitFlashFrames: 0 });

      const bulletA = world.createEntity();
      world.addComponent(bulletA, { type: "PlayerBullet" });
      world.addComponent(bulletA, { type: "Damage", amount: 1, category: "player_bullet", friendlyFire: false, consumption: "destroy-entity" });
      world.addComponent(bulletA, { type: "Faction", faction: "player", value: "player" });
      world.addComponent(bulletA, { type: "Transform", x: 100, y: 100, rotation: 0, scaleX: 1, scaleY: 1, worldX: 100, worldY: 100, worldRotation: 0, worldScaleX: 1, worldScaleY: 1, dirty: false });

      world.addComponent(invaderA, { type: "CollisionEvents", collisions: [{ otherEntity: bulletA, normalX: 0, normalY: 0, depth: 0, contactPoints: [] }], activeTriggers: [], triggersEntered: [], triggersExited: [] });
      world.addComponent(bulletA, { type: "CollisionEvents", collisions: [{ otherEntity: invaderA, normalX: 0, normalY: 0, depth: 0, contactPoints: [] }], activeTriggers: [], triggersEntered: [], triggersExited: [] });

      world.update(FIXED_DT);

      // Catalog "alien:hit" owns the freeze (20ms, LOW) — not a duplicate 30ms NORMAL call.
      expect(world.getResource<{ remaining?: number; source?: string }>("GameplayFreeze")).toEqual({
        remaining: 0.02,
        source: "juice",
      });
      expect(world.getResource<JuiceHitStopPolicyState>("JuiceHitStopPolicy")).toMatchObject({
        active: true,
        priority: HitStopPriority.LOW,
      });

      // Wait until the 20ms freeze expires into cooldown (50ms cooldown, LOW priority).
      world.update(FIXED_DT);
      world.update(FIXED_DT);
      expect(world.getResource("GameplayFreeze")).toBeUndefined();
      expect(world.getResource<JuiceHitStopPolicyState>("JuiceHitStopPolicy")).toMatchObject({
        active: false,
        priority: HitStopPriority.LOW,
      });

      // 2. Lethal hit during LOW cooldown: NORMAL alien:destroyed (40 ms) MUST preempt LOW.
      const invaderB = world.createEntity();
      world.addComponent(invaderB, { type: "Invader", row: 0, col: 1, points: 30 });
      world.addComponent(invaderB, { type: "Health", current: 1, max: 1 });
      world.addComponent(invaderB, { type: "Faction", faction: "enemy", value: "enemy" });
      world.addComponent(invaderB, { type: "Transform", x: 150, y: 100, rotation: 0, scaleX: 1, scaleY: 1, worldX: 150, worldY: 100, worldRotation: 0, worldScaleX: 1, worldScaleY: 1, dirty: false });
      world.addComponent(invaderB, { type: "Render", shape: "invader", size: 20, color: "#fff", visible: true, opacity: 1, order: 0, rotation: 0, angularVelocity: 0, hitFlashFrames: 0 });

      const bulletB = world.createEntity();
      world.addComponent(bulletB, { type: "PlayerBullet" });
      world.addComponent(bulletB, { type: "Damage", amount: 5, category: "player_bullet", friendlyFire: false, consumption: "destroy-entity" });
      world.addComponent(bulletB, { type: "Faction", faction: "player", value: "player" });
      world.addComponent(bulletB, { type: "Transform", x: 150, y: 100, rotation: 0, scaleX: 1, scaleY: 1, worldX: 150, worldY: 100, worldRotation: 0, worldScaleX: 1, worldScaleY: 1, dirty: false });

      world.addComponent(invaderB, { type: "CollisionEvents", collisions: [{ otherEntity: bulletB, normalX: 0, normalY: 0, depth: 0, contactPoints: [] }], activeTriggers: [], triggersEntered: [], triggersExited: [] });
      world.addComponent(bulletB, { type: "CollisionEvents", collisions: [{ otherEntity: invaderB, normalX: 0, normalY: 0, depth: 0, contactPoints: [] }], activeTriggers: [], triggersEntered: [], triggersExited: [] });

      world.update(FIXED_DT);

      expect(world.getResource<{ remaining?: number; source?: string }>("GameplayFreeze")).toEqual({
        remaining: 0.04,
        source: "juice",
      });
      expect(world.getResource<JuiceHitStopPolicyState>("JuiceHitStopPolicy")).toMatchObject({
        active: true,
        priority: HitStopPriority.NORMAL,
      });
    });

    it("protects boss:hit (HIGH, 50 ms) from being shortened by a concurrent alien:hit (LOW)", () => {
      const { world } = createSpaceInvadersCombatWorld();

      const boss = world.createEntity();
      world.addComponent(boss, { type: "Boss", hp: 10, maxHp: 10, timer: 0, phase: 1 });
      world.addComponent(boss, { type: "Health", current: 10, max: 10 });
      world.addComponent(boss, { type: "Faction", faction: "enemy", value: "enemy" });
      world.addComponent(boss, { type: "Transform", x: 200, y: 80, rotation: 0, scaleX: 1, scaleY: 1, worldX: 200, worldY: 80, worldRotation: 0, worldScaleX: 1, worldScaleY: 1, dirty: false });
      world.addComponent(boss, { type: "Render", shape: "boss", size: 40, color: "#f0f", visible: true, opacity: 1, order: 0, rotation: 0, angularVelocity: 0, hitFlashFrames: 0 });

      const bullet = world.createEntity();
      world.addComponent(bullet, { type: "PlayerBullet" });
      world.addComponent(bullet, { type: "Damage", amount: 1, category: "player_bullet", friendlyFire: false, consumption: "destroy-entity" });
      world.addComponent(bullet, { type: "Faction", faction: "player", value: "player" });
      world.addComponent(bullet, { type: "Transform", x: 200, y: 80, rotation: 0, scaleX: 1, scaleY: 1, worldX: 200, worldY: 80, worldRotation: 0, worldScaleX: 1, worldScaleY: 1, dirty: false });

      world.addComponent(boss, { type: "CollisionEvents", collisions: [{ otherEntity: bullet, normalX: 0, normalY: 0, depth: 0, contactPoints: [] }], activeTriggers: [], triggersEntered: [], triggersExited: [] });
      world.addComponent(bullet, { type: "CollisionEvents", collisions: [{ otherEntity: boss, normalX: 0, normalY: 0, depth: 0, contactPoints: [] }], activeTriggers: [], triggersEntered: [], triggersExited: [] });

      world.update(FIXED_DT);

      expect(world.getResource<{ remaining?: number; source?: string }>("GameplayFreeze")).toEqual({
        remaining: 0.05,
        source: "juice",
      });
      expect(world.getResource<JuiceHitStopPolicyState>("JuiceHitStopPolicy")?.priority).toBe(HitStopPriority.HIGH);

      // Lower-priority request while boss freeze is active must be rejected.
      expect(requestHitStop(world, 20, HitStopPriority.LOW)).toBe(false);
      expect(world.getResource<{ remaining?: number }>("GameplayFreeze")?.remaining).toBe(0.05);
    });
  });

  describe("3. Hit & Run real Schedule integration & same-tick lethal escalation", () => {
    it("escalates same-tick combat:hit + combat:death to HIGH kill hit-stop and expires/re-arms through Schedule", () => {
      const world = new World<CoreComponentRegistry>();
      const bus = new EventBus();
      world.setResource("EventBus", bus);

      const probe = new TickProbeSystem();
      world.addSystem(probe, { phase: SystemPhase.Simulation, priority: 0 });
      registerHitRunFeedback(world);

      const cam = world.createEntity();
      world.addComponent(cam, {
        type: "Camera2D",
        isMain: true,
        x: 0,
        y: 0,
        targetX: 0,
        targetY: 0,
        zoom: 1,
      });

      const enemy = world.createEntity();
      world.addComponent(enemy, {
        type: "Transform",
        x: 100,
        y: 200,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        worldX: 100,
        worldY: 200,
        worldRotation: 0,
        worldScaleX: 1,
        worldScaleY: 1,
        dirty: false,
      });

      // Mirror HitRunMeleeSystem / ComboMeleeSystem / HitRunCombatSystem on a kill:
      // both combat:hit and combat:death arrive in the same tick.
      bus.emit("combat:hit", {
        targetEntity: enemy,
        amount: 3,
        remainingHealth: 0,
        category: "melee",
      });
      bus.emit("combat:death", {
        entity: enemy,
        category: "melee",
      });

      // Tick 1: GameRules runs HitRunFeedbackSystem (no active freeze at tick start).
      world.update(FIXED_DT);
      expect(probe.ticks).toBe(1);
      expect(isHitStopActive(world)).toBe(true);
      expect(world.getResource<{ remaining?: number }>("GameplayFreeze")?.remaining).toBeCloseTo(
        HIT_STOP_KILL_SECONDS,
        5
      );
      expect(world.getResource<JuiceHitStopPolicyState>("JuiceHitStopPolicy")?.priority).toBe(
        HitStopPriority.HIGH
      );

      // Step through the 100ms freeze (7 frames at 60Hz including IEEE-754 expiry tick).
      // Probe must stay frozen across all 7 ticks.
      for (let i = 0; i < 7; i++) {
        world.update(FIXED_DT);
      }
      expect(probe.ticks).toBe(1);
      expect(world.getResource("GameplayFreeze")).toBeUndefined();
      expect(world.getResource<JuiceHitStopPolicyState>("JuiceHitStopPolicy")).toMatchObject({
        active: false,
        priority: HitStopPriority.HIGH,
      });

      // Next tick resumes gameplay AND drains cooldown inside HitStopSystem.
      world.update(FIXED_DT);
      expect(probe.ticks).toBe(2);

      // Wait out remainder of 50ms cooldown (2 more ticks at 60Hz -> 3 total).
      for (let i = 0; i < 2; i++) {
        world.update(FIXED_DT);
      }
      expect(world.getResource<JuiceHitStopPolicyState>("JuiceHitStopPolicy")).toEqual({
        active: false,
        cooldownRemaining: 0,
        priority: 0,
      });

      // Subsequent NORMAL hit is accepted again and applies HIT_STOP_NORMAL_SECONDS.
      bus.emit("combat:hit", {
        targetEntity: enemy,
        amount: 1,
        remainingHealth: 3,
        category: "melee",
      });
      world.update(FIXED_DT);
      expect(world.getResource<{ remaining?: number }>("GameplayFreeze")?.remaining).toBeCloseTo(
        HIT_STOP_NORMAL_SECONDS,
        5
      );
    });
  });

  describe("4. General-purpose freeze isolation", () => {
    it("expires general freeze cleanly without HitStopSystem and prevents cross-owner override", () => {
      const bareWorld = new World<CoreComponentRegistry>();
      const probe = new TickProbeSystem();
      bareWorld.addSystem(probe, { phase: SystemPhase.Simulation });

      enterGameplayFreeze(bareWorld, 0.03);
      expect(bareWorld.getResource("GameplayFreeze")).toEqual({ remaining: 0.03, source: "general" });

      bareWorld.update(0.02);
      expect(probe.ticks).toBe(0);
      bareWorld.update(0.02);
      expect(probe.ticks).toBe(0);
      expect(bareWorld.getResource("GameplayFreeze")).toBeUndefined();
      bareWorld.update(0.02);
      expect(probe.ticks).toBe(1);

      // With HitStopSystem: general freeze cannot override active Juice freeze,
      // and CRITICAL Juice cannot override active/indefinite general freeze.
      const juiceWorld = new World<CoreComponentRegistry>();
      juiceWorld.addSystem(new HitStopSystem(), { phase: SystemPhase.Simulation, priority: 100 });

      expect(requestHitStop(juiceWorld, 50, HitStopPriority.LOW)).toBe(true);
      enterGameplayFreeze(juiceWorld, 0.5, "general");
      expect(juiceWorld.getResource("GameplayFreeze")).toEqual({ remaining: 0.05, source: "juice" });

      juiceWorld.update(0.05);
      expect(juiceWorld.getResource("GameplayFreeze")).toBeUndefined();

      enterGameplayFreeze(juiceWorld, undefined, "general");
      expect(requestHitStop(juiceWorld, 200, HitStopPriority.CRITICAL)).toBe(false);
      expect(juiceWorld.getResource("GameplayFreeze")).toEqual({ remaining: undefined, source: "general" });
    });
  });

  describe("5. Rollback re-simulation parity for Asteroids & Geometry Wars hit-stop producers", () => {
    it("replays Asteroids ship:damage hit-stop during isReSimulating without diverging snapshot hash", async () => {
      const game = new AsteroidsGame({ headless: true, manualLoop: true, gameOptions: { seed: 4242 } });
      await game.init();
      try {
        const world = game.getWorld();
        const ship = world.query("Ship")[0]!;
        const baseline = SnapshotSerializer.snapshot(world);

        // Normal simulation frame emitting combat:hit on Ship
        world.isReSimulating = false;
        world.getEventBus()!.emit("combat:hit", {
          targetEntity: ship,
          sourceEntity: ship,
          amount: 1,
          remainingHealth: 2,
        });
        const normalHash = hashWorldSnapshot(SnapshotSerializer.snapshot(world));
        expect(world.getResource<{ remaining?: number; source?: string }>("GameplayFreeze")).toEqual({
          remaining: 0.15,
          source: "juice",
        });

        // Restore pre-hit snapshot and replay under isReSimulating = true
        SnapshotRestore.restore(world, baseline);
        world.isReSimulating = true;
        world.getEventBus()!.emit("combat:hit", {
          targetEntity: ship,
          sourceEntity: ship,
          amount: 1,
          remainingHealth: 2,
        });
        const resimHash = hashWorldSnapshot(SnapshotSerializer.snapshot(world));

        expect(resimHash).toBe(normalHash);
        expect(world.getResource<{ remaining?: number; source?: string }>("GameplayFreeze")).toEqual({
          remaining: 0.15,
          source: "juice",
        });
      } finally {
        game.destroy();
      }
    });

    it("replays Geometry Wars enemy:destroyed, bomb:trigger, and player:death hit-stop during isReSimulating while suppressing shake & audio", () => {
      const audio = createSilentAudio();
      const world = new World<GeometryWarsComponentRegistry, GeometryWarsEventRegistry>();
      const bus = new EventBus<GeometryWarsEventRegistry>();
      world.setResource("EventBus", bus);
      world.setResource("AudioPlayer", audio);
      world.setResource("Audio", audio);
      world.setResource("GameConfig", { ...GW_DEFAULT_CONFIG });
      world.setResource(THEME_RESOURCE_KEY, createThemeFromGameAccents("geometrywars"));

      registerGeometryWarsBlueprints(world);
      world.addSystem(new HitStopSystem<GeometryWarsComponentRegistry, GeometryWarsEventRegistry>(), {
        phase: SystemPhase.Simulation,
        priority: 100,
      });
      world.addSystem(new KineticAccumulatorSystem(), { phase: SystemPhase.Simulation });
      world.addSystem(new GeometryWarsGameStateSystem(), { phase: SystemPhase.GameRules });

      const stateEnt = world.createEntity();
      world.addComponent(stateEnt, {
        type: "GeometryWarsState",
        score: 0,
        lives: 3,
        bombs: 3,
        wave: 1,
        isGameOver: false,
        gameTime: 0,
      });
      const cam = world.createEntity();
      world.addComponent(cam, {
        type: "Camera2D",
        isMain: true,
        x: 0,
        y: 0,
        targetX: 0,
        targetY: 0,
        zoom: 1,
      });
      const player = GeometryWarsEntityFactory.createPlayer(world, 400, 300);
      const enemy = GeometryWarsEntityFactory.createSeeker(world, 430, 300);

      const snapshotBefore = SnapshotSerializer.snapshot(world);

      // 1. Enemy destroyed during resimulation -> 50ms NORMAL freeze replayed, no audio/shake
      world.isReSimulating = true;
      bus.emit("combat:death", { entity: enemy });
      expect(world.getResource<{ remaining?: number; source?: string }>("GameplayFreeze")).toEqual({
        remaining: 0.05,
        source: "juice",
      });
      expect(audio.played).toHaveLength(0);
      expect(world.getResource("ScreenShake")).toBeUndefined();

      // 2. Bomb trigger during resimulation -> 200ms CRITICAL preempts NORMAL freeze, no audio/shake
      SnapshotRestore.restore(world, snapshotBefore);
      world.isReSimulating = true;
      world.mutateComponent(player, "KineticAccumulator", (k) => {
        k.storedEnergy = 100;
        k.isBurstReady = true;
      });
      world.mutateComponent(player, "Player", (p) => {
        p.useBomb = true;
      });
      world.update(FIXED_DT);
      expect(world.getResource<{ remaining?: number; source?: string }>("GameplayFreeze")).toEqual({
        remaining: 0.2,
        source: "juice",
      });
      expect(audio.played).toHaveLength(0);
      expect(world.getResource("ScreenShake")).toBeUndefined();

      // 3. Player death during resimulation -> 250ms CRITICAL freeze replayed, no audio/shake
      SnapshotRestore.restore(world, snapshotBefore);
      world.isReSimulating = true;
      bus.emit("combat:death", { entity: player });
      expect(world.getResource<{ remaining?: number; source?: string }>("GameplayFreeze")).toEqual({
        remaining: 0.25,
        source: "juice",
      });
      expect(audio.played).toHaveLength(0);
      expect(world.getResource("ScreenShake")).toBeUndefined();
    });
  });

  describe("6. Missing HitStopSystem registration fails loudly for concrete producers", () => {
    it("warns and leaves no stranded GameplayFreeze/policy state when Shogun, Streets, or Shmup run without HitStopSystem", () => {
      const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
      try {
        // ShogunTrafficSystem
        const shogunWorld = new World<ShogunComponentRegistry, ShogunEventRegistry>();
        shogunWorld.setResource("EventBus", new EventBus<ShogunEventRegistry>());
        shogunWorld.setResource("ShogunTrack", []);
        const shogunMeta = shogunWorld.createEntity();
        shogunWorld.addComponent(shogunMeta, {
          type: "MetaState",
          score: 0,
          bestScore: 0,
          lives: 3,
          maxLives: 3,
          wave: 1,
          tick: 0,
          outcome: "none",
          combo: 0,
          secondaryValue: 0,
          elapsed: 0,
        });
        const shogunState = shogunWorld.createEntity();
        shogunWorld.addComponent(shogunState, createDefaultShogunState({ playerZ: 1000, speed: 3000 }));
        const obstacle = shogunWorld.createEntity();
        shogunWorld.addComponent(obstacle, {
          type: "RoadObstacle",
          kind: "cart",
          laneX: 0,
          z: 1000,
          speed: 0,
          halfWidth: 0.4,
          variant: 0,
          passed: false,
          walkDir: 0,
        });
        shogunWorld.addSystem(new ShogunTrafficSystem(), { phase: SystemPhase.Simulation });
        shogunWorld.update(FIXED_DT);

        expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("no HitStopSystem is registered"));
        expect(shogunWorld.getResource("GameplayFreeze")).toBeUndefined();
        expect(shogunWorld.getResource("JuiceHitStopPolicy")).toBeUndefined();

        warnSpy.mockClear();

        // StreetsCombatRulesSystem
        const streetsWorld = new World<StreetsComponentRegistry, StreetsEventRegistry>();
        streetsWorld.setResource("EventBus", new EventBus<StreetsEventRegistry>());
        const streetState = streetsWorld.createEntity();
        streetsWorld.addComponent(streetState, createDefaultStreetState(0));
        const fighter = streetsWorld.createEntity();
        streetsWorld.addComponent(fighter, { type: "Transform", x: 100, y: 100, rotation: 0, scaleX: 1, scaleY: 1, worldX: 100, worldY: 100, worldRotation: 0, worldScaleX: 1, worldScaleY: 1, dirty: false });
        streetsWorld.addComponent(fighter, {
          type: "Fighter",
          team: "player",
          archetype: "hero",
          name: "Hero",
          z: 200,
          y: 0,
          vy: 0,
          facing: 1,
          hp: 100,
          maxHp: 100,
          ghostHp: 100,
          action: "attack",
          attackKind: "jab",
          actionTimer: 0.05,
          actionDuration: 0.2,
          hitApplied: false,
          comboStep: 1,
          comboWindow: 0,
          weaponHits: 0,
          walkPhase: 0,
          hitFlash: 0,
          invuln: 0,
          aiCooldown: 0,
          telegraph: 0,
          flankSide: 1,
          squashX: 1,
          squashY: 1,
        });
        const streetProp = streetsWorld.createEntity();
        streetsWorld.addComponent(streetProp, { type: "Transform", x: 120, y: 100, rotation: 0, scaleX: 1, scaleY: 1, worldX: 120, worldY: 100, worldRotation: 0, worldScaleX: 1, worldScaleY: 1, dirty: false });
        streetsWorld.addComponent(streetProp, {
          type: "StreetProp",
          kind: "crate",
          z: 200,
          hp: 50,
          maxHp: 50,
          hitFlash: 0,
          drop: "none",
        });
        streetsWorld.addSystem(new StreetsCombatRulesSystem(), { phase: SystemPhase.Collision });
        streetsWorld.update(FIXED_DT);

        expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("no HitStopSystem is registered"));
        expect(streetsWorld.getResource("GameplayFreeze")).toBeUndefined();
        expect(streetsWorld.getResource("JuiceHitStopPolicy")).toBeUndefined();

        warnSpy.mockClear();

        // ShmupCollisionSystem
        const shmupWorld = new World<ShmupComponentRegistry, ShmupEventRegistry>();
        const shmupBus = new EventBus<ShmupEventRegistry>();
        shmupWorld.setResource("EventBus", shmupBus);
        shmupWorld.addSystem(new ShmupCollisionSystem(), { phase: SystemPhase.GameRules });
        const shmupPlayer = shmupWorld.createEntity();
        shmupWorld.addComponent(shmupPlayer, { type: "ShmupPlayer", deathPending: false });
        shmupWorld.addComponent(shmupPlayer, { type: "Health", current: 3, max: 3, invulnerableRemaining: 0 });
        shmupWorld.addComponent(shmupPlayer, { type: "Render", shape: "player", size: 20, color: "#fff", visible: true, opacity: 1, order: 0, rotation: 0, angularVelocity: 0, hitFlashFrames: 0 });
        shmupWorld.update(FIXED_DT);
        shmupBus.emit("combat:hit", { targetEntity: shmupPlayer, sourceEntity: shmupPlayer, amount: 1, remainingHealth: 2 });

        expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("no HitStopSystem is registered"));
        expect(shmupWorld.getResource("GameplayFreeze")).toBeUndefined();
        expect(shmupWorld.getResource("JuiceHitStopPolicy")).toBeUndefined();
      } finally {
        warnSpy.mockRestore();
      }
    });
  });
});
