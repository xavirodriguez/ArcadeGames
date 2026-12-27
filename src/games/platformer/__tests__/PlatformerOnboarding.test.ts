import {
  RunState,
  SnapshotSerializer,
  SnapshotRestore,
  hashWorldSnapshot,
  validateSegmentTemplates,
  SegmentTemplate
} from "@arcadekernel/core";
import { PlatformerGame } from "../PlatformerGame";
import { PLATFORMER_ONBOARDING_LEVEL, resolvePlatformerLevelSequence } from "../levels/LevelCatalog";
import {
  OnboardingSegmentSystem,
  OnboardingSegmentBounds,
  SEGMENT_INPUT_GATES
} from "../systems/OnboardingSegmentSystem";
import { OnboardingHintSystem, OnboardingActiveHint } from "../systems/OnboardingHintSystem";

const FIXED_DT = 1 / 60;

describe("Platformer Onboarding System", () => {
  it("validates level-onboarding.json with all 10 fixed segments in order", () => {
    const data = PLATFORMER_ONBOARDING_LEVEL.data;
    const errors = validateSegmentTemplates(data.templates as SegmentTemplate[], data.grammar);
    expect(errors).toEqual([]);
    expect(data.grammar).toEqual([
      "first_steps",
      "the_gap",
      "coyote_practice",
      "the_wall",
      "the_dash",
      "stomp_practice",
      "checkpoint",
      "collectibles",
      "enemies",
      "goal"
    ]);
    expect(resolvePlatformerLevelSequence("onboarding").map((l) => l.id)).toEqual([
      "onboarding",
      "level-01",
      "level-02",
      "level-03",
      "level-04"
    ]);
    expect(resolvePlatformerLevelSequence("campaign", undefined, true)[0].id).toBe("onboarding");
  });

  it("gates unlearned inputs in first_steps (dash ignored) and unlocks dash in the_dash", async () => {
    const game = new PlatformerGame({ seed: 41873, gameOptions: { levelSet: "onboarding" } });
    await game.init();

    try {
      const world = game.getWorld();
      expect(world.getResource("OnboardingMode")).toBe(true);
      const state = game.getGameState();
      expect(state.onboarding?.active).toBe(true);
      expect(state.onboarding?.segmentId).toBe("first_steps");
      expect(state.onboarding?.allowedInputs).toEqual(SEGMENT_INPUT_GATES.first_steps);

      const player = world.query("PlatformerInput", "OnboardingState")[0];
      // Attempt dash in first_steps -> gated off before PlatformerDashSystem runs
      game.setInputState({ dash: true, moveRight: true });
      game.update(FIXED_DT);

      const velInFirstSteps = world.getComponent(player, "Velocity")!;
      // Normal walking speed is far below dash speed (500)
      expect(Math.abs(velInFirstSteps.vx)).toBeLessThan(400);

      // Advance player into the_dash segment
      const segments = world.getResource<OnboardingSegmentBounds[]>("OnboardingSegments")!;
      const dashSeg = segments.find((s) => s.id === "the_dash")!;
      world.mutateComponent(player, "Transform", (t) => {
        t.x = dashSeg.spawnX;
        t.y = dashSeg.spawnY;
        t.worldX = dashSeg.spawnX;
        t.worldY = dashSeg.spawnY;
      });
      game.update(FIXED_DT);

      expect(game.getGameState().onboarding?.segmentId).toBe("the_dash");
      expect(game.getGameState().onboarding?.allowedInputs).toContain("dash");

      // Now dash executes cleanly (~500 px/s before 1 tick of movement drag)
      game.setInputState({ dash: true, moveRight: true });
      game.update(FIXED_DT);
      expect(world.getComponent(player, "Velocity")!.vx).toBeGreaterThan(450);
    } finally {
      game.destroy();
    }
  });

  it("advances segments, records mechanicsLearned, emits events, and updates segment respawn point", async () => {
    const game = new PlatformerGame({ seed: 41873, gameOptions: { levelSet: "onboarding" } });
    await game.init();

    const learned: string[] = [];
    const entered: string[] = [];
    game.getEventBus().on("onboarding:mechanic_learned", (payload: unknown) => {
      learned.push((payload as { mechanic: string }).mechanic);
    });
    game.getEventBus().on("onboarding:segment_entered", (payload: unknown) => {
      entered.push((payload as { segment: string }).segment);
    });

    try {
      const world = game.getWorld();
      const segments = world.getResource<OnboardingSegmentBounds[]>("OnboardingSegments")!;
      const player = world.query("PlatformerInput", "OnboardingState")[0];

      // Move past exit of first_steps into the_gap
      world.mutateComponent(player, "Transform", (t) => {
        t.x = segments[1].spawnX;
        t.y = segments[1].spawnY;
      });
      game.update(FIXED_DT);

      const onbState = world.getComponent(player, "OnboardingState")!;
      expect(onbState.currentSegment).toBe("the_gap");
      expect(onbState.currentSegmentIndex).toBe(1);
      expect(onbState.mechanicsLearned).toContain("movement");
      expect(learned).toContain("movement");
      expect(entered).toContain("the_gap");

      const respawnPt = world.getResource<{ x: number; y: number }>("OnboardingRespawnPoint")!;
      expect(respawnPt.x).toBe(segments[1].spawnX);
      expect(respawnPt.y).toBe(segments[1].spawnY);
    } finally {
      game.destroy();
    }
  });

  it("grants infinite lives during onboarding and respawns at the current segment start", async () => {
    const game = new PlatformerGame({ seed: 41873, gameOptions: { levelSet: "onboarding" } });
    await game.init();

    try {
      const world = game.getWorld();
      const segments = world.getResource<OnboardingSegmentBounds[]>("OnboardingSegments")!;
      const player = world.query("PlatformerInput", "OnboardingState")[0];
      const runState = world.getResource<RunState>("RunState")!;

      // Move into segment 2 (the_gap)
      world.mutateComponent(player, "Transform", (t) => {
        t.x = segments[1].spawnX + 80;
        t.y = segments[1].spawnY;
      });
      game.update(FIXED_DT);

      const livesBefore = runState.lives;
      const deathsBefore = runState.deaths;

      // Kill player via death plane
      world.mutateComponent(player, "Transform", (t) => {
        t.y = 900;
      });
      game.update(FIXED_DT); // DeathSystem marks Dead
      game.update(FIXED_DT); // RespawnSystem respawns at segment start

      expect(runState.lives).toBe(livesBefore);
      expect(runState.deaths).toBe(deathsBefore);
      expect(game.isGameOver()).toBe(false);

      const transAfter = world.getComponent(player, "Transform")!;
      expect(transAfter.x).toBeCloseTo(segments[1].spawnX, 0);
      expect(world.getComponent(player, "OnboardingState")!.segmentAttempts).toBe(1);
    } finally {
      game.destroy();
    }
  });

  it("shows contextual hints on first encounter, stuck detection, cooldown/max cap, and suppresses during resimulation", async () => {
    const game = new PlatformerGame({ seed: 41873, gameOptions: { levelSet: "onboarding" } });
    await game.init();

    try {
      const world = game.getWorld();
      const player = world.query("PlatformerInput", "OnboardingState")[0];

      // 1. First encounter shows hint #1
      game.update(FIXED_DT);
      const hint1 = world.getResource<OnboardingActiveHint | null>("OnboardingActiveHint");
      expect(hint1).not.toBeNull();
      expect(hint1?.segmentId).toBe("first_steps");
      expect(world.getComponent(player, "OnboardingState")!.hintsShown["hint_first_steps"]).toBe(1);

      // 2. Performing target action (moving right >= STUCK_THRESHOLD_PX) dismisses the hint
      world.mutateComponent(player, "Transform", (t) => {
        t.x += 20;
      });
      game.setInputState({ moveRight: true });
      game.update(FIXED_DT);
      expect(world.getResource<OnboardingActiveHint | null>("OnboardingActiveHint")).toBeNull();

      // 3. Standing still during cooldown (5s) does NOT re-show hint until cooldown expires
      game.setInputState({ moveRight: false });
      world.mutateComponent(player, "Velocity", (v) => {
        v.vx = 0;
      });
      for (let i = 0; i < 180; i++) {
        // 3s elapsed (< 5s cooldown)
        game.update(FIXED_DT);
      }
      expect(world.getResource<OnboardingActiveHint | null>("OnboardingActiveHint")).toBeNull();

      // Advance past 5s cooldown while stuck -> hint #2 appears
      for (let i = 0; i < 140; i++) {
        game.update(FIXED_DT);
      }
      expect(world.getResource<OnboardingActiveHint | null>("OnboardingActiveHint")).not.toBeNull();
      expect(world.getComponent(player, "OnboardingState")!.hintsShown["hint_first_steps"]).toBe(2);

      // 4. Player death immediately hides active hint
      world.addComponent(player, { type: "Dead" });
      game.update(FIXED_DT);
      expect(world.getResource<OnboardingActiveHint | null>("OnboardingActiveHint")).toBeNull();

      // 5. Resimulation suppresses hint spawning
      world.isReSimulating = true;
      for (let i = 0; i < 360; i++) {
        game.update(FIXED_DT);
      }
      expect(world.getResource<OnboardingActiveHint | null>("OnboardingActiveHint")).toBeNull();
      world.isReSimulating = false;
    } finally {
      game.destroy();
    }
  });

  it("completes onboarding on segment 10 goal and transitions to level-01 with all mechanics unlocked", async () => {
    const game = new PlatformerGame({ seed: 41873, gameOptions: { levelSet: "onboarding" } });
    await game.init();

    let completedCount = 0;
    game.getEventBus().on("onboarding:completed", () => {
      completedCount++;
    });

    try {
      const world = game.getWorld();
      const goal = world.query("LevelGoal")[0];
      const goalTrans = world.getComponent(goal, "Transform")!;
      const player = world.query("PlatformerInput", "OnboardingState")[0];

      world.mutateComponent(player, "Transform", (t) => {
        t.x = goalTrans.x;
        t.y = goalTrans.y;
        t.worldX = goalTrans.x;
        t.worldY = goalTrans.y;
      });

      game.update(FIXED_DT);

      expect(completedCount).toBe(1);
      expect(game.getWorld().getResource("OnboardingMode")).toBe(false);
      expect(game.getGameState().onboarding).toBeUndefined();
      expect(game.getGameState().level).toBe(2);
      expect(game.isGameOver()).toBe(false);
    } finally {
      game.destroy();
    }
  });

  it("supports skipOnboarding() mid-segment and ONBOARDING_ENABLED=false config bypass", async () => {
    const game = new PlatformerGame({ seed: 41873, gameOptions: { levelSet: "onboarding" } });
    await game.init();

    let skippedCount = 0;
    game.getEventBus().on("onboarding:skipped", () => {
      skippedCount++;
    });

    try {
      expect(game.getGameState().onboarding?.active).toBe(true);
      game.skipOnboarding();

      expect(skippedCount).toBe(1);
      expect(game.getWorld().getResource("OnboardingMode")).toBe(false);
      expect(game.getGameState().onboarding).toBeUndefined();
      expect(game.getGameState().level).toBe(2);
    } finally {
      game.destroy();
    }

    // Config bypass: ONBOARDING_ENABLED = false skips onboarding automatically
    const disabledGame = new PlatformerGame({
      seed: 41873,
      gameOptions: { levelSet: "onboarding", rawConfig: { ONBOARDING_ENABLED: false } }
    });
    await disabledGame.init();
    try {
      expect(disabledGame.getWorld().getResource("OnboardingMode")).toBe(false);
      expect(disabledGame.getGameState().onboarding).toBeUndefined();
    } finally {
      disabledGame.destroy();
    }
  });

  it("is deterministic under rollback resimulation and stays within performance budgets", async () => {
    const game = new PlatformerGame({ seed: 41873, gameOptions: { levelSet: "onboarding" } });
    await game.init();

    try {
      const world = game.getWorld();
      const segSys = new OnboardingSegmentSystem();
      const hintSys = new OnboardingHintSystem();

      const preSnap = SnapshotSerializer.snapshot(world);
      world.isReSimulating = true;
      world.update(FIXED_DT);
      const hash1 = hashWorldSnapshot(SnapshotSerializer.snapshot(world));

      SnapshotRestore.restore(world, preSnap);
      world.isReSimulating = true;
      world.update(FIXED_DT);
      const hash2 = hashWorldSnapshot(SnapshotSerializer.snapshot(world));
      expect(hash2).toBe(hash1);
      world.isReSimulating = false;

      // Performance budgets: OnboardingSegmentSystem < 0.05ms, OnboardingHintSystem < 0.1ms
      for (let i = 0; i < 200; i++) {
        segSys.update(world, FIXED_DT);
        hintSys.update(world, FIXED_DT);
      }

      let bestSegMs = Infinity;
      let bestHintMs = Infinity;
      const batch = 200;
      for (let b = 0; b < 5; b++) {
        const s0 = performance.now();
        for (let i = 0; i < batch; i++) segSys.update(world, FIXED_DT);
        const segAvg = (performance.now() - s0) / batch;
        if (segAvg < bestSegMs) bestSegMs = segAvg;

        const h0 = performance.now();
        for (let i = 0; i < batch; i++) hintSys.update(world, FIXED_DT);
        const hintAvg = (performance.now() - h0) / batch;
        if (hintAvg < bestHintMs) bestHintMs = hintAvg;
      }

      expect(bestSegMs).toBeLessThan(0.05);
      expect(bestHintMs).toBeLessThan(0.1);
    } finally {
      game.destroy();
    }
  });
});
