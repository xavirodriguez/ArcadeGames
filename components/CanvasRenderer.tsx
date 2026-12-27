import { useCallback, useEffect, useRef, useState } from "react";
import { View, StyleSheet, Platform } from "react-native";
import { useFrameCallback, useSharedValue, runOnJS } from "react-native-reanimated";
import { World, GameLoop, CoreComponentRegistry, resolveViewport } from "@arcadekernel/core";
import { CanvasRenderer as EngineCanvasRenderer } from "@arcadekernel/renderer-canvas";
import { useGameWheel } from "@/src/hooks/useGameWheel";
import { subscribeRenderFrames } from "@/src/games/shared/rendering/subscribeRenderFrames";
import { useFieldRect, useGameLayoutInsets } from "@/components/ui/GameLayoutShell";
import { buildViewportInput, buildViewportInputKey, type ViewportGameConfigLike } from "./viewportInput";
import { HUD_SURFACE_TOKENS } from "@/src/theme";

let SkiaRendererClass: any = null;
let SkiaCanvasComponent: any = null;
let SkiaPictureComponent: any = null;
let SkiaApi: any = null;
if (Platform.OS !== "web") {
  try {
    const SkiaModule = require("@arcadekernel/renderer-skia");
    SkiaRendererClass = SkiaModule.SkiaRenderer;
  } catch (_err) {
    // Skia renderer optional; native canvas absent until wired
  }
  try {
    const SkiaModule = require("@shopify/react-native-skia");
    SkiaCanvasComponent = SkiaModule.Canvas;
    SkiaPictureComponent = SkiaModule.Picture;
    SkiaApi = SkiaModule.Skia;
  } catch (_err) {
    // Skia Canvas optional; native canvas absent until wired
  }
}

