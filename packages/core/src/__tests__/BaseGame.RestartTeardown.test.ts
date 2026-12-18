import { BaseGame, BaseGameConfig, GameLifecycleState } from "../runtime/BaseGame";
import { BlueprintRegistryMap, ComponentRegistry, World } from "../ecs/World";
import { EventRegistry } from "../events/EventBus";
import { System, SystemPhase } from "../ecs/System";
import type { IAudioPlayer } from "../audio/IAudioPlayer";
import type { AudioAssetSource, AudioPlayOptions } from "../audio/AudioTypes";
import type { IInputSystem } from "../input/InputSystem";
import type { GameError, GameErrorReporter } from "../diagnostics";

type TeardownTestInput = { thrust: boolean };
type TeardownTestBlueprints = BlueprintRegistryMap<ComponentRegistry>;
type TeardownTestConfig = BaseGameConfig<ComponentRegistry, EventRegistry, TeardownTestInput, TeardownTestBlueprints>;

/**
 * Audio double mirroring WebAudioPlayer.dispose(): disposing empties the
 * decoded SFX cache, so a sound loaded before a restart only keeps playing
 * after it when dispose() was not called during the restart.
 */
class CachingAudioDouble implements IAudioPlayer {
  public disposeCalls = 0;
  public releaseAllCalls = 0;
  public readonly playedSfx: string[] = [];
  private readonly sfxCache = new Set<string>();

  public async loadSFX(id: string, _source: AudioAssetSource): Promise<void> {
    this.sfxCache.add(id);
  }

  public playSFX(id: string, _options?: AudioPlayOptions): void {
    if (this.sfxCache.has(id)) {
      this.playedSfx.push(id);
    }
  }

  public playBGM(_id: string, _source?: AudioAssetSource): void {}
  public stopBGM(): void {}
  public pauseBGM(): void {}
  public setMasterVolume(_v: number): void {}
  public setSFXVolume(_v: number): void {}
  public setBGMVolume(_v: number): void {}
  public playSpatialSFX(
    _id: string,
    _x: number,
    _y: number,
    _listenerX: number,
    _listenerY: number,
    _maxDistance: number
  ): void {}

  public dispose(): void {
    this.disposeCalls += 1;
    this.sfxCache.clear();
  }

  public releaseAll(): void {
    this.releaseAllCalls += 1;
    this.sfxCache.clear();
  }

  public hasLoaded(id: string): boolean {
    return this.sfxCache.has(id);
  }
}

class SpyInputDouble implements IInputSystem<TeardownTestInput> {
  public disposeCalls = 0;
  private readonly actions = new Map<string, boolean>();

  public setOverride(action: keyof TeardownTestInput & string, pressed: boolean): void {
    this.actions.set(action, pressed);
  }

  public clearOverride(action: keyof TeardownTestInput & string): void {
    this.actions.delete(action);
  }

  public getAction(action: keyof TeardownTestInput & string): boolean {
    return this.actions.get(action) ?? false;
  }

  public bind(_action: keyof TeardownTestInput & string, _keys: string[]): void {}

  public dispose(): void {
    this.disposeCalls += 1;
  }
}

class RestartTeardownGame extends BaseGame<Record<string, never>, TeardownTestInput, ComponentRegistry, EventRegistry, TeardownTestBlueprints> {
  public teardownCalls = 0;

  constructor(config: TeardownTestConfig = {}) {
    super({ ...config, manualLoop: true });
  }

  public update(_dt: number): void {}

  public getGameState(): Record<string, never> {
    return {};
  }

  public isGameOver(): boolean {
    return false;
  }

  protected override onTeardown(): void {
    this.teardownCalls += 1;
  }
}

function createGame(): {
  game: RestartTeardownGame;
  audio: CachingAudioDouble;
  input: SpyInputDouble;
} {
  const audio = new CachingAudioDouble();
  const input = new SpyInputDouble();
  const game = new RestartTeardownGame({ audio, inputSystem: input, headless: true });
  return { game, audio, input };
}

class CapturingErrorReporter implements GameErrorReporter {
  public readonly reports: GameError[] = [];

  public report(error: GameError): void {
    this.reports.push(error);
  }
}

class ThrowingDisposeSystem extends System<ComponentRegistry> {
  public override update(_world: World<ComponentRegistry>, _deltaTime: number): void {}

