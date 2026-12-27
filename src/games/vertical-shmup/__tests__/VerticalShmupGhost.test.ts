/**
 * ST-098A — Vertical Shmup Practice Modes + Ghost Record/Load/Playback.
 *
 * Covers AC-01 (practice sub-modes), AC-02 (ghost round-trip + checkpoint
 * hashes), AC-03 (version gate INCOMPATIBLE), AC-04 (Training → no ranking).
 */

import { TouchInputState } from "@arcadekernel/core";
import { VerticalShmupGame } from "../VerticalShmupGame";
import { ShmupReplayRecorder, SHMUP_CONTENT_VERSION, SHMUP_RULES_VERSION, SHMUP_SHIP_ID } from "../ghost/ShmupReplayRecorder";
import { playReplay, type ShmupRuntimeVersions } from "../ghost/ShmupReplayPlayer";
import { loadGhost } from "../ghost/ShmupGhostPersistence";
import { validateGhostVersions, type ShmupReplayV1 } from "../ghost/ShmupGhostV1";
import { quantizeAxisToInt8, dequantizeAxisFromInt8, quantizeRoundTrip } from "../ghost/ShmupInputQuantize";

const RUNTIME_VERSIONS: ShmupRuntimeVersions = {
  contentVersion: SHMUP_CONTENT_VERSION,
  rulesVersion: SHMUP_RULES_VERSION,
  stageId: "stage-1"
};

