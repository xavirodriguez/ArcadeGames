import { BaseGame, BaseGameConfig, GameLifecycleState } from "../runtime/BaseGame";
import { GameError } from "../diagnostics";

/**
 * Simple Deferred helper without `!`, `any`, or casts.
 * Signals hook entry and release for destroy-during-hook tests.
 */
function createDeferred<T = void>(): {
  promise: Promise<T>;
  resolve: (value: T | PromiseLike<T>) => void;
  reject: (reason?: unknown) => void;
} {
  let resolveFn: ((value: T | PromiseLike<T>) => void) | undefined = undefined;
  let rejectFn: ((reason?: unknown) => void) | undefined = undefined;
  const promise = new Promise<T>((resolve, reject) => {
    resolveFn = resolve;
    rejectFn = reject;
  });
  return {
    promise,
    resolve: (value: T | PromiseLike<T>) => {
      resolveFn?.(value);
    },
    reject: (reason?: unknown) => {
      rejectFn?.(reason);
    }
  };
}

type FailurePoint = "register" | "preload" | "entities" | null;

class CharacterizationGame extends BaseGame<any, any, any, any, any> {
  public calls: string[] = [];
  public errorReporterCalls: Array<{ phase: string }> = [];
  public failAt: FailurePoint = null;
  public failError: Error | undefined = undefined;

  // Per-hook entry/release signals for destroy-during-hook tests
  public registerEntered = createDeferred<void>();
  public registerReleased = createDeferred<void>();
  public preloadEntered = createDeferred<void>();
  public preloadReleased = createDeferred<void>();
  public entitiesEntered = createDeferred<void>();
  public entitiesReleased = createDeferred<void>();

  constructor(config: BaseGameConfig<any, any> = {}) {
    super({
      ...config,
      errorReporter: {
        report: (error: GameError) => {
          this.errorReporterCalls.push({ phase: error.context.phase });
        }
      }
    });
  }

  public update(_dt: number): void {}
  public getGameState(): any { return {}; }
  public isGameOver(): boolean { return false; }

  protected override async onRegisterSystems(): Promise<void> {
    this.calls.push("register");
    this.registerEntered.resolve(undefined);
    await this.registerReleased.promise;
    if (this.failAt === "register" && this.failError) {
      throw this.failError;
    }
  }

  protected override async onPreloadAssets(): Promise<void> {
    this.calls.push("preload");
    this.preloadEntered.resolve(undefined);
    await this.preloadReleased.promise;
    if (this.failAt === "preload" && this.failError) {
      throw this.failError;
    }
  }

  protected override async onInitializeEntities(): Promise<void> {
    this.calls.push("entities");
    this.entitiesEntered.resolve(undefined);
    await this.entitiesReleased.promise;
    if (this.failAt === "entities" && this.failError) {
      throw this.failError;
    }
  }
}

/** Release all hook deferreds so init() can complete normally. */
function releaseAllHooks(game: CharacterizationGame): void {
  game.registerReleased.resolve(undefined);
  game.preloadReleased.resolve(undefined);
  game.entitiesReleased.resolve(undefined);
}

