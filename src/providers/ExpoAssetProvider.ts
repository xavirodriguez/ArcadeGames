import { Asset } from "expo-asset";
import * as Font from "expo-font";
import type { AssetSource, IAssetProvider } from "@arcadekernel/core";

function resolveExpoLocator(source: AssetSource): string | number | undefined {
  if (typeof source === "string" || typeof source === "number") {
    return source;
  }
  return source.uri ?? source.localUri ?? source.path ?? source.src ?? source.source ?? source.default;
}

function requireExpoModuleSource(source: AssetSource): string | number {
  const locator = resolveExpoLocator(source);
  if (locator === undefined) {
    throw new Error(
      "ExpoAssetProvider: asset source object must include at least one locator (uri, localUri, path, src, source, or default)"
    );
  }
  return locator;
}

/**
 * Expo-specific implementation of the IAssetProvider interface.
 * Bridges the agnostic core with native Expo asset loading.
 */
export class ExpoAssetProvider implements IAssetProvider {
  /**
   * Loads an image/texture asset using Expo Asset.
   */
  async loadImage(source: AssetSource): Promise<Asset> {
    const asset = Asset.fromModule(requireExpoModuleSource(source));
    await asset.downloadAsync();
    return asset;
  }

  /**
   * Loads an audio asset using Expo Asset.
   */
  async loadAudio(source: AssetSource): Promise<Asset> {
    const asset = Asset.fromModule(requireExpoModuleSource(source));
    await asset.downloadAsync();
    return asset;
  }

  /**
   * Loads a font asset using Expo Font.
   */
  async loadFont(source: AssetSource): Promise<void> {
    const normalized = requireExpoModuleSource(source);

    if (typeof normalized === "number") {
      // Font.loadAsync expects a string family or font map; load module IDs through a typed map.
      await Font.loadAsync({ font: normalized });
      return;
    }

    // Note: Expo Font.loadAsync takes an object of { [name]: source }
    // or a family string when loading a previously registered font.
    // URL/path strings are registered under their file name; bare names load directly.
    if (normalized.startsWith("http") || normalized.includes("/")) {
      await Font.loadAsync({ [normalized.split("/").pop()?.split(".")[0] || "font"]: normalized });
    } else {
      await Font.loadAsync(normalized);
    }
  }

  /**
   * Generic loader for other asset types (e.g. JSON).
   */
  async load(source: AssetSource): Promise<unknown> {
    const asset = Asset.fromModule(requireExpoModuleSource(source));
    await asset.downloadAsync();
    return asset;
  }
}