function createEmptySkiaPicture(): any {
  if (!SkiaApi || typeof SkiaApi.PictureRecorder !== "function" || typeof SkiaApi.XYWHRect !== "function") {
    return null;
  }
  const recorder = SkiaApi.PictureRecorder();
  recorder.beginRecording(SkiaApi.XYWHRect(0, 0, 1, 1));
  return recorder.finishRecordingAsPicture();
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
  const [dpr, setDpr] = useState(() =>
    Platform.OS === "web" && typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1
  );

  // Get fieldRect from GameLayoutShell (single source of truth for geometry)
  const fieldRect = useFieldRect();
  const insets = useGameLayoutInsets();
  const effectiveDpr = Platform.OS === "web" ? dpr : 1;
  const screenConfigRef = useRef({
    width: fieldRect.width,
    height: fieldRect.height,
    pixelRatio: effectiveDpr,
  });
  const viewportInputKeyRef = useRef<string | null>(null);
  const viewportRevisionRef = useRef(0);
  screenConfigRef.current = {
    width: fieldRect.width,
    height: fieldRect.height,
    pixelRatio: effectiveDpr,
  };
  // Latest layout/insets/dpr for callbacks subscribed once per world/gameLoop.
  const viewportSourceRef = useRef({ fieldRect, insets, dpr: effectiveDpr });
  viewportSourceRef.current = { fieldRect, insets, dpr: effectiveDpr };
  const lastSyncedWorldRef = useRef<World<TRegistry> | null>(null);
  const initialNativePictureRef = useRef<any>(undefined);
  if (Platform.OS !== "web" && initialNativePictureRef.current === undefined) {
    initialNativePictureRef.current = createEmptySkiaPicture();
  }
  const skiaPicture = useSharedValue<any>(initialNativePictureRef.current ?? null);

  // Scoped wheel event listener to handle scroll blocking and custom wheel mechanics
  useGameWheel(canvasRef, {
    onWheel,
    enabled: wheelEnabled,
  });

  useEffect(() => {
    if (
      Platform.OS !== "web" ||
      typeof window === "undefined" ||
      typeof window.addEventListener !== "function" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }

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

  // Sync ScreenConfig / ViewportSnapshot whenever layout or insets change (Web + Native)
  useEffect(() => {
    const activeWorld = typeof world === "function" ? world() : world;
    const syncDpr = Platform.OS === "web" ? dpr : 1;
    const nextWidth = Math.max(1, fieldRect.width);
    const nextHeight = Math.max(1, fieldRect.height);
    activeWorld.setResource("ScreenConfig", {
      width: nextWidth,
      height: nextHeight,
      pixelRatio: syncDpr,
    });
    const gameConfig = activeWorld.getResource<ViewportGameConfigLike>("GameConfig");
    const input = buildViewportInput({
      fieldRect: { ...fieldRect, width: nextWidth, height: nextHeight },
      insets,
      dpr: syncDpr,
      gameConfig,
    });
    viewportInputKeyRef.current = buildViewportInputKey(input, activeWorld);
    viewportRevisionRef.current += 1;
    const result = resolveViewport({ revision: viewportRevisionRef.current, ...input });
    if (result.status === "success") {
      activeWorld.setResource("ViewportSnapshot", result.snapshot);
    }
    lastSyncedWorldRef.current = activeWorld;
  }, [world, fieldRect, insets, dpr]);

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

  // Native Reanimated frame driver + Skia PictureRecorder render path (iOS/Android)
  const shouldUseNativeLoop = Platform.OS !== "web" && Boolean(gameLoop) && Boolean(SkiaRendererClass);
  const tickNativeGameLoop = useCallback(() => {
    gameLoop?.tick();
  }, [gameLoop]);

  useFrameCallback(() => {
    "worklet";
    runOnJS(tickNativeGameLoop)();
  }, shouldUseNativeLoop);

  useEffect(() => {
    if (Platform.OS === "web" || !SkiaRendererClass || !SkiaApi || !gameLoop) return;

    if (!skiaRendererRef.current) {
      const renderer = new SkiaRendererClass();
      skiaRendererRef.current = renderer;
      const initResult = onInitializeRef.current?.(renderer);
      if (initResult) {
        initResult.catch((err) => console.error("[CanvasRenderer] onInitialize failed:", err));
      }
    }

    gameLoop.stopInternalLoop();

    const unsub = subscribeRenderFrames(
      gameLoop,
      () => (typeof world === "function" ? world() : world),
      (activeWorld, alpha) => {
        const renderer = skiaRendererRef.current;
        if (!renderer) return;

        const { fieldRect: currentRect, insets: currentInsets } = viewportSourceRef.current;
        const logicalW = Math.max(1, currentRect.width);
        const logicalH = Math.max(1, currentRect.height);
        const nativeScreenConfig = { width: logicalW, height: logicalH, pixelRatio: 1 };
        const gameConfig = activeWorld.getResource<ViewportGameConfigLike>("GameConfig");
        const input = buildViewportInput({
          fieldRect: { ...currentRect, width: logicalW, height: logicalH },
          insets: currentInsets,
          dpr: 1,
          gameConfig,
        });
        const key = buildViewportInputKey(input, activeWorld);
        if (key !== viewportInputKeyRef.current) {
          viewportInputKeyRef.current = key;
          activeWorld.setResource("ScreenConfig", nativeScreenConfig);
          viewportRevisionRef.current += 1;
          const result = resolveViewport({ revision: viewportRevisionRef.current, ...input });
          if (result.status === "success") {
            activeWorld.setResource("ViewportSnapshot", result.snapshot);
          }
          lastSyncedWorldRef.current = activeWorld;
        }

        const recorder = SkiaApi.PictureRecorder();
        const recordingCanvas = recorder.beginRecording(
          SkiaApi.XYWHRect(0, 0, logicalW, logicalH)
        );
        renderer.render(activeWorld, recordingCanvas, alpha);
        skiaPicture.value = recorder.finishRecordingAsPicture();
      }
    );

    return () => {
      unsub();
    };
  }, [world, gameLoop, skiaPicture]);

  if (Platform.OS !== "web") {
    if (!SkiaRendererClass || !SkiaCanvasComponent || !SkiaPictureComponent || !SkiaApi) {
      return null;
    }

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
          style={styles.nativeCanvas}
        >
          {initialNativePictureRef.current ? <SkiaPictureComponent picture={skiaPicture} /> : null}
        </SkiaCanvasComponent>
      </View>
    );
  }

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
  nativeCanvas: {
    width: "100%",
    height: "100%",
  },
});