describe("BaseGame init/destroy characterization", () => {
  beforeEach(() => {
    jest.useRealTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe("init() hook ordering and lifecycle", () => {
    test("init ejecuta hooks en orden register, preload, entities y termina en RUNNING", async () => {
      const game = new CharacterizationGame({ headless: false, manualLoop: true });
      const startSpy = jest.spyOn(game.getGameLoop(), "start").mockImplementation(() => {});

      releaseAllHooks(game);
      await game.init();

      expect(game.calls).toEqual(["register", "preload", "entities"]);
      expect(game.getLifecycleState()).toBe(GameLifecycleState.RUNNING);
      expect(startSpy).toHaveBeenCalledTimes(1);
    });

    test("con headless se salta preload y termina en RUNNING", async () => {
      const game = new CharacterizationGame({ headless: true, manualLoop: true });
      const startSpy = jest.spyOn(game.getGameLoop(), "start").mockImplementation(() => {});

      releaseAllHooks(game);
      await game.init();

      expect(game.calls).toEqual(["register", "entities"]);
      expect(game.getLifecycleState()).toBe(GameLifecycleState.RUNNING);
      expect(startSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe("init() hook failures", () => {
    test("fallo en registro: fase 'registration', no ejecuta hooks siguientes, lifecycle ERROR, rechaza con error original", async () => {
      const game = new CharacterizationGame({ manualLoop: true });
      const failError = new Error("registration boom");
      game.failAt = "register";
      game.failError = failError;
      const startSpy = jest.spyOn(game.getGameLoop(), "start").mockImplementation(() => {});

      // Release register so the hook can proceed to throw
      game.registerReleased.resolve(undefined);

      await expect(game.init()).rejects.toBe(failError);
      expect(game.calls).toEqual(["register"]);
      expect(game.getLifecycleState()).toBe(GameLifecycleState.ERROR);
      expect(startSpy).not.toHaveBeenCalled();
      // Verify error reporter was called with "registration" phase
      expect(game.errorReporterCalls.some((c) => c.phase === "registration")).toBe(true);
    });

    test("fallo en preload: fase 'initialization'", async () => {
      const game = new CharacterizationGame({ headless: false, manualLoop: true });
      const failError = new Error("preload boom");
      game.failAt = "preload";
      game.failError = failError;

      // Release register and preload so hooks can proceed
      game.registerReleased.resolve(undefined);
      game.preloadReleased.resolve(undefined);

      await expect(game.init()).rejects.toBe(failError);
      expect(game.calls).toEqual(["register", "preload"]);
      expect(game.getLifecycleState()).toBe(GameLifecycleState.ERROR);
      expect(game.errorReporterCalls.some((c) => c.phase === "initialization")).toBe(true);
    });

    test("fallo en entities: fase 'initialization'", async () => {
      const game = new CharacterizationGame({ headless: true, manualLoop: true });
      const failError = new Error("entities boom");
      game.failAt = "entities";
      game.failError = failError;

      // Release all hooks so init can proceed to entities
      releaseAllHooks(game);

      await expect(game.init()).rejects.toBe(failError);
      expect(game.calls).toEqual(["register", "entities"]);
      expect(game.getLifecycleState()).toBe(GameLifecycleState.ERROR);
      expect(game.errorReporterCalls.some((c) => c.phase === "initialization")).toBe(true);
    });
  });

  describe("destroy() during in-flight hooks", () => {
    test("destroy() durante onRegisterSystems: lifecycle DESTROYED, loop.start no se llama", async () => {
      const game = new CharacterizationGame({ manualLoop: true });
      const startSpy = jest.spyOn(game.getGameLoop(), "start").mockImplementation(() => {});

      const initPromise = game.init();

      // Wait until the hook has really entered (suspended at await)
      await game.registerEntered.promise;

      // Destroy while the hook is in flight
      game.destroy();

      // Release the hook so it can observe DESTROYED and return
      game.registerReleased.resolve(undefined);

      await initPromise;

      expect(game.getLifecycleState()).toBe(GameLifecycleState.DESTROYED);
      expect(startSpy).not.toHaveBeenCalled();
    });

    test("destroy() durante onPreloadAssets: lifecycle DESTROYED, loop.start no se llama", async () => {
      const game = new CharacterizationGame({ headless: false, manualLoop: true });
      const startSpy = jest.spyOn(game.getGameLoop(), "start").mockImplementation(() => {});

      const initPromise = game.init();

      // Let register complete
      await game.registerEntered.promise;
      game.registerReleased.resolve(undefined);

      // Wait until preload has really entered
      await game.preloadEntered.promise;

      // Destroy while preload is in flight
      game.destroy();

      // Release preload
      game.preloadReleased.resolve(undefined);

      await initPromise;

      expect(game.getLifecycleState()).toBe(GameLifecycleState.DESTROYED);
      expect(startSpy).not.toHaveBeenCalled();
    });

    test("destroy() durante onInitializeEntities: lifecycle DESTROYED, loop.start no se llama", async () => {
      const game = new CharacterizationGame({ headless: true, manualLoop: true });
      const startSpy = jest.spyOn(game.getGameLoop(), "start").mockImplementation(() => {});

      const initPromise = game.init();

      // Let register complete
      await game.registerEntered.promise;
      game.registerReleased.resolve(undefined);

      // Wait until entities has really entered
      await game.entitiesEntered.promise;

      // Destroy while entities is in flight
      game.destroy();

      // Release entities
      game.entitiesReleased.resolve(undefined);

      await initPromise;

      expect(game.getLifecycleState()).toBe(GameLifecycleState.DESTROYED);
      expect(startSpy).not.toHaveBeenCalled();
    });
  });

  describe("init() timeout (fake timers)", () => {
    test("init rechaza con 'Game initialization timed out', lifecycle ERROR, sin reporte al errorReporter", async () => {
      jest.useFakeTimers();

      // Hook never resolves -> init will time out
      const game = new CharacterizationGame({ initTimeout: 50, manualLoop: true });
      const startSpy = jest.spyOn(game.getGameLoop(), "start").mockImplementation(() => {});

      const initPromise = game.init();

      // Advance timers past the timeout
      jest.advanceTimersByTime(100);

      await expect(initPromise).rejects.toThrow("Game initialization timed out");
      expect(game.getLifecycleState()).toBe(GameLifecycleState.ERROR);
      expect(startSpy).not.toHaveBeenCalled();
      // Comportamiento actual: el timeout no se reporta al errorReporter
      expect(game.errorReporterCalls.length).toBe(0);

      jest.useRealTimers();
    });

    test("(comportamiento actual, ver hallazgo) tras timeout, initPromise sigue ejecutando hooks y lifecycle queda en ERROR", async () => {
      jest.useFakeTimers();

      const game = new CharacterizationGame({ initTimeout: 50, manualLoop: true });
      // Don't .catch() — we need the rejection to propagate
      const initPromise = game.init();

      jest.advanceTimersByTime(100);

      await expect(initPromise).rejects.toThrow("Game initialization timed out");
      expect(game.getLifecycleState()).toBe(GameLifecycleState.ERROR);

      // Resolve register so hooks continue. Headless (window undefined in Node)
      // skips preload, so entities runs directly after register.
      game.registerReleased.resolve(undefined);

      // Wait for entities to be reached
      await game.entitiesEntered.promise;
      game.entitiesReleased.resolve(undefined);

      expect(game.calls).toContain("entities");
      // Lifecycle stays ERROR even though hooks ran
      expect(game.getLifecycleState()).toBe(GameLifecycleState.ERROR);

      jest.useRealTimers();
    });
  });

  describe("destroy() shutdown error handling", () => {
    test("fallo en clearSystems: fase 'shutdown', no impide eventBus.clear ni dispose", async () => {
      const mockAudio = {
        loadSFX: jest.fn(),
        playSFX: jest.fn(),
        playBGM: jest.fn(),
        stopBGM: jest.fn(),
        pauseBGM: jest.fn(),
        setMasterVolume: jest.fn(),
        setSFXVolume: jest.fn(),
        setBGMVolume: jest.fn(),
        playSpatialSFX: jest.fn(),
        dispose: jest.fn(),
        releaseAll: jest.fn()
      };
      const mockInput = {
        setOverride: jest.fn(),
        clearOverride: jest.fn(),
        getAction: jest.fn(),
        bind: jest.fn(),
        dispose: jest.fn()
      };
      const game = new CharacterizationGame({
        audio: mockAudio,
        inputSystem: mockInput,
        manualLoop: true
      });
      // Release all hooks so init() completes
      releaseAllHooks(game);
      await game.init();

      jest
        .spyOn(game.world.schedule, "clearSystems")
        .mockImplementation(() => {
          throw new Error("clearSystems boom");
        });

      game.destroy();

      expect(game.errorReporterCalls.some((c) => c.phase === "shutdown")).toBe(true);
      // eventBus.clear ran: new handlers added after clear still work
      const handler = jest.fn();
      game.eventBus.on("test-clear", handler);
      game.eventBus.emit("test-clear", {});
      expect(handler).toHaveBeenCalledTimes(1);
      // dispose still ran
      expect(mockInput.dispose).toHaveBeenCalledTimes(1);
      expect(mockAudio.dispose).toHaveBeenCalledTimes(1);
    });

    test("fallo en input.dispose no impide audio.dispose", async () => {
      const mockAudio = {
        loadSFX: jest.fn(),
        playSFX: jest.fn(),
        playBGM: jest.fn(),
        stopBGM: jest.fn(),
        pauseBGM: jest.fn(),
        setMasterVolume: jest.fn(),
        setSFXVolume: jest.fn(),
        setBGMVolume: jest.fn(),
        playSpatialSFX: jest.fn(),
        dispose: jest.fn(),
        releaseAll: jest.fn()
      };
      const mockInput = {
        setOverride: jest.fn(),
        clearOverride: jest.fn(),
        getAction: jest.fn(),
        bind: jest.fn(),
        dispose: jest.fn().mockImplementation(() => {
          throw new Error("input dispose boom");
        })
      };
      const game = new CharacterizationGame({
        audio: mockAudio,
        inputSystem: mockInput,
        manualLoop: true
      });
      releaseAllHooks(game);
      await game.init();

      game.destroy();

      expect(mockInput.dispose).toHaveBeenCalledTimes(1);
      expect(mockAudio.dispose).toHaveBeenCalledTimes(1);
      expect(game.errorReporterCalls.some((c) => c.phase === "shutdown")).toBe(true);
    });

    test("audio.dispose tiene prioridad sobre releaseAll", async () => {
      const mockAudio = {
        loadSFX: jest.fn(),
        playSFX: jest.fn(),
        playBGM: jest.fn(),
        stopBGM: jest.fn(),
        pauseBGM: jest.fn(),
        setMasterVolume: jest.fn(),
        setSFXVolume: jest.fn(),
        setBGMVolume: jest.fn(),
        playSpatialSFX: jest.fn(),
        dispose: jest.fn(),
        releaseAll: jest.fn()
      };
      const game = new CharacterizationGame({ audio: mockAudio, manualLoop: true });
      releaseAllHooks(game);
      await game.init();

      game.destroy();

      expect(mockAudio.dispose).toHaveBeenCalledTimes(1);
      expect(mockAudio.releaseAll).not.toHaveBeenCalled();
    });

    test("releaseAll solo se llama si no hay dispose", async () => {
      const mockAudio = {
        loadSFX: jest.fn(),
        playSFX: jest.fn(),
        playBGM: jest.fn(),
        stopBGM: jest.fn(),
        pauseBGM: jest.fn(),
        setMasterVolume: jest.fn(),
        setSFXVolume: jest.fn(),
        setBGMVolume: jest.fn(),
        playSpatialSFX: jest.fn(),
        releaseAll: jest.fn()
        // no dispose
      };
      const game = new CharacterizationGame({ audio: mockAudio, manualLoop: true });
      releaseAllHooks(game);
      await game.init();

      game.destroy();

      expect(mockAudio.releaseAll).toHaveBeenCalledTimes(1);
    });
  });
});
