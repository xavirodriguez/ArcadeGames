import { useEffect, useRef, useState } from "react";
import { View, StyleSheet, Platform } from "react-native";
import { useSharedValue } from "react-native-reanimated";
import { World, GameLoop, CoreComponentRegistry, resolveViewport } from "@tiny-aster/core";
import { CanvasRenderer as EngineCanvasRenderer } from "@tiny-aster/renderer-canvas";
import { useGameWheel } from "@/src/hooks/useGameWheel";
import { subscribeRenderFrames } from "@/src/games/shared/rendering/subscribeRenderFrames";
import { useFieldRect, useGameLayoutInsets } from "@/components/ui/GameLayoutShell";
import { buildViewportInput, buildViewportInputKey, type ViewportGameConfigLike } from "./viewportInput";
import { HUD_SURFACE_TOKENS } from "@/src/theme";

let SkiaRendererClass: any = null;
let SkiaCanvasComponent: any = null;
if (Platform.OS !== "web") {
  try {
    const SkiaModule = require("@tiny-aster/renderer-skia");
    SkiaRendererClass = SkiaModule.SkiaRenderer;
  } catch (_err) {
    // Skia renderer optional; native canvas absent until wired
  }
  try {
    const SkiaModule = require("@shopify/react-native-skia");
    SkiaCanvasComponent = SkiaModule.Canvas;
  } catch (_err) {
    // Skia Canvas optional; native canvas absent until wired
  }
}

interface CanvasRendererProps<TRegistry extends CoreComponentRegistry> {
  world: World<TRegistry> | (() => World<TRegistry>);
  gameLoop?: GameLoop;
  onInitialize?: (renderer: EngineCanvasRenderer<TRegistry>) => void | Promise<void>;
  /**
   * Optional callback for custom game wheel input mechanics.
   */
  onWheel?: (event: WheelEvent) => void;
  /**
   * Toggle to enable or disable scroll blocking wheel listener.
   * Defaults to true.
   */
  wheelEnabled?: boolean;
}