  public override dispose(): void {
    throw new Error("ThrowingDisposeSystem dispose failed");
  }
}

class ThrowingDisposeRestartGame extends RestartTeardownGame {
  protected override async onRegisterSystems(): Promise<void> {
    this.world.addSystem(new ThrowingDisposeSystem(), { phase: SystemPhase.Simulation });
  }
}

class FlakyInitGame extends RestartTeardownGame {
  public failNextInit = false;

  protected override async onInitializeEntities(): Promise<void> {
    if (this.failNextInit) {
      this.failNextInit = false;
      throw new Error("init exploded");
    }
  }
}

class SlowBeforeRestartGame extends RestartTeardownGame {
  public beforeRestartCalls = 0;
  public gate: Promise<void> | null = null;

  protected override async onBeforeRestart(): Promise<void> {
    this.beforeRestartCalls += 1;
    if (this.gate) {
      await this.gate;
    }
  }
}

class ThrowingTeardownGame extends RestartTeardownGame {
  protected override onTeardown(): void {
    super.onTeardown();
    throw new Error("teardown exploded");
  }
}

describe("BaseGame restart() teardown keeps injected audio/input alive", () => {
  test("restart() does not dispose injected audio or input", async () => {
    const { game, audio, input } = createGame();
    await game.init();

    await game.restart();

    expect(audio.disposeCalls).toBe(0);
    expect(audio.releaseAllCalls).toBe(0);
    expect(input.disposeCalls).toBe(0);
    expect(game.getLifecycleState()).toBe(GameLifecycleState.RUNNING);

    game.destroy();
  });

  test("an SFX loaded before restart() still plays after restart()", async () => {
    const { game, audio } = createGame();
    await game.init();

    await audio.loadSFX("laser", {});
    audio.playSFX("laser");
    expect(audio.playedSfx).toEqual(["laser"]);

    await game.restart();

    expect(audio.hasLoaded("laser")).toBe(true);
    audio.playSFX("laser");
    expect(audio.playedSfx).toEqual(["laser", "laser"]);

    game.destroy();
  });

  test("PlaySFX events keep routing to the injected audio after restart()", async () => {
    const { game, audio } = createGame();
    await game.init();

    await audio.loadSFX("hit", {});
    game.getEventBus().emit("PlaySFX", { name: "hit" });
    expect(audio.playedSfx).toEqual(["hit"]);

    await game.restart();

    game.getEventBus().emit("PlaySFX", { name: "hit" });
    expect(audio.playedSfx).toEqual(["hit", "hit"]);

    game.destroy();
  });

  test("onTeardown runs exactly once on restart() and exactly once on destroy()", async () => {
    const restarted = createGame();
    await restarted.game.init();
    await restarted.game.restart();
    expect(restarted.game.teardownCalls).toBe(1);
    restarted.game.destroy();

    const destroyed = createGame();
    await destroyed.game.init();
    destroyed.game.destroy();
    expect(destroyed.game.teardownCalls).toBe(1);
  });

  test("destroy() disposes injected audio and input exactly once each", async () => {
    const { game, audio, input } = createGame();
    await game.init();

    game.destroy();

    expect(audio.disposeCalls).toBe(1);
    expect(audio.releaseAllCalls).toBe(0);
    expect(input.disposeCalls).toBe(1);
    expect(game.getLifecycleState()).toBe(GameLifecycleState.DESTROYED);
  });
});

