import React, { useRef, useEffect, useState, useMemo, useCallback } from "react";
import { StyleSheet, Platform } from "react-native";
import { GameLoop } from "@arcadekernel/core";
import type { CoreComponentRegistry, World } from "@arcadekernel/core";
import { SkiaRenderer } from "@arcadekernel/renderer-skia";
import { useFrameCallback, runOnJS } from "react-native-reanimated";
import {
  subscribeRenderFrames,
  resolveWorldProp,
  type WorldProp,
} from "@/src/games/shared/rendering/subscribeRenderFrames";
import { HUD_SURFACE_TOKENS } from "@/src/theme";

type SkiaModule = typeof import("@shopify/react-native-skia");
type SkiaPicture = React.ComponentProps<SkiaModule["Picture"]>["picture"];

interface GameRendererProps<TRegistry extends CoreComponentRegistry> {
  /**
   * World value or lazy getter (ST-012). Prefer a memoized
   * `() => game.getWorld()` getter: `BaseGame.restart()` swaps the World
   * instance, and getter consumers resolve the current world per frame
   * instead of rendering the torn-down one.
   */
  world: WorldProp<World<TRegistry>>;
  gameLoop?: GameLoop;
  onInitialize?: (renderer: SkiaRenderer<TRegistry>) => void | Promise<void>;
}

/**
 * React bridge for the imperative ECS renderer on native platforms.
 *
 * The renderer records each game-loop render into a Skia Picture, which the
 * retained Canvas tree presents. Web continues to use CanvasRenderer.
 */
export const GameRenderer = <TRegistry extends CoreComponentRegistry>({
  world,
  gameLoop: propGameLoop,
  onInitialize,
}: GameRendererProps<TRegistry>) => {
  const rendererRef = useRef<SkiaRenderer<TRegistry> | null>(null);
  const onInitializeRef = useRef(onInitialize);
  onInitializeRef.current = onInitialize;

  const [skiaModule, setSkiaModule] = useState<SkiaModule | null>(null);
  const [picture, setPicture] = useState<SkiaPicture | null>(null);

  const gameLoop = useMemo(() => {
    if (propGameLoop) return propGameLoop;
    return new GameLoop({ manual: Platform.OS !== "web" });
  }, [propGameLoop]);

  // Tick on the JS thread with the loop's own scheduler clock. Reanimated's
  // frame timestamp can use a different time origin on native platforms.
  const shouldUseNativeLoop = Platform.OS !== "web";
  const tickGameLoop = useCallback(() => {
    gameLoop.tick();
  }, [gameLoop]);

  useFrameCallback(() => {
    "worklet";
    runOnJS(tickGameLoop)();
  }, shouldUseNativeLoop);

  useEffect(() => {
    if (Platform.OS === "web") return;

    const loadedSkia = require("@shopify/react-native-skia") as SkiaModule;
    setSkiaModule(loadedSkia);
  }, []);

  useEffect(() => {
    if (Platform.OS === "web" || !skiaModule) return;

    if (!rendererRef.current) {
      rendererRef.current = new SkiaRenderer<TRegistry>();
      const initResult = onInitializeRef.current?.(rendererRef.current);
      if (initResult) {
        initResult.catch((err) => console.error("[GameRenderer] onInitialize failed:", err));
      }
    }

    gameLoop.stopInternalLoop();
    if (!propGameLoop) {
      gameLoop.start();
    }

    const unsubscribe = subscribeRenderFrames(
      gameLoop,
      () => resolveWorldProp(world),
      (activeWorld, alpha) => {
        const renderer = rendererRef.current;
        if (!renderer) return;

        const screenConfig = activeWorld.getResource<{ width: number; height: number }>("ScreenConfig")
          ?? { width: 800, height: 600 };
        const recorder = skiaModule.Skia.PictureRecorder();
        const recordingCanvas = recorder.beginRecording(
          skiaModule.Skia.XYWHRect(0, 0, screenConfig.width, screenConfig.height)
        );
        renderer.render(activeWorld, recordingCanvas, alpha);
        setPicture(recorder.finishRecordingAsPicture());
      }
    );

    return () => {
      unsubscribe();
      if (!propGameLoop) {
        gameLoop.stop();
      }
    };
  }, [gameLoop, propGameLoop, skiaModule, world]);

  if (Platform.OS === "web" || !skiaModule) {
    return null;
  }

  return React.createElement(
    skiaModule.Canvas,
    { style: styles.container },
    picture ? React.createElement(skiaModule.Picture, { picture }) : null
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: HUD_SURFACE_TOKENS.shadow,
  },
});
