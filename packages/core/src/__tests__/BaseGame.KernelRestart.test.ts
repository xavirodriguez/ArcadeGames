import { BaseGame, GameLifecycleState } from "../runtime/BaseGame";
import { ArcadeKernel, ArcadeState } from "../runtime/ArcadeKernel";
import { BlueprintRegistryMap, ComponentRegistry } from "../ecs/World";
import { EventRegistry } from "../events/EventBus";

type KernelTestBlueprints = BlueprintRegistryMap<ComponentRegistry>;

class KernelRestartGame extends BaseGame<
  Record<string, never>,
  Record<string, never>,
  ComponentRegistry,
  EventRegistry,
  KernelTestBlueprints
> {
  public failNextRegister = false;

  constructor() {
    super({ manualLoop: true, headless: true });
  }

  public update(_dt: number): void {}

  public getGameState(): Record<string, never> {
    return {};
  }

  public isGameOver(): boolean {
    return false;
  }

  protected override async onRegisterSystems(): Promise<void> {
    if (this.failNextRegister) {
      this.failNextRegister = false;
      throw new Error("registration failed on demand");
    }
  }
}

function driveKernelTo(kernel: ArcadeKernel, target: ArcadeState): void {
  if (kernel.getState() === ArcadeState.PLAYING && target === ArcadeState.GAME_OVER) {
    kernel.transitionTo(ArcadeState.GAME_OVER);
    return;
  }
  const chains: Record<ArcadeState, ArcadeState[]> = {
    [ArcadeState.BOOT]: [],
    [ArcadeState.LOADING]: [ArcadeState.LOADING],
    [ArcadeState.TITLE]: [ArcadeState.LOADING, ArcadeState.TITLE],
    [ArcadeState.MENU]: [ArcadeState.LOADING, ArcadeState.MENU],
    [ArcadeState.PLAYING]: [ArcadeState.LOADING, ArcadeState.MENU, ArcadeState.PLAYING],
    [ArcadeState.PAUSED]: [ArcadeState.LOADING, ArcadeState.MENU, ArcadeState.PLAYING, ArcadeState.PAUSED],
    [ArcadeState.GAME_OVER]: [ArcadeState.LOADING, ArcadeState.MENU, ArcadeState.PLAYING, ArcadeState.GAME_OVER],
    [ArcadeState.STORY]: [ArcadeState.LOADING, ArcadeState.MENU, ArcadeState.STORY]
  };
  for (const next of chains[target]) {
    kernel.transitionTo(next);
  }
}

describe("BaseGame restart() kernel reconciliation (ST-011)", () => {
  test("restart from GAME_OVER rebuilds the session and returns the kernel to PLAYING", async () => {
    const game = new KernelRestartGame();
    await game.init();
    driveKernelTo(game.kernel, ArcadeState.GAME_OVER);
    const oldWorld = game.getWorld();

    await game.restart();

    expect(game.getWorld()).not.toBe(oldWorld);
    expect(game.getLifecycleState()).toBe(GameLifecycleState.RUNNING);
    expect(game.kernel.getState()).toBe(ArcadeState.PLAYING);

    game.destroy();
  });

  test("restart from PLAYING stays in PLAYING without throwing", async () => {
    const game = new KernelRestartGame();
    await game.init();
    driveKernelTo(game.kernel, ArcadeState.PLAYING);

    await game.restart();

    expect(game.kernel.getState()).toBe(ArcadeState.PLAYING);
    expect(game.getLifecycleState()).toBe(GameLifecycleState.RUNNING);

    game.destroy();
  });

  test("restart from PAUSED clears the pause and returns the kernel to PLAYING", async () => {
    const game = new KernelRestartGame();
    await game.init();
    driveKernelTo(game.kernel, ArcadeState.PLAYING);
    game.pause();
    expect(game.kernel.getState()).toBe(ArcadeState.PAUSED);
    expect(game.isPausedState()).toBe(true);

    await game.restart();

    expect(game.kernel.getState()).toBe(ArcadeState.PLAYING);
    expect(game.isPausedState()).toBe(false);
    expect(game.getLifecycleState()).toBe(GameLifecycleState.RUNNING);

    game.destroy();
  });

  test("repeated GAME_OVER -> restart cycles never throw invalid transitions", async () => {
    const game = new KernelRestartGame();
    await game.init();

    for (let cycle = 0; cycle < 3; cycle += 1) {
      driveKernelTo(game.kernel, ArcadeState.GAME_OVER);
      await game.restart();
      expect(game.kernel.getState()).toBe(ArcadeState.PLAYING);
    }

    game.destroy();
  });

  test.each([
    ArcadeState.BOOT,
    ArcadeState.LOADING,
    ArcadeState.TITLE,
    ArcadeState.MENU,
    ArcadeState.STORY
  ])("restart leaves navigation state %s untouched", async (state) => {
    const game = new KernelRestartGame();
    await game.init();
    driveKernelTo(game.kernel, state);

    await game.restart();

    expect(game.kernel.getState()).toBe(state);
    expect(game.getLifecycleState()).toBe(GameLifecycleState.RUNNING);

    game.destroy();
  });

  test("a failing re-init leaves the kernel in GAME_OVER; a later successful restart recovers to PLAYING", async () => {
    const game = new KernelRestartGame();
    await game.init();
    driveKernelTo(game.kernel, ArcadeState.GAME_OVER);

    game.failNextRegister = true;
    await expect(game.restart()).rejects.toThrow("registration failed on demand");
    expect(game.kernel.getState()).toBe(ArcadeState.GAME_OVER);

    await game.restart();
    expect(game.kernel.getState()).toBe(ArcadeState.PLAYING);
    expect(game.getLifecycleState()).toBe(GameLifecycleState.RUNNING);

    game.destroy();
  });
});
