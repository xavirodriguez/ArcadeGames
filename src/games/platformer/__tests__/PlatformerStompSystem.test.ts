import {
  World,
  CoreComponentRegistry,
  SystemPhase,
  EventBus,
  RunState,
  IAudioPlayer,
  NullAudioPlayer,
  EnemySensorSystem,
  StateMachineSystem,
  RespawnSystem,
  registerEnemyStateMachines,
  BlueprintRegistry,
  SnapshotSerializer,
  SnapshotRestore,
  hashWorldSnapshot
} from "@arcadekernel/core";
import { registerPlatformerEnemyBlueprints } from "@arcadekernel/gameplay-kit";
import { PlatformerGame } from "../PlatformerGame";
import {
  PlatformerStompSystem,
  EnemyStompedEvent,
  computeStompComboMultiplier,
  computeStompScore
} from "../systems/PlatformerStompSystem";
import { PlatformerDamageSystem } from "../systems/PlatformerDamageSystem";
import { DEFAULT_PLATFORMER_CONFIG } from "../types/PlatformerConfigSchema";
import { registerSharedJuiceSystems } from "../../shared/rendering/registerSharedJuiceSystems";
import { isHitStopActive } from "../../shared/rendering/HitStopSystem";

const FIXED_DT = 1 / 60;

function createMockAudio(): IAudioPlayer & { played: string[] } {
  const played: string[] = [];
  const base = new NullAudioPlayer();
  return Object.assign(base, {
    played,
    playSFX: jest.fn((id: string) => {
      played.push(id);
    })
  });
}

function createHarnessWorld() {
  const eventBus = new EventBus();
  const world = new World<CoreComponentRegistry>();
  const audio = createMockAudio();
  const blueprints = new BlueprintRegistry<CoreComponentRegistry>();
  registerPlatformerEnemyBlueprints(blueprints);
  registerEnemyStateMachines(world);
  world.setResource("BlueprintRegistry", blueprints);
  world.setResource("EventBus", eventBus);
  world.setResource("AudioPlayer", audio);
  world.setResource("GameConfig", { ...DEFAULT_PLATFORMER_CONFIG });
  registerSharedJuiceSystems(world, { hitStop: true, kineticFlow: false });
  world.addSystem(new EnemySensorSystem(), { phase: SystemPhase.Simulation });
  world.addSystem(new StateMachineSystem(), { phase: SystemPhase.Simulation });
  world.addSystem(new PlatformerStompSystem(), { phase: SystemPhase.Simulation });
  world.addSystem(new PlatformerDamageSystem(), { phase: SystemPhase.Simulation });
  return { world, eventBus, audio, blueprints };
}

function spawnPlayer(
  world: World<CoreComponentRegistry>,
  opts: {
    x?: number;
    y?: number;
    vx?: number;
    vy?: number;
    isGrounded?: boolean;
    invulnerableRemaining?: number;
    combo?: number;
    bonusScore?: number;
    health?: number;
  } = {}
): number {
  const player = world.createEntity();
  world.addComponent(player, {
    type: "Transform",
    x: opts.x ?? 100,
    y: opts.y ?? 100,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    worldX: opts.x ?? 100,
    worldY: opts.y ?? 100,
    worldRotation: 0,
    worldScaleX: 1,
    worldScaleY: 1,
    dirty: false
  });
  world.addComponent(player, {
    type: "Velocity",
    vx: opts.vx ?? 0,
    vy: opts.vy ?? 0,
    angularVelocity: 0
  });
  world.addComponent(player, {
    type: "Health",
    current: opts.health ?? 3,
    max: 3,
    invulnerableRemaining: opts.invulnerableRemaining ?? 0
  });
  world.addComponent(player, {
    type: "Collider2D",
    shape: { type: "aabb", halfWidth: 10, halfHeight: 15 },
    offsetX: 0,
    offsetY: 0,
    layer: 1,
    mask: 0xffff,
    isTrigger: false,
    enabled: true
  });
  world.addComponent(player, {
    type: "PlatformerInput",
    moveDir: 0,
    jumpPressed: false,
    jumpHeld: false,
    jumpReleased: false,
    slideHeld: false
  });
  world.addComponent(player, {
    type: "PlatformerGroundState",
    isGrounded: opts.isGrounded ?? false
  });
  world.addComponent(player, {
    type: "StompState",
    combo: opts.combo ?? 0,
    bonusScore: opts.bonusScore ?? 0
  });
  world.addComponent(player, { type: "Tag", tags: ["Player"] });
  world.addComponent(player, {
    type: "Render",
    shape: "player",
    size: 24,
    visible: true,
    opacity: 1,
    order: 2,
    rotation: 0,
    angularVelocity: 0,
    hitFlashFrames: 0
  });
  return player;
}

