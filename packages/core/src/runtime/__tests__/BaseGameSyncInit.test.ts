import { BaseGame, GameLifecycleState } from "../BaseGame";

class SyncTestGame extends BaseGame<{ ticks: number }> {
  public configured = false;
  public systemsRegistered = false;
  public entitiesInitialized = false;

  protected override onConfigureWorld(): void {
    this.configured = true;
    this.world.setResource("SyncConfigured", true);
  }

  protected override onRegisterSystemsSync(): void {
    this.systemsRegistered = true;
  }

  protected override onInitializeEntitiesSync(): void {
    this.entitiesInitialized = true;
  }

  public override update(dt: number): void {
    this.runDeterministicStep(dt);
  }

  public override getGameState(): { ticks: number } {
    return { ticks: this.world.tick };
  }

  public override isGameOver(): boolean {
    return false;
  }
}

describe("BaseGame synchronous initialization and autoStart options", () => {
  it("supports initSync() with autoStart: false and exposes EventBus resource", () => {
    const game = new SyncTestGame({ headless: true, autoStart: false, seed: 123 });
    game.initSync();

    expect(game.configured).toBe(true);
    expect(game.systemsRegistered).toBe(true);
    expect(game.entitiesInitialized).toBe(true);
    expect(game.world.getResource("SyncConfigured")).toBe(true);
    expect(game.world.getResource("EventBus")).toBe(game.getEventBus());
    expect(game.getLifecycleState()).toBe(GameLifecycleState.READY);

    game.start();
    expect(game.getLifecycleState()).toBe(GameLifecycleState.RUNNING);
    game.destroy();
  });

  it("supports autoStart: false during async init() and invokes onConfigureWorld callback", async () => {
    let callbackWorldTick: number | undefined;
    const game = new SyncTestGame({
      headless: true,
      autoStart: false,
      onConfigureWorld: (w) => {
        callbackWorldTick = w.tick;
        w.setResource("CallbackConfigured", true);
      },
    });

    await game.init();
    expect(callbackWorldTick).toBe(0);
    expect(game.world.getResource("CallbackConfigured")).toBe(true);
    expect(game.getLifecycleState()).toBe(GameLifecycleState.READY);

    game.destroy();
  });
});