describe("BaseGame repeated restart cycles keep input/audio operative", () => {
  test("init -> restart x3 -> destroy keeps input and audio usable and listeners exactly-once", async () => {
    const { game, audio, input } = createGame();
    await game.init();
    await audio.loadSFX("laser", {});

    const assertUsable = (expectedTeardownCalls: number, expectedWorld: unknown) => {
      expect(game.getLifecycleState()).toBe(GameLifecycleState.RUNNING);
      expect(game.getWorld()).toBe(expectedWorld);
      expect(game.teardownCalls).toBe(expectedTeardownCalls);
      expect(audio.disposeCalls).toBe(0);
      expect(audio.releaseAllCalls).toBe(0);
      expect(input.disposeCalls).toBe(0);

      // Input still flows through the same injected instance.
      game.setInputState({ thrust: true });
      expect(input.getAction("thrust")).toBe(true);
      game.setInputState({ thrust: false });
      expect(input.getAction("thrust")).toBe(false);
      expect(game.getInputSystem()).toBe(input);
      expect(game.audio).toBe(audio);

      // Pre-loaded SFX still plays, and PlaySFX routes exactly once
      // (a duplicated listener would append two entries per emit).
      const playedBefore = audio.playedSfx.length;
      audio.playSFX("laser");
      expect(audio.playedSfx.length).toBe(playedBefore + 1);
      game.getEventBus().emit("PlaySFX", { name: "laser" });
      expect(audio.playedSfx.length).toBe(playedBefore + 2);
    };

    let currentWorld = game.getWorld();
    assertUsable(0, currentWorld);

    for (let cycle = 1; cycle <= 3; cycle += 1) {
      await game.restart();

      const freshWorld = game.getWorld();
      expect(freshWorld).not.toBe(currentWorld);
      currentWorld = freshWorld;
      assertUsable(cycle, freshWorld);
    }

    game.destroy();

    expect(game.teardownCalls).toBe(4);
    expect(audio.disposeCalls).toBe(1);
    expect(audio.releaseAllCalls).toBe(0);
    expect(input.disposeCalls).toBe(1);
    expect(game.getLifecycleState()).toBe(GameLifecycleState.DESTROYED);
  });

  test("new World schedule reports errors with gameId/sessionId context after two restarts", async () => {
    const reporter = new CapturingErrorReporter();
    const audio = new CachingAudioDouble();
    const input = new SpyInputDouble();
    const game = new ThrowingDisposeRestartGame({
      audio,
      inputSystem: input,
      headless: true,
      gameId: "restart-schedule-game",
      errorReporter: reporter
    });

    await game.init();
    await game.restart();
    await game.restart();

    // The current world was created by the second restart(). Provoke a
    // schedule error on it: teardown clearSystems() calls the throwing
    // system's dispose(), which Schedule reports via its error reporter.
    reporter.reports.length = 0;

    await game.restart();

    // Filter by context.system: only Schedule-originated reports carry it
    // (BaseGame's own safely() report for the same failure does not), so
    // this cannot pass without the new world's Schedule reporter restored.
    const shutdownReports = reporter.reports.filter(
      (entry) =>
        entry.error.message === "ThrowingDisposeSystem dispose failed" &&
        entry.context.system === "ThrowingDisposeSystem"
    );
    expect(shutdownReports.length).toBeGreaterThanOrEqual(1);
    const report = shutdownReports[shutdownReports.length - 1];
    expect(report.context.gameId).toBe("restart-schedule-game");
    expect(report.context.sessionId).toBe(game.sessionId);
    expect(report.context.phase).toBe("shutdown");
    expect(report.context.system).toBe("ThrowingDisposeSystem");

    // The cleanup failure did not abort the restart.
    expect(game.getLifecycleState()).toBe(GameLifecycleState.RUNNING);
    expect(audio.disposeCalls).toBe(0);
    expect(input.disposeCalls).toBe(0);

    game.destroy();
  });
});