describe("Vertical Shmup ghost record/load/playback (ST-098A)", () => {
  const games: VerticalShmupGame[] = [];

  afterEach(() => {
    for (const game of games.splice(0)) game.destroy();
  });

  async function createGame(seed: number, practiceMode?: "arcade" | "training"): Promise<VerticalShmupGame> {
    const game = new VerticalShmupGame({
      headless: true,
      manualLoop: true,
      gameOptions: { seed, ...(practiceMode ? { practiceMode } : {}) }
    });
    games.push(game);
    await game.init();
    game.update(0);
    return game;
  }

  function setTouchInput(game: VerticalShmupGame, moveX: number, moveY: number, bomb: boolean, focus: boolean): void {
    const touch = new TouchInputState();
    touch.setMoveAxis(moveX, moveY);
    touch.setButton("bomb", bomb);
    touch.setButton("focus", focus);
    touch.setPointer(100, 600, true); // touch source active → auto-fire enabled
    game.world.setResource("TouchInputState", touch);
  }

  function requireState(game: VerticalShmupGame) {
    const state = game.world.getSingleton("ShmupGameState") as { practiceMode?: string; ghostEligible?: boolean; rankingEligible?: boolean; lives?: number; bombsRemaining?: number; score?: number } | undefined;
    if (!state) throw new Error("Expected ShmupGameState singleton");
    return state;
  }

  describe("AC-01 — practice sub-modes", () => {
    it("Arcade rules: 3 lives / 3 bombs, ghost eligible, ranking eligible", async () => {
      const game = await createGame(7, "arcade");
      const s = requireState(game);
      expect(s.practiceMode).toBe("arcade");
      expect(s.ghostEligible).toBe(true);
      expect(s.rankingEligible).toBe(true);
      expect(s.lives).toBe(3);
      expect(s.bombsRemaining).toBe(3);
    });

    it("Training: infinite lives/bombs, NO ghost, NO ranking", async () => {
      const game = await createGame(7, "training");
      const s = requireState(game);
      expect(s.practiceMode).toBe("training");
      expect(s.ghostEligible).toBe(false);
      expect(s.rankingEligible).toBe(false);
      expect(s.lives).toBe(Number.MAX_SAFE_INTEGER);
      expect(s.bombsRemaining).toBe(Number.MAX_SAFE_INTEGER);
    });

    it("Default (no practiceMode): not ghost-eligible, not ranking-eligible", async () => {
      const game = await createGame(7);
      const s = requireState(game);
      expect(s.practiceMode).toBeUndefined();
      expect(s.ghostEligible).toBeUndefined();
      expect(s.rankingEligible).toBeUndefined();
    });
  });

  describe("AC-02 — ghost round-trip with checkpoint hashes", () => {
    it("1,440-tick run: hash at every 600-tick checkpoint matches original (bit-identical replay)", async () => {
      const game = await createGame(42, "arcade");
      const world = game.world;

      setTouchInput(game, 0.6, 0, false, false);

      const recorder = new ShmupReplayRecorder("stage-1", 42, SHMUP_SHIP_ID, SHMUP_CONTENT_VERSION, SHMUP_RULES_VERSION);
      recorder.begin(world);

      const TICKS = 1440;
      for (let t = 0; t < TICKS; t += 1) {
        game.update(1 / 60);
        recorder.tick(world, false);
      }

      const result = recorder.end(world);

      // Checkpoints recorded at input index 0, 600, 1200, ...
      const checkpointInputIndexes = result.replay.checkpoints.map((c) => c.inputIndex);
      expect(checkpointInputIndexes).toContain(0);
      expect(checkpointInputIndexes).toContain(600);
      expect(checkpointInputIndexes).toContain(1200);

      // Final hash stored
      expect(typeof result.replay.finalHash).toBe("string");
      expect(result.replay.finalHash.length).toBeGreaterThan(0);

      // --- Playback: new game instance, restore snapshot, replay inputs ---
      const game2 = await createGame(42, "arcade");
      const playback = await playReplay(game2, result.replay, RUNTIME_VERSIONS);

      expect(playback.kind).toBe("OK");
      expect(playback.desyncTick).toBe(-1);

      // Every verified checkpoint matched
      expect(playback.verifiedCheckpoints.length).toBeGreaterThan(0);
      for (const cp of playback.verifiedCheckpoints) {
        expect(cp.matched).toBe(true);
      }

      // We verify at the same input indexes where checkpoints were recorded
      expect(playback.verifiedCheckpoints.length).toBeGreaterThanOrEqual(2);
    });

    it("replay input frames are quantized to the stable 1/1024 grid and dequantize stably", () => {
      // Values on the 1/1024 grid round-trip exactly
      for (let i = -1024; i <= 1024; i += 1) {
        const v = i / 1024;
        expect(quantizeRoundTrip(v)).toBe(true);
      }
      // Bounds clamp
      expect(quantizeAxisToInt8(2)).toBe(1);
      expect(quantizeAxisToInt8(-2)).toBe(-1);
      // Dequantize is a pass-through on the stable grid
      expect(dequantizeAxisFromInt8(0.5)).toBe(0.5);
      expect(dequantizeAxisFromInt8(-0.5)).toBe(-0.5);
    });
  });

  describe("AC-03 — version gate INCOMPATIBLE", () => {
    it("bumped contentVersion → INCOMPATIBLE, no partial playback", async () => {
      const game = await createGame(42, "arcade");
      const world = game.world;

      setTouchInput(game, 0.6, 0, false, false);

      const recorder = new ShmupReplayRecorder("stage-1", 42, SHMUP_SHIP_ID, SHMUP_CONTENT_VERSION, SHMUP_RULES_VERSION);
      recorder.begin(world);
      game.update(1 / 60);
      recorder.tick(world, false);
      const result = recorder.end(world);

      // Tamper: bumped contentVersion
      const tampered: ShmupReplayV1 = {
        ...result.replay,
        contentVersion: "stage1-v999.0.0"
      };

      // Direct gate check
      const gate = validateGhostVersions(tampered, RUNTIME_VERSIONS);
      expect(gate.kind).toBe("INCOMPATIBLE");
      if (gate.kind === "INCOMPATIBLE") {
        expect(gate.reason).toContain("mismatch");
        expect(gate.found.contentVersion).toBe("stage1-v999.0.0");
        expect(gate.expected.contentVersion).toBe(SHMUP_CONTENT_VERSION);
      }

      // Playback must reject immediately, no partial playback
      const game2 = await createGame(42, "arcade");
      const playback = await playReplay(game2, tampered, RUNTIME_VERSIONS);
      expect(playback.kind).toBe("INCOMPATIBLE");
      expect(playback.desyncTick).toBe(-1);
      expect(playback.verifiedCheckpoints).toEqual([]);
      expect(playback.incompatibleReason).toBeDefined();
    });

    it("bumped rulesVersion → INCOMPATIBLE", async () => {
      const game = await createGame(42, "arcade");
      const world = game.world;

      setTouchInput(game, 0.6, 0, false, false);

      const recorder = new ShmupReplayRecorder("stage-1", 42, SHMUP_SHIP_ID, SHMUP_CONTENT_VERSION, SHMUP_RULES_VERSION);
      recorder.begin(world);
      game.update(1 / 60);
      recorder.tick(world, false);
      const result = recorder.end(world);

      const tampered: ShmupReplayV1 = {
        ...result.replay,
        rulesVersion: "scoring-v999"
      };

      const gate = validateGhostVersions(tampered, RUNTIME_VERSIONS);
      expect(gate.kind).toBe("INCOMPATIBLE");
    });

    it("bumped stageId → INCOMPATIBLE", async () => {
      const game = await createGame(42, "arcade");
      const world = game.world;

      setTouchInput(game, 0.6, 0, false, false);

      const recorder = new ShmupReplayRecorder("stage-1", 42, SHMUP_SHIP_ID, SHMUP_CONTENT_VERSION, SHMUP_RULES_VERSION);
      recorder.begin(world);
      game.update(1 / 60);
      recorder.tick(world, false);
      const result = recorder.end(world);

      const tampered: ShmupReplayV1 = {
        ...result.replay,
        stageId: "stage-99"
      };

      const gate = validateGhostVersions(tampered, RUNTIME_VERSIONS);
      expect(gate.kind).toBe("INCOMPATIBLE");
    });

    it("matching versions → OK", () => {
      const gate = validateGhostVersions(
        { contentVersion: SHMUP_CONTENT_VERSION, rulesVersion: SHMUP_RULES_VERSION, stageId: "stage-1" },
        RUNTIME_VERSIONS
      );
      expect(gate.kind).toBe("OK");
    });
  });

  describe("AC-04 — Training finish → no ranking entry", () => {
    it("Training run does not set rankingEligible (ST-102A isolation)", async () => {
      const game = await createGame(42, "training");
      const s = requireState(game);
      expect(s.rankingEligible).toBe(false);
      expect(s.ghostEligible).toBe(false);
    });

    it("Persistence layer: no ghost stored → INCOMPATIBLE on load", async () => {
      const result = await loadGhost("stage-1", "type-a", {
        contentVersion: SHMUP_CONTENT_VERSION,
        rulesVersion: SHMUP_RULES_VERSION,
        stageId: "stage-1"
      });
      expect(result.kind).toBe("INCOMPATIBLE");
      if (result.kind === "INCOMPATIBLE") {
        expect(result.reason).toBe("no ghost stored");
      }
    });
  });
});
