import type { FrameScheduler } from "../FrameScheduler";
import type { RenderFrameMeta } from "../GameLoop";
import { LoopCoordinator, type LoopStage, type RenderSink } from "../LoopCoordinator";

class ManualScheduler implements FrameScheduler {
  public currentTime = 0;
  now(): number {
    return this.currentTime;
  }
  requestFrame(): unknown {
    return 0;
  }
  cancelFrame(): void {}
}

describe("LoopCoordinator", () => {
  it("runs simulation without a renderer, attaches/detaches views, and passes RenderFrameMeta", () => {
    const scheduler = new ManualScheduler();
    let simTicks = 0;
    let hudTicks = 0;
    const renderCalls: Array<{ alpha: number; rawDt: number; nowMs: number; throttle: number }> = [];
    const audioUpdates: number[] = [];
    let detachedCount = 0;

    const coordinator = new LoopCoordinator<{ throttle: number }>(
      {
        scheduler,
        manual: true,
        step: 1 / 60,
        maxDelta: 0.1,
        hudIntervalSec: 0.05,
      },
      {
        getInput: () => ({ throttle: 0.75 }),
        onSimulationStep: () => {
          simTicks++;
        },
        onHudTick: () => {
          hudTicks++;
        },
      }
    );

    coordinator.start();
    expect(coordinator.isRunning).toBe(true);
    expect(coordinator.hasRenderer).toBe(false);

    // Runs simulation & HUD even when no renderer is attached
    scheduler.currentTime = 50;
    coordinator.stepFrame(50);
    expect(simTicks).toBe(3);
    expect(hudTicks).toBe(1);
    expect(renderCalls).toHaveLength(0);

    const sink: RenderSink<{ throttle: number }> = {
      onAudioUpdate: (rawDt) => audioUpdates.push(rawDt),
      render: (meta: RenderFrameMeta, input) => {
        renderCalls.push({
          alpha: meta.alpha,
          rawDt: meta.rawDt,
          nowMs: meta.nowMs,
          throttle: input.throttle,
        });
      },
      onDetach: () => {
        detachedCount++;
      },
    };

    coordinator.attachRenderer(sink);
    expect(coordinator.hasRenderer).toBe(true);

    scheduler.currentTime = 75;
    coordinator.stepFrame(75);
    expect(renderCalls).toHaveLength(1);
    expect(renderCalls[0].rawDt).toBeCloseTo(0.025, 5);
    expect(renderCalls[0].nowMs).toBe(75);
    expect(renderCalls[0].throttle).toBe(0.75);
    expect(audioUpdates).toHaveLength(1);

    coordinator.detachRenderer();
    expect(coordinator.hasRenderer).toBe(false);
    expect(detachedCount).toBe(1);
    expect(coordinator.isRunning).toBe(true);

    // Simulation continues after detaching renderer
    scheduler.currentTime = 100;
    coordinator.stepFrame(100);
    expect(simTicks).toBe(6);
    expect(renderCalls).toHaveLength(1);

    coordinator.stop();
    expect(coordinator.isRunning).toBe(false);
  });

  it("isolates render and hud errors without stopping authoritative simulation", () => {
    const scheduler = new ManualScheduler();
    let simTicks = 0;
    const errors: Array<{ stage: LoopStage; message: string }> = [];

    const coordinator = new LoopCoordinator<{ fire: boolean }>(
      {
        scheduler,
        manual: true,
        step: 1 / 60,
        hudIntervalSec: 0.01,
        renderer: {
          render: () => {
            throw new Error("WebGL context lost");
          },
        },
      },
      {
        getInput: () => ({ fire: true }),
        onSimulationStep: () => {
          simTicks++;
        },
        onHudTick: () => {
          throw new Error("HUD render boom");
        },
        onError: (stage, error) => {
          errors.push({ stage, message: error.message });
        },
      }
    );

    coordinator.start();
    coordinator.stepFrame(20);
    coordinator.stepFrame(40);

    expect(simTicks).toBe(2);
    expect(coordinator.isRunning).toBe(true);
    expect(errors).toEqual([
      { stage: "render", message: "WebGL context lost" },
      { stage: "hud", message: "HUD render boom" },
      { stage: "render", message: "WebGL context lost" },
      { stage: "hud", message: "HUD render boom" },
    ]);
    coordinator.stop();
  });

  it("isolates simulation stage errors when isolateSimulationErrors is true and resets HUD timer on resume", () => {
    const scheduler = new ManualScheduler();
    let hudTicks = 0;
    const stages: LoopStage[] = [];

    const coordinator = new LoopCoordinator<number>(
      {
        scheduler,
        manual: true,
        step: 1 / 60,
        hudIntervalSec: 0.05,
      },
      {
        getInput: () => 1,
        onSimulationStep: () => {
          throw new Error("Sim transient error");
        },
        onHudTick: () => {
          hudTicks++;
        },
        onError: (stage) => stages.push(stage),
      }
    );

    coordinator.start();
    coordinator.stepFrame(40);
    expect(stages).toEqual(["simulation", "simulation"]);
    expect(hudTicks).toBe(0);

    // Pause + resume should clear the 40ms partial HUD accumulator so a 20ms frame after resume does not burst
    coordinator.pause();
    scheduler.currentTime = 40;
    coordinator.resume();
    coordinator.stepFrame(60);
    expect(hudTicks).toBe(0);

    coordinator.stepFrame(95);
    expect(hudTicks).toBe(1);
    coordinator.stop();
  });
});
