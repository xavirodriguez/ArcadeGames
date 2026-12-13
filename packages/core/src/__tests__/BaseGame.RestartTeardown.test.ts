import { BaseGame, BaseGameConfig, GameLifecycleState } from "../runtime/BaseGame";
import { BlueprintRegistryMap, ComponentRegistry } from "../ecs/World";
import { EventRegistry } from "../events/EventBus";
import type { IAudioPlayer } from "../audio/IAudioPlayer";
import type { IInputSystem } from "../input/InputSystem";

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

  public async loadSFX(id: string, _options: unknown): Promise<void> {
    this.sfxCache.add(id);
  }

  public playSFX(id: string, _options?: unknown): void {
    if (this.sfxCache.has(id)) {
      this.playedSfx.push(id);
    }
  }

  public playBGM(_id: string, _options?: unknown): void {}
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

  // Sin la keyword override en la fase roja: el hook aun no existe en BaseGame
  // y el test debe fallar por comportamiento, no por error de compilacion.
  protected onTeardown(): void {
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
