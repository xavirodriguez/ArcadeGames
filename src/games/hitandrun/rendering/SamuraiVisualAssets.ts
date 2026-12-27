import type { Asset } from "expo-asset";
import type { AssetSource, IAssetProvider } from "@arcadekernel/core";
import { resolveSpriteAssetOnce } from "./resolveSpriteAssetOnce";
import {
  HIT_RUN_CHARACTER_ANIMATIONS,
  HIT_RUN_CHARACTER_ATLAS_COLUMNS,
  HIT_RUN_CHARACTER_ATLAS_ROWS,
} from "./HitRunSpriteAtlas";
import {
  SAMURAI_ASSET_KEY,
  SAMURAI_CELL_SIZE,
  SAMURAI_SPRITE_ANCHOR,
  SAMURAI_SPRITE_READY_RESOURCE,
  getSamuraiFrameRect,
  type SamuraiFrameRect
} from "../presentation/ThemeAssetIds";

/**
 * Runtime decision (2026-10-26 sprite audit):
 * `assets/sprites/samurai1.png` is alternate concept art and does NOT replace
 * this pipeline. Hit&Run keeps `samurai-enemy.png` + atlas JSON / AnimationSystem
 * frame mapping. Promote samurai1 only after measuring cells and migrating
 * SAMURAI_ANIMATIONS; until then both assets coexist (samurai1 unused at runtime).
 */
export {
  SAMURAI_ASSET_KEY,
  SAMURAI_SPRITE_READY_RESOURCE,
  SAMURAI_CELL_SIZE,
  SAMURAI_SPRITE_ANCHOR,
  getSamuraiFrameRect,
  type SamuraiFrameRect
};

export const SAMURAI_ATLAS_COLUMNS = HIT_RUN_CHARACTER_ATLAS_COLUMNS;
export const SAMURAI_ATLAS_ROWS = HIT_RUN_CHARACTER_ATLAS_ROWS;
export const SAMURAI_ANIMATIONS = HIT_RUN_CHARACTER_ANIMATIONS;

/** Static require keeps the PNG discoverable by Metro on web and native. */
export function createSamuraiSpritesheetAsset(): Asset {
  const { Asset: ExpoAsset } = require("expo-asset") as typeof import("expo-asset");
  return ExpoAsset.fromModule(require("../assets/samurai-enemy.png"));
}

export async function loadSamuraiSpritesheetAsset(): Promise<Asset> {
  return resolveSpriteAssetOnce(
    require("../assets/samurai-enemy.png"),
    createSamuraiSpritesheetAsset
  );
}

function toAssetLocator(source: AssetSource): string {
  if (typeof source === "string") return source;
  if (typeof source === "number") return String(source);
  const locator =
    source.uri ?? source.localUri ?? source.src ?? source.default ?? source.path ?? source.source;
  return locator !== undefined ? String(locator) : String(source);
}

/**
 * Provider for the bundled PNG. Keep the URI handle compatible with both
 * CanvasSpriteDrawer and SkiaSpriteDrawer instead of returning a backend-specific image.
 */
export function createSamuraiAssetProvider(): IAssetProvider {
  return {
    async loadImage(source: AssetSource): Promise<{ uri: string }> {
      return { uri: toAssetLocator(source) };
    },
    async loadAudio(source: AssetSource): Promise<string> {
      return toAssetLocator(source);
    },
    async loadFont(source: AssetSource): Promise<string> {
      return toAssetLocator(source);
    }
  };
}

export const SAMURAI_ATLAS_METADATA = {
  image: "samurai-enemy.png",
  format: "RGBA8888",
  size: {
    w: SAMURAI_CELL_SIZE * SAMURAI_ATLAS_COLUMNS,
    h: SAMURAI_CELL_SIZE * SAMURAI_ATLAS_ROWS
  },
  pivot: SAMURAI_SPRITE_ANCHOR,
  animations: SAMURAI_ANIMATIONS
} as const;
