/**
 * Phase 6 regression cover for the typed React HUD extraction contract
 * (`extractHitRunHudData` / `ExtractedHitRunHudData`, colocated with the
 * HitRunHud component they feed).
 *
 * The hitandrun Jest project does not map the `@/` alias, and the HUD
 * component imports React UI modules that are irrelevant to the pure
 * extraction under test. Those three UI imports are virtualized so this
 * suite exercises the REAL extraction against a REAL
 * `World<CoreComponentRegistry>` — every component and resource read goes
 * through the canonical typed API, with no casts anywhere.
 *
 * The canvas-side superset extraction (viewport/camera/telegraphs/banners/
 * pause) stays covered by rendering/HitRunHudCanvas.test.ts; this suite pins
 * the React HUD's narrower fallback semantics.
 */
import { World } from "@arcadekernel/core";
import type { CoreComponentRegistry, RunState } from "@arcadekernel/core";
import { extractHitRunHudData } from "./HitRunHud";
import type { BeltCameraConfig, BeltCameraState, BeltSection } from "../belt/BeltCameraTypes";
import {
  BELT_CAMERA_CONFIG_RESOURCE,
  BELT_CAMERA_STATE_RESOURCE
} from "../belt/BeltCameraTypes";
import type { HitRunScoreState } from "../systems/HitRunScoreSystem";
import { HIT_RUN_SCORE_RESOURCE } from "../systems/HitRunScoreSystem";
import type { WaveDirectorState, WaveScript } from "../waves/HitRunWaveTypes";
import { WAVE_DIRECTOR_RESOURCE, WAVE_SCRIPT_RESOURCE } from "../waves/HitRunWaveTypes";

// Resolution-only stubs for the component's UI imports (the hitandrun Jest
// config has no `@/` mapping). The extraction under test never renders these.
jest.mock("@/components/ui/hud", () => ({
  HudLives: () => null,
  HudScore: () => null,
  HudProgress: () => null,
  HudCombo: () => null,
  HudNotification: () => null
}), { virtual: true });
jest.mock("@/hooks", () => ({
  useGameTheme: () => ({ tokens: {}, accentColors: {} }),
  useHudProfile: () => "medium"
}), { virtual: true });
jest.mock("@/hooks/useMissionHud", () => ({
  useMissionHud: () => null
}), { virtual: true });

interface PlayerOptions {
  health?: { current: number; max: number };
  weapon?: { ammoCurrent?: number; ammoMax?: number; cooldownRemaining: number };
}

/** Adds a belt-scroll player entity with the full canonical component set. */
function addPlayer(world: World<CoreComponentRegistry>, options: PlayerOptions = {}): void {
  const player = world.createEntity();
  world.addComponent(player, {
    type: "BeltInput",
    moveX: 0,
    moveY: 0,
    attackHeld: false,
    attackPressed: false,
    fireHeld: false,
    firePressed: false,
    specialHeld: false,
    specialPressed: false,
    jumpHeld: false,
    jumpPressed: false,
    _prevHeldMask: 0
  });
  world.addComponent(player, {
    type: "Health",
    current: options.health?.current ?? 3,
    max: options.health?.max ?? 3
  });
  if (options.weapon !== undefined) {
    world.addComponent(player, {
      type: "HitRunWeapon",
      weaponId: "longbow",
      cooldownRemaining: options.weapon.cooldownRemaining,
      ammoCurrent: options.weapon.ammoCurrent,
      ammoMax: options.weapon.ammoMax
    });
  }
}

function runStateWith(collectedTemporalIds: string[]): RunState {
  return {
    attempt: 1,
    lives: 3,
    activeCheckpoint: null,
    elapsedTime: 0,
    deaths: 0,
    collectedPermanentIds: [],
    collectedTemporalIds
  };
}

function scoreStateWith(score: number, comboMultiplier: number): HitRunScoreState {
  return {
    score,
    comboMultiplier,
    comboHits: 0,
    comboTimer: 0,
    popupPool: []
  };
}

function waveDirectorWith(totalSpawned: number): WaveDirectorState {
  return {
    type: "WaveDirectorState",
    scriptId: "wave_goblins",
    elapsed: 0,
    nextEventIndex: 0,
    active: true,
    pendingStaggers: [],
    totalSpawned
  };
}

function waveScriptWithName(name: string): WaveScript {
  return {
    id: "script_goblins",
    name,
    events: []
  };
}

