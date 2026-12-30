import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BaseGame, UnifiedInputSystem, type BaseGameConfig } from "@arcadekernel/core";
import { RenderLayerToggleRegistry } from "@arcadekernel/renderer-2d";
import {
  ArcadeBossBar,
  ArcadeComboBadge,
  ArcadeGoIndicator,
  ArcadeHealthBar,
  ArcadePauseOverlay,
  WebInputController,
  WebTouchControls,
  mountArcadeCanvasGame,
} from "../index";

class WebTestGame extends BaseGame<{ ticks: number; attacked: boolean }, { attack: boolean }> {
  constructor(config: BaseGameConfig<any, any, { attack: boolean }, any>) {
    super({
      ...config,
      inputSystem: new UnifiedInputSystem() as never,
    });
  }

  public override update(dt: number): void {
    this.runDeterministicStep(dt);
  }

  public override getGameState() {
    return {
      ticks: this.world.tick,
      attacked: this.unifiedInput.getAction("attack"),
    };
  }

  public override isGameOver(): boolean {
    return false;
  }
}

describe("@arcadekernel/react", () => {
  it("fuses keyboard and TouchInputState with edge detection in WebInputController", () => {
    const listeners: Record<string, Array<(evt: unknown) => void>> = {};
    const target = {
      addEventListener: (type: string, fn: (evt: unknown) => void) => {
        (listeners[type] ??= []).push(fn);
      },
      removeEventListener: (type: string, fn: (evt: unknown) => void) => {
        listeners[type] = (listeners[type] ?? []).filter((f) => f !== fn);
      },
    };

    const input = new WebInputController({ target });
    const preventDefault = jest.fn();
    listeners.keydown.forEach((fn) => fn({ code: "Space", preventDefault }));
    expect(preventDefault).toHaveBeenCalled();

    const step1 = input.step(1 / 60);
    expect(step1.held.attack).toBe(true);
    expect(step1.justPressed.attack).toBe(true);

    const step2 = input.step(1 / 60);
    expect(step2.held.attack).toBe(true);
    expect(step2.justPressed.attack).toBe(false);

    // Touch override works simultaneously
    input.getTouchState().setMoveAxis(0.8, -0.4);
    const step3 = input.step(1 / 60);
    expect(step3.moveX).toBeCloseTo(0.8);
    expect(step3.moveY).toBeCloseTo(-0.4);

    // Blur clears held keys
    listeners.blur.forEach((fn) => fn({}));
    const step4 = input.step(1 / 60);
    expect(step4.held.attack).toBe(false);
    expect(step4.justReleased.attack).toBe(true);

    input.dispose();
  });

  it("mounts canvas game, syncs ScreenConfig, throttles HUD, and cleans up on dispose", () => {
    const mockCtx = {
      canvas: null as unknown as HTMLCanvasElement,
      save: jest.fn(),
      restore: jest.fn(),
      setTransform: jest.fn(),
      translate: jest.fn(),
      rotate: jest.fn(),
      scale: jest.fn(),
      beginPath: jest.fn(),
      rect: jest.fn(),
      clip: jest.fn(),
      fillRect: jest.fn(),
      fillStyle: "",
      strokeStyle: "",
    };

    const canvas = {
      width: 640,
      height: 360,
      getBoundingClientRect: () => ({ width: 640, height: 360 }),
      getContext: () => mockCtx,
    } as unknown as HTMLCanvasElement;
    (mockCtx as { canvas: HTMLCanvasElement }).canvas = canvas;

    const hudStates: Array<{ ticks: number }> = [];
    const mounted = mountArcadeCanvasGame(WebTestGame, canvas, {
      useSyncInit: true,
      hudIntervalMs: 0,
      onHudState: (s) => hudStates.push(s),
    });

    expect(mounted.game.world.getResource("ScreenConfig")).toMatchObject({
      width: 640,
      height: 360,
    });
    expect(hudStates.length).toBeGreaterThanOrEqual(1);

    mounted.dispose();
    expect(mounted.game.getLifecycleState()).toBe("DESTROYED");
  });

  it("renders ADR-026 UI primitives cleanly with prop-injected labels", () => {
    const registry = new RenderLayerToggleRegistry();
    registry.register("post:bloom", { label: "Bloom", enabled: true });

    const html = renderToStaticMarkup(
      <>
        <ArcadeHealthBar label="HP" current={75} max={100} />
        <ArcadeBossBar bossName="Humbaba" current={400} max={500} />
        <ArcadeComboBadge count={6} hitLabel="HITS" />
        <ArcadeGoIndicator visible label="GO →" />
        <ArcadePauseOverlay
          open
          labels={{
            title: "Paused",
            resume: "Resume",
            restart: "Restart",
            sfxVolume: "SFX",
            bgmVolume: "BGM",
            layersHeading: "Visual Layers",
          }}
          sfxVolume={0.8}
          bgmVolume={0.5}
          onSfxVolumeChange={() => {}}
          onBgmVolumeChange={() => {}}
          onResume={() => {}}
          onRestart={() => {}}
          layerRegistry={registry}
        />
        <WebTouchControls
          touchState={new WebInputController().getTouchState()}
          buttons={[{ action: "attack", label: "ATK" }]}
        />
      </>
    );

    expect(html).toContain("Humbaba");
    expect(html).toContain("GO →");
    expect(html).toContain("Bloom");
    expect(html).toContain("ATK");
  });
});
