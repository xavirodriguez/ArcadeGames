import { World, SystemPhase, hashAoS } from "@tiny-aster/core";
import type { CoreComponentRegistry } from "@tiny-aster/core";
import { JuiceOrchestrator, JUICE_CATALOG } from "../JuiceOrchestrator";
import {
  resolveVFXHotBlendMode,
  resolveVFXPalette,
  resolveVFXPaletteInto,
  resolveActiveVFXProfileId
} from "../VFXEffectIR";
import { HitStopSystem, HitStopPriority, requestHitStop, isHitStopActive } from "../HitStopSystem";
import { KineticFlowSystem } from "../KineticFlowSystem";
import { getVFXState } from "../SharedVFXInternal";
import { AsteroidsGame } from "../../../asteroids/AsteroidsGame";
import { GeometryWarsGame } from "../../../geometrywars/GeometryWarsGame";
import { SpaceInvadersGame } from "../../../space-invaders/SpaceInvadersGame";
import { colors } from "../../../../theme/colors";

describe("JuiceOrchestrator Unit Tests & Golden Replays", () => {
  let world: World<CoreComponentRegistry>;
  let juice: JuiceOrchestrator;

  beforeEach(() => {
    world = new World<CoreComponentRegistry>();
    // Juice hit-stop is authoritative: every producer world must register its
    // temporal authority at boot, including this test fixture.
    world.addSystem(new HitStopSystem(), { phase: SystemPhase.Simulation, priority: 100 });
    world.setResource("ScreenConfig", { width: 800, height: 600 });
    juice = new JuiceOrchestrator(world);
  });

  describe("FR-1: juice.spawn API", () => {
    it("should spawn visual primitives with single-line call and TTL components", () => {
      const entity = juice.spawn("shockwave", { x: 100, y: 150, tint: colors.pink, scale: 1.5, ttl: 0.5 });
      expect(entity).not.toBeNull();

      if (entity !== null) {
        const render = world.getComponent(entity, "Render");
        const ttl = world.getComponent(entity, "TTL");
        const transform = world.getComponent(entity, "Transform");

        expect(render?.shape).toBe("shockwave");
        expect(render?.color).toBe(colors.pink);
        expect(transform?.x).toBe(100);
        expect(transform?.y).toBe(150);
        expect(transform?.scaleX).toBe(1.5);
        expect(ttl?.remaining).toBe(0.5);
      }
    });

    it("should handle floating_text custom text option", () => {
      const entity = juice.spawn("floating_text", { x: 200, y: 300, text: "+500" });
      expect(entity).not.toBeNull();
      if (entity !== null) {
        const render = world.getComponent(entity, "Render") as { text?: string } | undefined;
        expect(render?.text).toBe("+500");
      }
    });
  });

  it("replays authoritative hit-stop but suppresses default presentation during rollback resimulation", () => {
    world.isReSimulating = true;

    const entity = juice.spawn("shockwave", {
      x: 100,
      y: 150,
      hitStopMs: 120,
      shakeIntensity: 4,
      shakeDurationMs: 100
    });

    expect(entity).toBeNull();
    expect(world.query("Render", "TTL")).toHaveLength(0);
    expect(world.getResource<{ remaining?: number; source?: string }>("GameplayFreeze")).toEqual({
      remaining: 0.12,
      source: "juice"
    });
    expect(world.getResource("JuiceHitStopPolicy")).toMatchObject({ active: true, priority: HitStopPriority.NORMAL });
  });

  describe("FR-3: Hit-Stop Concurrency Control", () => {
    it("allows a higher priority request to override the canonical active freeze", () => {
      expect(requestHitStop(world, 100, HitStopPriority.LOW)).toBe(true);
      const freeze = world.getResource<{ remaining?: number; source?: string }>("GameplayFreeze")!;
      const policy = world.getResource<{ priority: number; active: boolean }>("JuiceHitStopPolicy")!;
      expect(freeze.remaining).toBe(0.1);
      expect(policy.priority).toBe(HitStopPriority.LOW);

      expect(requestHitStop(world, 200, HitStopPriority.CRITICAL)).toBe(true);
      expect(freeze.remaining).toBe(0.2);
      expect(policy.priority).toBe(HitStopPriority.CRITICAL);
    });

    it("ignores lower or equal priority requests while the canonical freeze is active", () => {
      requestHitStop(world, 200, HitStopPriority.HIGH);
      const freeze = world.getResource<{ remaining?: number }>("GameplayFreeze")!;

      expect(requestHitStop(world, 300, HitStopPriority.NORMAL)).toBe(false);
      expect(requestHitStop(world, 300, HitStopPriority.HIGH)).toBe(false);
      expect(freeze.remaining).toBe(0.2);
    });

    it("lets Schedule own the only active countdown and starts cooldown on expiry", () => {
      requestHitStop(world, 100, HitStopPriority.NORMAL);
      expect(isHitStopActive(world)).toBe(true);

      world.update(0.06);
      expect(world.getResource<{ remaining?: number }>("GameplayFreeze")?.remaining).toBeCloseTo(0.04, 3);
      expect(isHitStopActive(world)).toBe(true);

      world.update(0.05);
      expect(isHitStopActive(world)).toBe(false);
      expect(world.getResource<{ cooldownRemaining: number }>("JuiceHitStopPolicy")?.cooldownRemaining).toBe(0.05);

      world.update(0.02);
      expect(world.getResource<{ cooldownRemaining: number }>("JuiceHitStopPolicy")?.cooldownRemaining).toBeCloseTo(0.03, 3);

      world.update(0.03);
      expect(world.getResource<{ cooldownRemaining: number; priority: number }>("JuiceHitStopPolicy"))
        .toMatchObject({ cooldownRemaining: 0, priority: 0 });
    });

    it("blocks chaining during cooldown unless a strictly higher priority arrives", () => {
      requestHitStop(world, 20, HitStopPriority.NORMAL);
      world.update(0.02);

      expect(isHitStopActive(world)).toBe(false);
      expect(requestHitStop(world, 80, HitStopPriority.NORMAL)).toBe(false);
      expect(requestHitStop(world, 80, HitStopPriority.HIGH)).toBe(true);
      expect(world.getResource<{ remaining?: number }>("GameplayFreeze")?.remaining).toBe(0.08);
    });

    it("replays Pong paddle-hit hit-stop from its catalog profile", () => {
      world.isReSimulating = true;
      juice.triggerEvent("pong", "paddle:hit", { x: 100, y: 200 });

      expect(JUICE_CATALOG.pong["paddle:hit"].hitStopMs).toBe(60);
      expect(world.getResource<{ remaining?: number; source?: string }>("GameplayFreeze")).toEqual({
        remaining: 0.06,
        source: "juice"
      });
      expect(world.query("Render", "TTL")).toHaveLength(0);
      world.isReSimulating = false;
    });

    it("does not override an indefinite or externally owned gameplay freeze", () => {
      world.setResource("GameplayFreeze", { remaining: undefined });
      expect(requestHitStop(world, 100, HitStopPriority.CRITICAL)).toBe(false);
      expect(world.getResource("GameplayFreeze")).toEqual({ remaining: undefined });

      world.setResource("GameplayFreeze", { remaining: 0.4, source: "cutscene" });
      expect(requestHitStop(world, 100, HitStopPriority.CRITICAL)).toBe(false);
      expect(world.getResource("GameplayFreeze")).toEqual({ remaining: 0.4, source: "cutscene" });
    });

    it("replays the same ECS and authoritative resource state through the deterministic API", () => {
      const initial = world.snapshot();
      const normalEntity = juice.spawnDeterministically("shockwave", {
        hitStopMs: 120,
        hitStopPriority: HitStopPriority.HIGH
      });
      expect(normalEntity).not.toBeNull();
      const expected = world.snapshot();

      world.restore(initial);
      world.isReSimulating = true;
      const replayedEntity = juice.spawnDeterministically("shockwave", {
        hitStopMs: 120,
        hitStopPriority: HitStopPriority.HIGH
      });
      world.isReSimulating = false;

      expect(replayedEntity).not.toBeNull();
      expect(hashAoS(world.snapshot() as import("@tiny-aster/core").AoSWorldSnapshot))
        .toBe(hashAoS(expected as import("@tiny-aster/core").AoSWorldSnapshot));
      expect(world.query("Render", "TTL")).toHaveLength(1);
    });
  });

  describe("FR-4: Semantic JuiceMap per Game", () => {
    it("should trigger mapped events for all 10 minigames", () => {
      const games = Object.keys(JUICE_CATALOG) as Array<keyof typeof JUICE_CATALOG>;
      expect(games.length).toBe(10);

      for (const gameId of games) {
        const gameCatalog = JUICE_CATALOG[gameId];
        const events = Object.keys(gameCatalog) as Array<keyof typeof gameCatalog>;
        expect(events.length).toBeGreaterThan(0);

        for (const eventName of events) {
          juice.triggerEvent(gameId, eventName, { x: 50, y: 50 });
        }
      }
    });

    it("maps the five new effects to their semantic game events", () => {
      const expectLatestShape = (shape: string): void => {
        const entities = world.query("Render", "TTL");
        const latest = entities[entities.length - 1];
        expect(world.getComponent(latest, "Render")?.shape).toBe(shape);
      };
      juice.triggerEvent("pong", "paddle:hit", { x: 80, y: 90 });
      expectLatestShape("pixelfx_paddle_impact");
      juice.triggerEvent("arkanoid", "brick:shatter", { x: 80, y: 90 });
      expectLatestShape("pixelfx_brick_shatter");
      juice.triggerEvent("flappybird", "bird:flap", { x: 80, y: 90 });
      expectLatestShape("pixelfx_flap_gust");
      juice.triggerEvent("frogger", "frog:hop", { x: 80, y: 90 });
      expectLatestShape("pixelfx_hop");
      juice.triggerEvent("platformer", "player:dash", { x: 80, y: 90 });
      expectLatestShape("pixelfx_phase_dash");
    });

    it("maps locomotion transitions to traversal effects in both platformer games", () => {
      juice.triggerEvent("platformer", "player:slide", { x: 120, y: 200, rotation: 0 });
      expect(world.getComponent(world.query("Render")[0], "Render")?.shape).toBe("pixelfx_surface_skid");
      juice.triggerEvent("platformer", "platform:reversed", { x: 160, y: 220, rotation: Math.PI });
      expect(world.getComponent(world.query("Render")[1], "Render")?.shape).toBe("pixelfx_mechanical_motion");
      juice.triggerEvent("echo-runner", "player:slide", { x: 120, y: 200, rotation: 0 });
      expect(world.getComponent(world.query("Render")[2], "Render")?.shape).toBe("pixelfx_surface_skid");
      juice.triggerEvent("echo-runner", "platform:reversed", { x: 160, y: 220, rotation: Math.PI });
      expect(world.getComponent(world.query("Render")[3], "Render")?.shape).toBe("pixelfx_mechanical_motion");
    });

    it("does not spawn traversal effects from locomotion events during resimulation", () => {
      world.isReSimulating = true;
      juice.triggerEvent("platformer", "player:slide", { x: 120, y: 200 });
      juice.triggerEvent("platformer", "platform:reversed", { x: 160, y: 220 });
      expect(world.query("Render", "TTL")).toHaveLength(0);
    });

    it("should trigger typed Arkanoid brick:hit and brick:shatter events", () => {
      juice.triggerEvent("arkanoid", "brick:hit", { x: 100, y: 120 });
      expect(world.query("Render").length).toBe(1);

      juice.triggerEvent("arkanoid", "brick:shatter", { x: 200, y: 220 });
      expect(world.query("Render").length).toBe(2);
    });

    it("strictly prevents invalid game/event combinations at compile-time", () => {
      const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
      try {
        // Valid combinations compile cleanly
        juice.triggerEvent("pong", "paddle:hit");
        juice.triggerEvent("arkanoid", "brick:shatter");

        // Invalid event for given game must be rejected by TypeScript
        // @ts-expect-error "brick:shatter" is not an event of "pong"
        juice.triggerEvent("pong", "brick:shatter");

        // @ts-expect-error "nonexistent:event" is not a valid event
        juice.triggerEvent("asteroids", "nonexistent:event");

        // @ts-expect-error "paddle:hit" is not an event of "space-invaders"
        juice.triggerEvent("space-invaders", "paddle:hit");
      } finally {
        warnSpy.mockRestore();
      }
    });

    it("emits a development diagnostic warning when an unknown profile is triggered dynamically", () => {
      const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
      try {
        // Trigger with dynamically cast unknown event name
        juice.triggerEvent("pong", "unknown:event" as never);
        expect(warnSpy).toHaveBeenCalledWith(
          expect.stringContaining('[JuiceOrchestrator] Missing profile for event "unknown:event" in game "pong"')
        );
      } finally {
        warnSpy.mockRestore();
      }
    });
  });

  describe("FR-6: Global JuiceLevel & Low Stimulation Accessibility Mode", () => {
    it("keeps authoritative hit-stop duration independent of accessibility presentation settings", () => {
      juice.setJuiceLevel(0, true);
      const entity = juice.spawn("shockwave", { hitStopMs: 120 });
      expect(entity).not.toBeNull();
      expect(world.getResource<{ remaining?: number; source?: string }>("GameplayFreeze")).toEqual({
        remaining: 0.12,
        source: "juice"
      });
    });

    it("should suppress screen shake and reduce opacity when JuiceLevel is set to Low Stimulation", () => {
      juice.setJuiceLevel(0, true);
      const state = juice.getState();
      expect(state.lowStimulationMode).toBe(true);
      expect(state.juiceLevel).toBe(0);

      // Spawning effect in low stimulation mode
      const entity = juice.spawn("shockwave", { x: 100, y: 100, shakeIntensity: 10.0, shakeDurationMs: 200 });
      expect(entity).not.toBeNull();

      if (entity !== null) {
        const render = world.getComponent(entity, "Render");
        expect(render?.opacity).toBe(0.4);
      }
    });

    it("should scale TTL and sizes when JuiceLevel is 1.5", () => {
      juice.setJuiceLevel(1.5, false);

      const entity = juice.spawn("shield_bubble", { x: 50, y: 50, scale: 1.0, ttl: 1.0 });
      expect(entity).not.toBeNull();

      if (entity !== null) {
        const transform = world.getComponent(entity, "Transform");
        const ttl = world.getComponent(entity, "TTL");

        expect(transform?.scaleX).toBe(1.5);
        expect(ttl?.remaining).toBe(1.5);
      }
    });
  });

  describe("FR-7: Kinetic Flow Integration", () => {
    it("should update VFXWorldState.kineticCharge from KineticAccumulatorComponent in KineticFlowSystem", () => {
      const flowSys = new KineticFlowSystem();

      const accEntity = world.createEntity();
      world.addComponent(accEntity, {
        type: "KineticAccumulator",
        storedEnergy: 75,
        maxEnergy: 100,
        chargeOnMoveRate: 10,
        grazeRadius: 30,
        grazeChargeAmount: 5,
        burstRadius: 100,
        isBurstReady: false,
        isBurstActive: false,
        overdriveRemaining: 0
      } as unknown as import("@tiny-aster/core").Component);

      flowSys.update(world, 0.016);
      expect(getVFXState(world).kineticCharge).toBe(0.75);
    });
  });

  describe("Acceptance Criteria 5 & 6: Golden Replay Determinism Across 3 Minigames", () => {
    it("Golden Replay 1: Asteroids simulation step determinism with JuiceOrchestrator triggers", async () => {
      const game = new AsteroidsGame({ gameOptions: { seed: 12345 } });
      await game.init();
      const activeWorld = game.getWorld();
      const orchestrator = new JuiceOrchestrator(activeWorld);

      // Run 60 simulation steps while spawning visual juice effects
      for (let i = 0; i < 60; i++) {
        orchestrator.triggerEvent("asteroids", "rock:destroyed", { x: 100 + i, y: 100 + i });
        game.runSimulationStep(0.016, false);
      }

      // Verify gameplay Random stream was completely unaffected by JuiceOrchestrator calls
      const game2 = new AsteroidsGame({ gameOptions: { seed: 12345 } });
      await game2.init();
      for (let i = 0; i < 60; i++) {
        game2.runSimulationStep(0.016, false);
      }

      expect(activeWorld.gameplayRandom.getSeed()).toBe(game2.getWorld().gameplayRandom.getSeed());
    });

    it("Golden Replay 2: Geometry Wars simulation step determinism with JuiceOrchestrator triggers", async () => {
      const game = new GeometryWarsGame({ gameOptions: { seed: 99999 }, headless: true });
      await game.init();
      const activeWorld = game.getWorld();
      const orchestrator = new JuiceOrchestrator(activeWorld);

      for (let i = 0; i < 60; i++) {
        orchestrator.triggerEvent("geometry-wars", "enemy:destroyed", { x: 200, y: 200 });
        game.runSimulationStep(0.016, false);
      }

      const game2 = new GeometryWarsGame({ gameOptions: { seed: 99999 }, headless: true });
      await game2.init();
      for (let i = 0; i < 60; i++) {
        game2.runSimulationStep(0.016, false);
      }

      expect(activeWorld.gameplayRandom.getSeed()).toBe(game2.getWorld().gameplayRandom.getSeed());
    });

    it("Golden Replay 3: Space Invaders simulation step determinism with JuiceOrchestrator triggers", async () => {
      const game = new SpaceInvadersGame({ gameOptions: { seed: 77777 }, headless: true });
      await game.init();
      const activeWorld = game.getWorld();
      const orchestrator = new JuiceOrchestrator(activeWorld);

      for (let i = 0; i < 60; i++) {
        orchestrator.triggerEvent("space-invaders", "alien:destroyed", { x: 300, y: 150 });
        game.runSimulationStep(0.016, false);
      }

      const game2 = new SpaceInvadersGame({ gameOptions: { seed: 77777 }, headless: true });
      await game2.init();
      for (let i = 0; i < 60; i++) {
        game2.runSimulationStep(0.016, false);
      }

      expect(activeWorld.gameplayRandom.getSeed()).toBe(game2.getWorld().gameplayRandom.getSeed());
    });
  });

  describe("VFXEffectIR multi-role palettes, blend policy & telegraph support", () => {
    it("resolves distinct blend policies for arcade-neon vs sumi-e without burning light backgrounds", () => {
      expect(resolveVFXHotBlendMode("arcade-neon")).toBe("lighter");
      expect(resolveVFXHotBlendMode("sumi-e")).toBe("source-over");

      const neonCombat = resolveVFXPalette("arcade-neon", "combat");
      const sumiCombat = resolveVFXPalette("sumi-e", "combat");
      expect(neonCombat.core).toBe(colors.white);
      expect(sumiCombat.core).not.toBe(neonCombat.core);
      expect(resolveVFXPalette("arcade-neon", "combat")).toBe(neonCombat);

      const scratch = { core: "", highlight: "", body: "", accent: "" };
      resolveVFXPaletteInto(scratch, "sumi-e", "traversal", colors.cyan);
      expect(scratch.body).toBe(colors.cyan);
      expect(scratch.core).toBe(resolveVFXPalette("sumi-e", "traversal").core);
    });

    it("detects sumi-e profile from active world theme resource", () => {
      expect(resolveActiveVFXProfileId(world)).toBe("arcade-neon");
      world.setResource("ActiveThemeId", "sumi-e-ink");
      expect(resolveActiveVFXProfileId(world)).toBe("sumi-e");
    });

    it("emits optional telegraph cue in normal mode and suppresses it in lowStimulationMode or rollback", () => {
      const entity = juice.spawn("pixelfx_explosion", {
        x: 120,
        y: 220,
        telegraph: { effect: "pixelfx_target_warning", ttl: 0.12, scale: 1.1 }
      });
      expect(entity).not.toBeNull();
      expect(world.query("Render", "TTL")).toHaveLength(2);

      juice.setJuiceLevel(1.0, true);
      juice.spawn("pixelfx_explosion", {
        x: 120,
        y: 220,
        telegraph: { effect: "pixelfx_target_warning", ttl: 0.12, scale: 1.1 }
      });
      // Only main effect spawned (telegraph suppressed in low-stimulation mode)
      expect(world.query("Render", "TTL")).toHaveLength(3);

      world.isReSimulating = true;
      expect(juice.spawn("pixelfx_explosion", {
        x: 120,
        y: 220,
        telegraph: { effect: "pixelfx_target_warning", ttl: 0.12, scale: 1.1 }
      })).toBeNull();
      expect(world.query("Render", "TTL")).toHaveLength(3);
    });
  });
});
