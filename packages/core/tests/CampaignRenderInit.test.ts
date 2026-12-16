import { AsteroidsGame } from "../../../packages/games/src/asteroids/AsteroidsGame";
import { ASTEROIDS_RENDERER_HOOK_RESOURCE } from "../../../packages/games/src/asteroids/mods/types";
import { Renderer } from "../src";

describe("Campaign Render Init Test (Hypothesis A)", () => {
  it("wires the active renderer through the presentation hook registered by the app", async () => {
    const game = new AsteroidsGame({ headless: false });
    await game.init();

    const mockRenderer = {
      type: "canvas",
      render: jest.fn(),
      registerShape: jest.fn(),
      registerBackgroundEffect: jest.fn(),
      registerPostProcessEffect: jest.fn(),
      registerParticleEffect: jest.fn()
    } as unknown as Renderer<any, any>;

    // La app (AsteroidsGameClient) registra el hook de visuals como recurso del
    // mundo; initializeRenderer debe delegar en él en vez de registrar shapes
    // por su cuenta (el registro de shapes vive en la capa de presentación).
    const hookFn = jest.fn();
    game.getWorld().setResource(ASTEROIDS_RENDERER_HOOK_RESOURCE, hookFn);

    const spy = jest.spyOn(game, "initializeRenderer");

    // Simulate onInitialize callback passed to CanvasRenderer in CampaignScreen
    game.initializeRenderer(mockRenderer);

    expect(spy).toHaveBeenCalledWith(mockRenderer);
    expect(hookFn).toHaveBeenCalledTimes(1);
    const [hookRenderer, hookWorld] = hookFn.mock.calls[0]!;
    expect(hookRenderer).toBe(mockRenderer);
    expect(hookWorld).toBe(game.getWorld());
    game.destroy();
  });
});