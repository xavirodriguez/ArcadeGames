import { World } from "@arcadekernel/core";
import type { ActiveMissionState } from "@/games/shared/missions/MissionTypes";
import {
  createMissionHudPoller,
  pollMissionHudWorld,
  resolveMissionHudWorld,
  type MissionHudWorldView,
} from "../useMissionHud";

const ACTIVE_MISSION: ActiveMissionState = {
  id: "test-mission",
  titleKey: "mission.test.title",
  descriptionKey: "mission.test.description",
  title: "Test Mission",
  description: "Destroy targets",
  currentCount: 1,
  targetCount: 4,
  currentTimer: 0,
  targetTimer: 0,
  completed: false,
  failed: false,
  customData: {},
  definition: {
    id: "test-mission",
    titleKey: "mission.test.title",
    descriptionKey: "mission.test.description",
    title: "Test Mission",
    description: "Destroy targets",
    conditionType: "event_count",
    targetCount: 4,
  },
};

/**
 * ST-012 (AC-03): the mission HUD poller must resolve the world per tick so
 * that after `BaseGame.restart()` swaps the World instance it reads the new
 * world's resources instead of polling the torn-down one.
 */
describe("ST-012 useMissionHud poller world resolution", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("resolveMissionHudWorld accepts values and getters", () => {
    const world = new World();
    expect(resolveMissionHudWorld(world)).toBe(world);
    expect(resolveMissionHudWorld(() => world)).toBe(world);
    expect(resolveMissionHudWorld(null)).toBeNull();
  });

  it("pollMissionHudWorld emits null without an active mission", () => {
    const world = new World();
    const emit = jest.fn();
    pollMissionHudWorld(() => world, emit);
    expect(emit).toHaveBeenCalledWith(null);
  });

  it("pollMissionHudWorld accepts a structural MissionHudWorldView without a full World", () => {
    // The hook only needs resource reads; any object with a matching
    // getResource signature satisfies MissionHudWorldView (phase 6).
    const view: MissionHudWorldView = {
      getResource: <T>(name: string): T | undefined =>
        (name === "ActiveMission" ? ACTIVE_MISSION : undefined) as T | undefined,
    };
    const emit = jest.fn();
    pollMissionHudWorld(() => view, emit);
    expect(emit).toHaveBeenCalledTimes(1);
    const model = emit.mock.calls[0][0];
    expect(model).not.toBeNull();
    expect(model.statusText).toContain("TEST MISSION");
  });

  it("poller follows the world swap after restart", () => {
    const worldBefore = new World();
    const worldAfter = new World();
    worldAfter.setResource("ActiveMission", ACTIVE_MISSION);

    let current: World = worldBefore;
    const onModel = jest.fn();
    const cleanup = createMissionHudPoller({
      getWorld: () => current,
      onModel,
    });

    // Initial synchronous check against the pre-restart world.
    expect(onModel).toHaveBeenLastCalledWith(null);

    current = worldAfter; // BaseGame.restart() swap
    jest.advanceTimersByTime(66);

    const lastModel = onModel.mock.calls[onModel.mock.calls.length - 1][0];
    expect(lastModel).not.toBeNull();
    expect(lastModel.statusText).toContain("TEST MISSION");
    expect(lastModel.ratio).toBeCloseTo(0.25);

    cleanup();
    onModel.mockClear();
    jest.advanceTimersByTime(200);
    expect(onModel).not.toHaveBeenCalled();
  });
});
