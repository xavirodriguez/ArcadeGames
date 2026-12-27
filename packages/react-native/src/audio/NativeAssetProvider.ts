import type { AssetSource, IAssetProvider } from "@arcadekernel/core";
import { resolveNativeAudioSource } from "./nativeAudioManifest";

/**
 * Native asset provider for React Native/Expo environments.
 * Delegates audio loading to {@link resolveNativeAudioSource} and image loading to local bundled assets or Expo asset resolver.
 *
 * @public
 */
export class NativeAssetProvider implements IAssetProvider {
  /**
   * Loads or resolves an image asset source for React Native.
   *
   * @param source - Unified asset source (path/URI string, module ID, or descriptor object).
   */
  public async loadImage(source: AssetSource): Promise<unknown> {
    const resolved = resolveNativeAudioSource(source);
    if (typeof resolved === "number" || typeof resolved === "object") {
      return resolved;
    }
    return { uri: typeof source === "string" ? source : resolved };
  }

  /**
   * Resolves an audio source or ID to a native Expo asset source or module ID.
   *
   * @param source - Unified asset source (sound ID/path, module ID, or descriptor object).
   */
  public async loadAudio(source: AssetSource): Promise<unknown> {
    return resolveNativeAudioSource(source);
  }

  /**
   * Loads a font resource in native environment.
   *
   * @param _source - Unified asset source for the font asset.
   */
  public async loadFont(_source: AssetSource): Promise<unknown> {
    return true;
  }

  /**
   * Generic resource loader for JSON or data.
   *
   * @param source - Unified asset source for the resource.
   */
  public async load(source: AssetSource): Promise<unknown> {
    return { path: source };
  }
}
