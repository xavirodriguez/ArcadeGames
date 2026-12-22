// src/games/shared/sprites/SpriteRegistry.ts

import type { SpriteSheetDef } from "./SpriteTypes";
import { GENERATED_SPRITE_SHEETS } from "./generated/index.generated";

/** All shared-pipeline sheets come from the deterministic generated catalogue. */
export const SPRITE_SHEET_CATALOG: readonly SpriteSheetDef[] = GENERATED_SPRITE_SHEETS;

const registry = new Map<string, SpriteSheetDef>();
const changeListeners = new Set<(sheetId: string) => void>();
let initialized = false;
const warnedNullImageSources = new Set<string>();

function notifyRegistryChange(sheetId: string): void {
  for (const listener of changeListeners) listener(sheetId);
}

export const SpriteRegistry = {
  /** Subscribe to replacement/reset events so dependent caches can invalidate by sheet id. */
  subscribe(listener: (sheetId: string) => void): () => void {
    changeListeners.add(listener);
    return () => {
      changeListeners.delete(listener);
    };
  },
  register(def: SpriteSheetDef): void {
    const previous = registry.get(def.id);
    registry.set(def.id, def);
    if (previous) {
      notifyRegistryChange(def.id);
    }
  },
  get(id: string): SpriteSheetDef | undefined {
    return registry.get(id);
  },
  has(id: string): boolean {
    return registry.has(id);
  },
  getAll(): readonly SpriteSheetDef[] {
    return [...registry.values()];
  },
  isInitialized(): boolean {
    return initialized;
  },
  resetForTest(): void {
    for (const sheetId of registry.keys()) notifyRegistryChange(sheetId);
    registry.clear();
    initialized = false;
    warnedNullImageSources.clear();
  },
  init(): void {
    if (initialized) {
      return;
    }
    initialized = true;

    const isDev = typeof __DEV__ !== "undefined" ? Boolean(__DEV__) : process.env.NODE_ENV !== "production";
    // Native image modules are unavailable in Jest/Node; missing sources are expected there.
    const isTest = process.env.NODE_ENV === "test";

    for (const definition of SPRITE_SHEET_CATALOG) {
      this.register(definition);
      if (isDev && !isTest && definition.imageSource === null && !definition.optional) {
        if (!warnedNullImageSources.has(definition.id)) {
          warnedNullImageSources.add(definition.id);
          console.warn(
            `[SpriteRegistry] Sprite sheet "${definition.id}" (${definition.assetPath}) has null imageSource.`
          );
        }
      }
    }
  },
};
