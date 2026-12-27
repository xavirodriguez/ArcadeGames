import type { ViewportResolveInput } from "@arcadekernel/core";

/** Shape of the `GameConfig` world resource read by the renderer. */
export interface ViewportGameConfigLike {
  viewportWidth?: number;
  viewportHeight?: number;
  aspectRatioPolicy?: "contain" | "cover" | "stretch";
}

/** Layout data needed to build a `resolveViewport()` input. */
export interface ViewportInputSource {
  /** Field rectangle in inset-container-local coordinates (insets already applied). */
  fieldRect: { x: number; y: number; width: number; height: number };
  /** Device safe-area insets computed once by GameLayoutShell. */
  insets: { top: number; right: number; bottom: number; left: number };
  /** Device pixel ratio. */
  dpr: number;
  /** Optional game config resource overrides (reference size / aspect policy). */
  gameConfig?: ViewportGameConfigLike;
}

/** `resolveViewport()` input without the per-publish revision counter. */
export type ViewportInput = Omit<ViewportResolveInput, "revision">;

/**
 * Builds the canonical `resolveViewport()` input from GameLayoutShell's
 * fieldRect and safe-area insets. `screen.safeArea` carries the real device
 * insets instead of the zeros previously hardcoded at every CanvasRenderer
 * call site.
 */
export function buildViewportInput({
  fieldRect,
  insets,
  dpr,
  gameConfig,
}: ViewportInputSource): ViewportInput {
  const width = fieldRect.width;
  const height = fieldRect.height;
  const referenceWidth =
    gameConfig?.viewportWidth && gameConfig.viewportWidth > 0 ? gameConfig.viewportWidth : width;
  const referenceHeight =
    gameConfig?.viewportHeight && gameConfig.viewportHeight > 0 ? gameConfig.viewportHeight : height;

  return {
    screen: {
      x: fieldRect.x,
      y: fieldRect.y,
      width,
      height,
      safeArea: {
        top: insets.top,
        right: insets.right,
        bottom: insets.bottom,
        left: insets.left,
      },
    },
    surface: {
      pixelWidth: Math.round(width * dpr),
      pixelHeight: Math.round(height * dpr),
      pixelRatio: dpr,
    },
    availableRegion: { x: fieldRect.x, y: fieldRect.y, width, height },
    gameConfig: {
      referenceWidth,
      referenceHeight,
      aspectRatioPolicy: gameConfig?.aspectRatioPolicy ?? "contain",
    },
  };
}

const worldIdentityTokens = new WeakMap<object, number>();
let nextWorldIdentityToken = 0;

/**
 * Stable identity token for the target world. `String(world)` is not usable
 * here: `World` does not override `toString`, so distinct worlds would collapse
 * to "[object Object]" and a world swap with unchanged viewport dimensions
 * would keep the same key, skipping ScreenConfig/ViewportSnapshot publication
 * on the new active world.
 */
function worldIdentity(world: unknown): string {
  if ((typeof world === "object" && world !== null) || typeof world === "function") {
    const key = world as object;
    let token = worldIdentityTokens.get(key);
    if (token === undefined) {
      nextWorldIdentityToken += 1;
      token = nextWorldIdentityToken;
      worldIdentityTokens.set(key, token);
    }
    return `world#${token}`;
  }
  return `value:${String(world)}`;
}

/**
 * Stable identity for a viewport input + target world. CanvasRenderer uses it
 * to skip re-publishing `ScreenConfig`/`ViewportSnapshot` every frame.
 */
export function buildViewportInputKey(input: ViewportInput, world: unknown): string {
  return JSON.stringify(input) + ":" + worldIdentity(world);
}