function cameraStateWith(currentSectionIndex: number): BeltCameraState {
  return {
    cameraX: 0,
    currentSectionIndex,
    sectionCleared: false,
    gateLocked: true,
    hadEnemiesThisSection: false
  };
}

function cameraConfigWith(sections: BeltSection[]): BeltCameraConfig {
  return {
    viewportWidth: 800,
    lookAhead: 40,
    followSpeed: 6,
    minCameraX: 0,
    sections
  };
}

describe("extractHitRunHudData (typed React HUD contract)", () => {
  it("falls back to HUD defaults when no player entity exists", () => {
    const world = new World<CoreComponentRegistry>();

    expect(extractHitRunHudData(world)).toEqual({
      score: 0,
      health: { current: 0, max: 3 },
      combo: 1,
      wave: { current: 0, total: 0, sectionLabel: "—" },
      weapon: {
        ammoCurrent: Number.POSITIVE_INFINITY,
        ammoMax: Number.POSITIVE_INFINITY,
        cooldownRemaining: 0
      }
    });
  });

  it("reads player health from the Health component and defaults missing weapon ammo", () => {
    const world = new World<CoreComponentRegistry>();
    addPlayer(world, { health: { current: 4, max: 5 } });

    const data = extractHitRunHudData(world);

    expect(data.health).toEqual({ current: 4, max: 5 });
    expect(data.weapon).toEqual({
      ammoCurrent: Number.POSITIVE_INFINITY,
      ammoMax: Number.POSITIVE_INFINITY,
      cooldownRemaining: 0
    });
  });

  it("falls back to collectedTemporalIds when the score resource is missing", () => {
    const world = new World<CoreComponentRegistry>();
    world.setResource("RunState", runStateWith(["coin_1", "coin_2", "coin_3"]));

    const data = extractHitRunHudData(world);

    expect(data.score).toBe(30);
    expect(data.combo).toBe(1);
  });

  it("uses the score resource score and comboMultiplier when present", () => {
    const world = new World<CoreComponentRegistry>();
    world.setResource("RunState", runStateWith(["coin_1"]));
    world.setResource(HIT_RUN_SCORE_RESOURCE, scoreStateWith(1250, 2));

    const data = extractHitRunHudData(world);

    expect(data.score).toBe(1250);
    expect(data.combo).toBe(2);
  });

  it("formats the section label from the current camera section", () => {
    const world = new World<CoreComponentRegistry>();
    world.setResource(BELT_CAMERA_STATE_RESOURCE, cameraStateWith(1));
    world.setResource(
      BELT_CAMERA_CONFIG_RESOURCE,
      cameraConfigWith([
        { id: "forest_gate", startX: 0, gateX: 720 },
        { id: "deep_ruins", startX: 720, gateX: 1400 }
      ])
    );

    expect(extractHitRunHudData(world).wave.sectionLabel).toBe("DEEP RUINS");
  });

  it("falls back to an em dash section label when camera resources are missing", () => {
    const world = new World<CoreComponentRegistry>();

    expect(extractHitRunHudData(world).wave.sectionLabel).toBe("—");
  });

  it("projects the full happy path with every resource present", () => {
    const world = new World<CoreComponentRegistry>();
    addPlayer(world, {
      health: { current: 4, max: 5 },
      weapon: { ammoCurrent: 3, ammoMax: 8, cooldownRemaining: 0.15 }
    });
    world.setResource("RunState", runStateWith(["coin_1"]));
    world.setResource(HIT_RUN_SCORE_RESOURCE, scoreStateWith(1250, 2));
    world.setResource(WAVE_DIRECTOR_RESOURCE, waveDirectorWith(5));
    world.setResource(WAVE_SCRIPT_RESOURCE, waveScriptWithName("First wave"));
    world.setResource(BELT_CAMERA_STATE_RESOURCE, cameraStateWith(0));
    world.setResource(
      BELT_CAMERA_CONFIG_RESOURCE,
      cameraConfigWith([{ id: "dojo", startX: 0, gateX: 720 }])
    );

    expect(extractHitRunHudData(world)).toEqual({
      score: 1250,
      health: { current: 4, max: 5 },
      combo: 2,
      wave: { current: 5, total: 5, sectionLabel: "DOJO" },
      weapon: { ammoCurrent: 3, ammoMax: 8, cooldownRemaining: 0.15 }
    });
  });
});