export const CanvasRenderer = <TRegistry extends CoreComponentRegistry>({
  world,
  gameLoop,
  onInitialize,
  onWheel,
  wheelEnabled = true,
}: CanvasRendererProps<TRegistry>) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<EngineCanvasRenderer<TRegistry> | null>(null);
  const skiaRendererRef = useRef<any>(null);
  const skiaCanvasRef = useRef<any>(null);
  const onInitializeRef = useRef(onInitialize);
  onInitializeRef.current = onInitialize;
  const [dpr, setDpr] = useState(() => (typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1));

  // Get fieldRect from GameLayoutShell (single source of truth for geometry)
  const fieldRect = useFieldRect();
  const insets = useGameLayoutInsets();
  const screenConfigRef = useRef({
    width: fieldRect.width,
    height: fieldRect.height,
    pixelRatio: dpr,
  });
  const viewportInputKeyRef = useRef<string | null>(null);
  const viewportRevisionRef = useRef(0);
  screenConfigRef.current = {
    width: fieldRect.width,
    height: fieldRect.height,
    pixelRatio: dpr,
  };
  // Latest layout/insets/dpr for callbacks subscribed once per world/gameLoop.
  const viewportSourceRef = useRef({ fieldRect, insets, dpr });
  viewportSourceRef.current = { fieldRect, insets, dpr };
  const lastSyncedWorldRef = useRef<World<TRegistry> | null>(null);
  const skiaRedrawAlpha = useSharedValue(0);

  // Scoped wheel event listener to handle scroll blocking and custom wheel mechanics
  useGameWheel(canvasRef, {
    onWheel,
    enabled: wheelEnabled,
  });

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleDprChange = () => {
      setDpr(window.devicePixelRatio || 1);
    };

    window.addEventListener("resize", handleDprChange);

    let mediaQuery: MediaQueryList | null = null;
    // Named handler shared by add/removeEventListener: an anonymous wrapper
    // could never be removed and leaked one live listener per mount.
    const handleResolutionChange = () => {
      handleDprChange();
      updateMediaQuery();
    };
    const updateMediaQuery = () => {
      mediaQuery?.removeEventListener("change", handleResolutionChange);
      const currentDpr = window.devicePixelRatio || 1;
      mediaQuery = window.matchMedia(`(resolution: ${currentDpr}dppx)`);
      mediaQuery.addEventListener("change", handleResolutionChange);
    };
    updateMediaQuery();

    return () => {
      window.removeEventListener("resize", handleDprChange);
      mediaQuery?.removeEventListener("change", handleResolutionChange);
    };
  }, []);

  useEffect(() => {
    if (Platform.OS !== "web" || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (!rendererRef.current) {
      rendererRef.current = new EngineCanvasRenderer();
    }

    if (rendererRef.current) {
      const initResult = onInitializeRef.current?.(rendererRef.current);
      if (initResult) {
        // Fire-and-forget: preload starts in background, first frames may use fallbacks
        initResult.catch((err) => console.error("[CanvasRenderer] onInitialize failed:", err));
      }
    }

    const unsub = gameLoop
      ? subscribeRenderFrames(
          gameLoop,
          () => (typeof world === "function" ? world() : world),
          (activeWorld) => {
            const gameConfig = activeWorld.getResource<ViewportGameConfigLike>("GameConfig");
            const input = buildViewportInput({ ...viewportSourceRef.current, gameConfig });
            const key = buildViewportInputKey(input, activeWorld);
            if (key !== viewportInputKeyRef.current) {
              viewportInputKeyRef.current = key;
              activeWorld.setResource("ScreenConfig", screenConfigRef.current);
              viewportRevisionRef.current += 1;
              const result = resolveViewport({ revision: viewportRevisionRef.current, ...input });
              if (result.status === "success") {
                activeWorld.setResource("ViewportSnapshot", result.snapshot);
              }
              lastSyncedWorldRef.current = activeWorld;
            }
            rendererRef.current?.render(activeWorld, ctx);
          }
        )
      : undefined;

    return () => {
      unsub?.();
    };
  }, [world, gameLoop]);

  // Native Skia render path (iOS/Android)
  useEffect(() => {
    if (Platform.OS === "web" || !SkiaRendererClass || !gameLoop) return;

    if (!skiaRendererRef.current) {
      skiaRendererRef.current = new SkiaRendererClass();
    }

    const unsub = gameLoop.subscribeRender((alpha) => {
      const activeWorld = typeof world === "function" ? world() : world;
      activeWorld.setResource("ScreenConfig", screenConfigRef.current);
      const gameConfig = activeWorld.getResource<ViewportGameConfigLike>("GameConfig");
      const input = buildViewportInput({ ...viewportSourceRef.current, gameConfig });
      const key = buildViewportInputKey(input, activeWorld);
      if (key !== viewportInputKeyRef.current) {
        viewportInputKeyRef.current = key;
        viewportRevisionRef.current += 1;
        const result = resolveViewport({ revision: viewportRevisionRef.current, ...input });
        if (result.status === "success") {
          activeWorld.setResource("ViewportSnapshot", result.snapshot);
        }
      }
      skiaRedrawAlpha.value = alpha;
    });

    return () => {
      unsub?.();
    };
  }, [world, gameLoop, SkiaRendererClass]);

  if (Platform.OS !== "web") {
    if (!SkiaRendererClass || !SkiaCanvasComponent) return null;

    const physicalWidth = Math.round(fieldRect.width * dpr);
    const physicalHeight = Math.round(fieldRect.height * dpr);

    const containerStyle = {
      position: "absolute" as const,
      left: fieldRect.x,
      top: fieldRect.y,
      width: fieldRect.width,
      height: fieldRect.height,
    };

    return (
      <View style={containerStyle}>
        <SkiaCanvasComponent
          ref={skiaCanvasRef}
          style={{
            width: physicalWidth,
            height: physicalHeight,
            touchAction: "none",
          } as any}
        >
          {(_canvas: any) => {
            const activeWorld = typeof world === "function" ? world() : world;
            skiaRendererRef.current?.render(activeWorld, _canvas, skiaRedrawAlpha.value);
          }}
        </SkiaCanvasComponent>
      </View>
    );
  }

  // Sync ScreenConfig resource for backward compatibility with renderers that still read it
  useEffect(() => {
    const activeWorld = typeof world === "function" ? world() : world;
    activeWorld.setResource("ScreenConfig", screenConfigRef.current);
    const gameConfig = activeWorld.getResource<ViewportGameConfigLike>("GameConfig");
    const input = buildViewportInput({ fieldRect, insets, dpr, gameConfig });
    viewportInputKeyRef.current = buildViewportInputKey(input, activeWorld);
    viewportRevisionRef.current += 1;
    const result = resolveViewport({ revision: viewportRevisionRef.current, ...input });
    if (result.status === "success") {
      activeWorld.setResource("ViewportSnapshot", result.snapshot);
    }
    lastSyncedWorldRef.current = activeWorld;
  }, [world, fieldRect, insets, dpr]);

  // The backing store derives from the same ScreenConfig the engine's
  // syncSize() reads (width/height/pixelRatio), so React and the renderer
  // cannot disagree about the canvas size.
  const { width: logicalWidth, height: logicalHeight, pixelRatio } = screenConfigRef.current;
  const physicalWidth = Math.round(logicalWidth * pixelRatio);
  const physicalHeight = Math.round(logicalHeight * pixelRatio);

  // Position canvas at fieldRect position within the inset container
  const containerStyle = {
    position: "absolute" as const,
    left: fieldRect.x,
    top: fieldRect.y,
    width: fieldRect.width,
    height: fieldRect.height,
  };

  return (
    <View style={containerStyle}>
      <canvas
        ref={canvasRef}
        width={physicalWidth}
        height={physicalHeight}
        style={{
          width: "100%",
          height: "100%",
          // Layered defense: Block touch gestures natively at the compositor level
          touchAction: "none",
        } as any}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: HUD_SURFACE_TOKENS.shadow,
  },
});