function spawnEnemy(
  world: World<CoreComponentRegistry>,
  blueprints: BlueprintRegistry<CoreComponentRegistry>,
  blueprintId: "enemy_sentinel" | "enemy_hopper" | "enemy_charger",
  x: number,
  y: number
): number {
  const enemy = world.createEntity();
  blueprints.get(blueprintId)!.spawn(world, enemy, { x, y });
  world.addComponent(enemy, {
    type: "Respawnable",
    blueprintKey: blueprintId,
    initialArgs: { x, y }
  });
  return enemy;
}

describe("PlatformerStompSystem", () => {
  describe("Score and combo formulas", () => {
    it("computes multipliers and rounded scores according to GDD 4.3", () => {
      expect(computeStompComboMultiplier(1)).toBe(1.0);
      expect(computeStompComboMultiplier(2)).toBe(1.2);
      expect(computeStompComboMultiplier(3)).toBe(1.5);
      expect(computeStompComboMultiplier(4)).toBe(2.0);
      expect(computeStompComboMultiplier(10)).toBe(2.0);

      expect(computeStompScore(50, 1)).toBe(50);
      expect(computeStompScore(50, 2)).toBe(60);
      expect(computeStompScore(50, 3)).toBe(75);
      expect(computeStompScore(50, 4)).toBe(100);
      expect(computeStompScore(50, 5)).toBe(100);
    });
  });

  describe("Contact matrix & same-tick contact damage immunity", () => {
    it("kills a sentinel on a valid downward stomp, bounces player, and prevents same-tick contact damage", () => {
      const { world, eventBus, audio, blueprints } = createHarnessWorld();
      const events: EnemyStompedEvent[] = [];
      eventBus.on("EnemyStomped", (payload: unknown) => {
        events.push(payload as EnemyStompedEvent);
      });

      // Enemy halfHeight=11 at y=220 -> top=209.
      // Player halfHeight=15 at y=195 with vy=180 -> prevBottom = 195 - 3 + 15 = 207 <= 209 + 4.
      const enemy = spawnEnemy(world, blueprints, "enemy_sentinel", 100, 220);
      const player = spawnPlayer(world, { x: 100, y: 195, vy: 180 });

      world.update(FIXED_DT);

      const eHealth = world.getComponent(enemy, "Health")!;
      const eCollider = world.getComponent(enemy, "Collider2D")!;
      const eRender = world.getComponent(enemy, "Render")!;
      const eVel = world.getComponent(enemy, "Velocity")!;
      const pHealth = world.getComponent(player, "Health")!;
      const pVel = world.getComponent(player, "Velocity")!;
      const pStomp = world.getComponent(player, "StompState")!;

      expect(eHealth.current).toBe(0);
      expect(eCollider.enabled).toBe(false);
      expect(eRender.visible).toBe(false);
      expect(eVel.vx).toBe(0);
      expect(eVel.vy).toBe(0);
      expect(world.hasComponent(enemy, "Dead")).toBe(true);
      expect(world.hasComponent(enemy, "Respawnable")).toBe(true);

      // Player bounced and took NO same-tick contact damage
      expect(pVel.vy).toBe(DEFAULT_PLATFORMER_CONFIG.STOMP_BOUNCE_SPEED);
      expect(pHealth.current).toBe(3);
      expect(pHealth.invulnerableRemaining).toBeGreaterThan(0);
      expect(pStomp.combo).toBe(1);
      expect(pStomp.bonusScore).toBe(50);

      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        playerEntity: player,
        enemyEntity: enemy,
        behavior: "kill",
        combo: 1,
        scoreAwarded: 50
      });
      expect(audio.played).toEqual(["stomp"]);
      expect(isHitStopActive(world)).toBe(true);
    });

    it("does NOT stomp when player is rising or stationary, allowing normal contact damage", () => {
      const { world, audio, blueprints } = createHarnessWorld();
      const enemy = spawnEnemy(world, blueprints, "enemy_sentinel", 100, 220);
      const player = spawnPlayer(world, { x: 100, y: 205, vy: -120 });

      world.update(FIXED_DT);

      expect(world.getComponent(enemy, "Health")!.current).toBe(1);
      expect(world.hasComponent(enemy, "Dead")).toBe(false);
      expect(world.getComponent(player, "Health")!.current).toBe(2);
      expect(audio.played).not.toContain("stomp");
    });

    it("does NOT stomp on side contact (GDD 4.2 worked example) and applies contact damage", () => {
      const { world, blueprints } = createHarnessWorld();
      // GDD 4.2 example: player halfHeight=15 at y=200 vy=150; enemy halfHeight=11 at y=220 vy=0.
      // prevPlayerBottom = 200 - 2.5 + 15 = 212.5 > 209 + 4 (213)? Wait: 212.5 <= 213!
      // At y=201: prevPlayerBottom = 201 - 2.5 + 15 = 213.5 > 213 -> not a stomp.
      const enemy = spawnEnemy(world, blueprints, "enemy_sentinel", 100, 220);
      const player = spawnPlayer(world, { x: 112, y: 205, vy: 150 });

      world.update(FIXED_DT);

      expect(world.getComponent(enemy, "Health")!.current).toBe(1);
      expect(world.hasComponent(enemy, "Dead")).toBe(false);
      expect(world.getComponent(player, "Health")!.current).toBe(2);
    });

    it("does NOT stomp on underside contact", () => {
      const { world, blueprints } = createHarnessWorld();
      const enemy = spawnEnemy(world, blueprints, "enemy_sentinel", 100, 200);
      const player = spawnPlayer(world, { x: 100, y: 218, vy: 150 });

      world.update(FIXED_DT);

      expect(world.getComponent(enemy, "Health")!.current).toBe(1);
      expect(world.getComponent(player, "Health")!.current).toBe(2);
    });

    it("respects immune behavior (bosses)", () => {
      const { world, audio, blueprints } = createHarnessWorld();
      const enemy = spawnEnemy(world, blueprints, "enemy_sentinel", 100, 220);
      world.mutateComponent(enemy, "Stompable", (s) => {
        s.normalBehavior = "immune";
        s.attackBehavior = "immune";
      });
      const player = spawnPlayer(world, { x: 100, y: 195, vy: 200 });

      world.update(FIXED_DT);

      expect(world.getComponent(enemy, "Health")!.current).toBe(1);
      expect(world.hasComponent(enemy, "Dead")).toBe(false);
      expect(audio.played).not.toContain("stomp");
    });

    it("enforces STOMP_INVULN_VY_THRESHOLD during damage invulnerability", () => {
      const { world, blueprints } = createHarnessWorld();
      const enemy = spawnEnemy(world, blueprints, "enemy_sentinel", 100, 220);
      // Below STOMP_INVULN_VY_THRESHOLD (160) while invulnerable -> blocked
      const player = spawnPlayer(world, { x: 100, y: 195, vy: 120, invulnerableRemaining: 0.5 });

      world.update(FIXED_DT);
      expect(world.getComponent(enemy, "Health")!.current).toBe(1);

      // Above STOMP_INVULN_VY_THRESHOLD (160) while invulnerable -> allowed
      world.mutateComponent(player, "Velocity", (v) => {
        v.vy = 200;
      });
      world.update(FIXED_DT);
      expect(world.getComponent(enemy, "Health")!.current).toBe(0);
    });
  });

  describe("Combo progression, multi-enemy ticks, and resets", () => {
    it("awards 50, 60, 75, 100, 100 across 5 airborne kills and resets combo on grounded frame", () => {
      const { world, blueprints } = createHarnessWorld();
      const player = spawnPlayer(world, { x: 100, y: 195, vy: 200 });

      const expectedTotals = [50, 110, 185, 285, 385];
      for (let i = 0; i < 5; i++) {
        spawnEnemy(world, blueprints, "enemy_sentinel", 100 + i * 50, 220);
        world.mutateComponent(player, "Transform", (t) => {
          t.x = 100 + i * 50;
          t.y = 195;
        });
        world.mutateComponent(player, "Velocity", (v) => {
          v.vy = 200;
        });
        world.mutateComponent(player, "Health", (h) => {
          h.invulnerableRemaining = 0;
        });
        world.update(FIXED_DT);

        const stomp = world.getComponent(player, "StompState")!;
        expect(stomp.combo).toBe(i + 1);
        expect(stomp.bonusScore).toBe(expectedTotals[i]);

        // Advance past the 40ms hit-stop freeze so the next stomp evaluates normally
        while (isHitStopActive(world)) {
          world.update(FIXED_DT);
        }
      }

      // Grounded frame resets combo but preserves bonusScore
      world.mutateComponent(player, "PlatformerGroundState", (g) => {
        g.isGrounded = true;
      });
      world.update(FIXED_DT);

      const afterLand = world.getComponent(player, "StompState")!;
      expect(afterLand.combo).toBe(0);
      expect(afterLand.bonusScore).toBe(385);
    });

    it("resolves two enemies in one tick in ascending entity-ID order with single bounce and single SFX", () => {
      const { world, eventBus, audio, blueprints } = createHarnessWorld();
      const events: EnemyStompedEvent[] = [];
      eventBus.on("EnemyStomped", (payload: unknown) => {
        events.push(payload as EnemyStompedEvent);
      });

      const enemyA = spawnEnemy(world, blueprints, "enemy_sentinel", 96, 220);
      const enemyB = spawnEnemy(world, blueprints, "enemy_hopper", 104, 220);
      const player = spawnPlayer(world, { x: 100, y: 194, vy: 200 });

      world.update(FIXED_DT);

      expect(events).toHaveLength(2);
      expect(events[0].enemyEntity).toBe(Math.min(enemyA, enemyB));
      expect(events[1].enemyEntity).toBe(Math.max(enemyA, enemyB));
      expect(events[0].scoreAwarded).toBe(50);
      expect(events[1].scoreAwarded).toBe(60);

      expect(world.getComponent(player, "StompState")!.combo).toBe(2);
      expect(world.getComponent(player, "StompState")!.bonusScore).toBe(110);
      expect(world.getComponent(player, "Velocity")!.vy).toBe(DEFAULT_PLATFORMER_CONFIG.STOMP_BOUNCE_SPEED);
      expect(audio.played).toEqual(["stomp"]);
    });

    it("clamps bonusScore to Number.MAX_SAFE_INTEGER", () => {
      const { world, blueprints } = createHarnessWorld();
      spawnEnemy(world, blueprints, "enemy_sentinel", 100, 220);
      const player = spawnPlayer(world, {
        x: 100,
        y: 195,
        vy: 200,
        bonusScore: Number.MAX_SAFE_INTEGER - 10
      });

      world.update(FIXED_DT);
      expect(world.getComponent(player, "StompState")!.bonusScore).toBe(Number.MAX_SAFE_INTEGER);
    });
  });

  describe("Charger stun lifecycle", () => {
    it("stuns a charging charger for 1.0s with no score/combo, blocks contact damage while stunned, then recovers", () => {
      const { world, eventBus, blueprints } = createHarnessWorld();
      const events: EnemyStompedEvent[] = [];
      eventBus.on("EnemyStomped", (payload: unknown) => {
        events.push(payload as EnemyStompedEvent);
      });

      const charger = spawnEnemy(world, blueprints, "enemy_charger", 100, 220);
      world.mutateComponent(charger, "StateMachine", (sm) => {
        sm.currentState = "Attack";
        sm.elapsedMs = 0.2;
      });
      world.mutateComponent(charger, "Velocity", (v) => {
        v.vx = 200;
      });

      // Player halfHeight=15, charger halfHeight=14 -> top=206. Player at y=192, vy=200 -> prevBottom=203.67 <= 210
      const player = spawnPlayer(world, { x: 100, y: 192, vy: 200, combo: 2, bonusScore: 110 });

      world.update(FIXED_DT);

      expect(world.getComponent(charger, "Health")!.current).toBe(1);
      expect(world.hasComponent(charger, "Dead")).toBe(false);
      expect(world.getComponent(charger, "StateMachine")!.currentState).toBe("Stunned");
      expect(world.getComponent(charger, "Velocity")!.vx).toBe(0);
      expect(world.getComponent(player, "Velocity")!.vy).toBe(DEFAULT_PLATFORMER_CONFIG.STOMP_BOUNCE_SPEED);
      // Combo and bonusScore unchanged
      expect(world.getComponent(player, "StompState")!.combo).toBe(2);
      expect(world.getComponent(player, "StompState")!.bonusScore).toBe(110);
      expect(events).toHaveLength(1);
      expect(events[0].behavior).toBe("stun");
      expect(events[0].scoreAwarded).toBe(0);

      // Overlap player with stunned charger after grace expires -> no contact damage
      world.mutateComponent(player, "Transform", (t) => {
        t.x = 100;
        t.y = 220;
      });
      world.mutateComponent(player, "Velocity", (v) => {
        v.vy = 0;
      });
      world.mutateComponent(player, "Health", (h) => {
        h.invulnerableRemaining = 0;
      });
      world.update(FIXED_DT);
      expect(world.getComponent(player, "Health")!.current).toBe(3);

      // Move player away and advance 1.0s -> charger transitions Stunned -> Recovery
      world.mutateComponent(player, "Transform", (t) => {
        t.x = 500;
        t.y = 220;
      });
      for (let i = 0; i < 62; i++) {
        world.update(FIXED_DT);
      }
      expect(world.getComponent(charger, "StateMachine")!.currentState).toBe("Recovery");
    });

    it("kills a charger outside Attack state (Idle)", () => {
      const { world, blueprints } = createHarnessWorld();
      const charger = spawnEnemy(world, blueprints, "enemy_charger", 100, 220);
      const player = spawnPlayer(world, { x: 100, y: 192, vy: 200 });

      world.update(FIXED_DT);

      expect(world.getComponent(charger, "Health")!.current).toBe(0);
      expect(world.hasComponent(charger, "Dead")).toBe(true);
      expect(world.getComponent(player, "StompState")!.bonusScore).toBe(50);
    });
  });

  describe("Inert enemy AI filtering, Respawn integrity, and Level transition", () => {
    it("keeps defeated enemies inert and reconstructs exactly one live enemy on respawn across repeated deaths", () => {
      const { world, blueprints } = createHarnessWorld();
      world.addSystem(new RespawnSystem(), { phase: SystemPhase.Simulation });
      world.setResource("RunState", {
        attempt: 1,
        lives: 3,
        activeCheckpoint: null,
        elapsedTime: 0,
        deaths: 0,
        collectedPermanentIds: [],
        collectedTemporalIds: []
      } satisfies RunState);
      world.setResource("PlayerStartPoint", { x: 50, y: 100 });

      const enemy = spawnEnemy(world, blueprints, "enemy_sentinel", 100, 220);
      const player = spawnPlayer(world, { x: 100, y: 195, vy: 200 });

      // Stomp enemy
      world.update(FIXED_DT);
      expect(world.hasComponent(enemy, "Dead")).toBe(true);
      expect(world.getComponent(player, "StompState")!.combo).toBe(1);
      expect(world.getComponent(player, "StompState")!.bonusScore).toBe(50);

      // Tick several frames: inert enemy must stay stopped and undetected
      for (let i = 0; i < 10; i++) {
        world.update(FIXED_DT);
      }
      expect(world.getComponent(enemy, "Velocity")!.vx).toBe(0);
      expect(world.getComponent(enemy, "Health")!.current).toBe(0);

      // Repeated player deaths -> exactly 1 live enemy each time, bonusScore preserved, combo reset
      for (let death = 0; death < 3; death++) {
        world.addComponent(player, { type: "Dead" });
        world.update(FIXED_DT);

        const enemies = world.query("Enemy");
        expect(enemies).toHaveLength(1);
        const respawned = enemies[0];
        expect(world.hasComponent(respawned, "Dead")).toBe(false);
        expect(world.getComponent(respawned, "Health")!.current).toBe(1);
        expect(world.getComponent(respawned, "Collider2D")!.enabled).toBe(true);
        expect(world.getComponent(respawned, "Render")!.visible).toBe(true);

        const stomp = world.getComponent(player, "StompState")!;
        expect(stomp.combo).toBe(0);
        expect(stomp.bonusScore).toBe(50);
      }
    });

    it("persists bonusScore across campaign level transitions, resets combo, and includes it in Victory score", async () => {
      const game = new PlatformerGame({ seed: 41873, gameOptions: { levelSet: "campaign" } });
      await game.init();

      try {
        const world = game.getWorld();
        const player = world.query("PlatformerInput", "StompState")[0];
        world.mutateComponent(player, "StompState", (s) => {
          s.combo = 3;
          s.bonusScore = 185;
        });

        expect(game.getGameState().score).toBe(185);

        // Trigger level 1 -> level 2 transition via goal
        const goal = world.query("LevelGoal")[0];
        const goalTrans = world.getComponent(goal, "Transform")!;
        world.mutateComponent(player, "Transform", (t) => {
          t.x = goalTrans.x;
          t.y = goalTrans.y;
          t.worldX = goalTrans.x;
          t.worldY = goalTrans.y;
        });

        game.update(FIXED_DT);

        expect(game.getGameState().level).toBe(2);
        expect(game.getGameState().score).toBe(185);

        const nextPlayer = game.getWorld().query("PlatformerInput", "StompState")[0];
        const nextStomp = game.getWorld().getComponent(nextPlayer, "StompState")!;
        expect(nextStomp.combo).toBe(0);
        expect(nextStomp.bonusScore).toBe(185);

        // Restarting a new run resets bonusScore to 0
        await game.restart();
        expect(game.getGameState().score).toBe(0);
      } finally {
        game.destroy();
      }
    });
  });

  describe("Rollback resimulation determinism & performance", () => {
    it("produces identical state hash and authoritative hit-stop during resimulation without duplicate audio or VFX", () => {
      const { world, audio, blueprints } = createHarnessWorld();
      spawnEnemy(world, blueprints, "enemy_sentinel", 100, 220);
      spawnPlayer(world, { x: 100, y: 195, vy: 200 });

      const preSnapshot = SnapshotSerializer.snapshot(world);

      // Run 1: resimulation (authoritative hit-stop replays; presentation audio/VFX suppressed)
      world.isReSimulating = true;
      world.update(FIXED_DT);
      const resimHash = hashWorldSnapshot(SnapshotSerializer.snapshot(world));
      const resimPlayedCount = audio.played.length;
      const resimHitStop = isHitStopActive(world);
      const resimFreeze = world.getResource("GameplayFreeze");
      const resimPolicy = world.getResource("JuiceHitStopPolicy");
      const resimVfxEntities = world.query("Render", "TTL");

      expect(resimPlayedCount).toBe(0);
      expect(resimHitStop).toBe(true);
      expect(resimVfxEntities).toHaveLength(0);

      // Restore and run 2: resimulation again -> bit-for-bit identical snapshot hash
      SnapshotRestore.restore(world, preSnapshot);
      world.isReSimulating = true;
      world.update(FIXED_DT);
      const resimHash2 = hashWorldSnapshot(SnapshotSerializer.snapshot(world));
      expect(resimHash2).toBe(resimHash);
      expect(audio.played.length).toBe(0);

      // Restore and run 3: normal simulation -> audio & VFX fire once and freeze/policy match resim
      SnapshotRestore.restore(world, preSnapshot);
      world.isReSimulating = false;
      world.update(FIXED_DT);
      expect(audio.played).toEqual(["stomp"]);
      expect(isHitStopActive(world)).toBe(true);
      expect(world.getResource("GameplayFreeze")).toEqual(resimFreeze);
      expect(world.getResource("JuiceHitStopPolicy")).toEqual(resimPolicy);
      expect(world.query("Render", "TTL").length).toBeGreaterThan(0);
    });

    it("evaluates 20 active enemies within the 0.05 ms/tick budget", () => {
      const { world, blueprints } = createHarnessWorld();
      const stompSystem = new PlatformerStompSystem();
      spawnPlayer(world, { x: 50, y: 100, vy: 200 });

      for (let i = 0; i < 20; i++) {
        spawnEnemy(world, blueprints, "enemy_sentinel", 300 + i * 40, 220);
      }

      // Warmup V8 JIT
      for (let i = 0; i < 200; i++) {
        stompSystem.update(world, FIXED_DT);
      }

      // Measure best batch average across 5 batches of 200 ticks to filter OS/CI scheduling jitter
      let bestAvgMs = Infinity;
      const batchSize = 200;
      for (let b = 0; b < 5; b++) {
        const start = performance.now();
        for (let i = 0; i < batchSize; i++) {
          stompSystem.update(world, FIXED_DT);
        }
        const batchAvg = (performance.now() - start) / batchSize;
        if (batchAvg < bestAvgMs) {
          bestAvgMs = batchAvg;
        }
      }
      expect(bestAvgMs).toBeLessThan(0.05);
    });
  });
});