describe("BaseGame restart/destroy failure and idempotency paths", () => {
  test("restart() after a failed init() recovers to RUNNING", async () => {
    const audio = new CachingAudioDouble();
    const input = new SpyInputDouble();
    const flaky = new FlakyInitGame({
      audio,
      inputSystem: input,
      headless: true
    });
    flaky.failNextInit = true;

    await expect(flaky.init()).rejects.toThrow("init exploded");
    expect(flaky.getLifecycleState()).toBe(GameLifecycleState.ERROR);
    expect(audio.disposeCalls).toBe(0);
    expect(input.disposeCalls).toBe(0);

    await flaky.restart();

    expect(flaky.getLifecycleState()).toBe(GameLifecycleState.RUNNING);
    expect(audio.disposeCalls).toBe(0);
    expect(input.disposeCalls).toBe(0);
    flaky.setInputState({ thrust: true });
    expect(input.getAction("thrust")).toBe(true);

    flaky.destroy();
    expect(flaky.getLifecycleState()).toBe(GameLifecycleState.DESTROYED);
    expect(audio.disposeCalls).toBe(1);
    expect(input.disposeCalls).toBe(1);
  });

  test("destroy() after a failed init() releases providers exactly once", async () => {
    const audio = new CachingAudioDouble();
    const input = new SpyInputDouble();
    const flaky = new FlakyInitGame({ audio, inputSystem: input, headless: true });
    flaky.failNextInit = true;

    await expect(flaky.init()).rejects.toThrow("init exploded");
    expect(flaky.getLifecycleState()).toBe(GameLifecycleState.ERROR);

    flaky.destroy();

    expect(flaky.getLifecycleState()).toBe(GameLifecycleState.DESTROYED);
    expect(audio.disposeCalls).toBe(1);
    expect(input.disposeCalls).toBe(1);
  });

  test("repeated destroy() calls are idempotent (teardown and disposers run once)", async () => {
    const { game, audio, input } = createGame();
    await game.init();

    game.destroy();
    game.destroy();
    game.destroy();

    expect(game.teardownCalls).toBe(1);
    expect(audio.disposeCalls).toBe(1);
    expect(audio.releaseAllCalls).toBe(0);
    expect(input.disposeCalls).toBe(1);
    expect(game.getLifecycleState()).toBe(GameLifecycleState.DESTROYED);
  });

  test("restart() after destroy() is a no-op and does not resurrect providers", async () => {
    const { game, audio, input } = createGame();
    await game.init();
    game.destroy();

    await game.restart();

    expect(game.getLifecycleState()).toBe(GameLifecycleState.DESTROYED);
    expect(game.teardownCalls).toBe(1);
    expect(audio.disposeCalls).toBe(1);
    expect(input.disposeCalls).toBe(1);
  });

  test("concurrent restart() while one is in flight is ignored", async () => {
    const audio = new CachingAudioDouble();
    const input = new SpyInputDouble();
    const game = new SlowBeforeRestartGame({ audio, inputSystem: input, headless: true });
    await game.init();

    let releaseGate: () => void = () => {};
    game.gate = new Promise<void>((resolve) => {
      releaseGate = resolve;
    });

    const firstRestart = game.restart();
    await game.restart();

    // Second call returned immediately without running hooks again.
    expect(game.beforeRestartCalls).toBe(1);
    expect(game.teardownCalls).toBe(0);

    releaseGate();
    await firstRestart;

    expect(game.beforeRestartCalls).toBe(1);
    expect(game.teardownCalls).toBe(1);
    expect(game.getLifecycleState()).toBe(GameLifecycleState.RUNNING);
    expect(audio.disposeCalls).toBe(0);
    expect(input.disposeCalls).toBe(0);

    game.destroy();
  });

  test("onTeardown failure during destroy() still disposes input and audio", async () => {
    const audio = new CachingAudioDouble();
    const input = new SpyInputDouble();
    const game = new ThrowingTeardownGame({ audio, inputSystem: input, headless: true });
    await game.init();

    expect(() => game.destroy()).toThrow("teardown exploded");

    expect(audio.disposeCalls).toBe(1);
    expect(input.disposeCalls).toBe(1);
    expect(game.getLifecycleState()).toBe(GameLifecycleState.DESTROYED);

    // Terminal disposal already ran: a retry must not dispose twice.
    game.destroy();
    expect(audio.disposeCalls).toBe(1);
    expect(input.disposeCalls).toBe(1);
  });

  test("onTeardown failure during restart() surfaces, leaves DESTROYED, and destroy() still releases providers once", async () => {
    const audio = new CachingAudioDouble();
    const input = new SpyInputDouble();
    const game = new ThrowingTeardownGame({ audio, inputSystem: input, headless: true });
    await game.init();

    await expect(game.restart()).rejects.toThrow("teardown exploded");
    expect(game.getLifecycleState()).toBe(GameLifecycleState.DESTROYED);
    // Restart never disposes providers, even when teardown fails.
    expect(audio.disposeCalls).toBe(0);
    expect(input.disposeCalls).toBe(0);

    expect(() => game.destroy()).toThrow("teardown exploded");
    expect(audio.disposeCalls).toBe(1);
    expect(input.disposeCalls).toBe(1);

    game.destroy();
    expect(audio.disposeCalls).toBe(1);
    expect(input.disposeCalls).toBe(1);
  });
});
