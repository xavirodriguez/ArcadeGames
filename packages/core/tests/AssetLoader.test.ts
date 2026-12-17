import { AssetLoader, IAssetProvider, type AssetDescriptor } from "../src/assets/AssetLoader";
import type { AssetSource } from "../src/assets/AssetTypes";

class FakeAssetProvider implements IAssetProvider {
  loadImage = jest.fn(async (_source: AssetSource): Promise<unknown> => "image_data");
  loadAudio = jest.fn(async (_source: AssetSource): Promise<unknown> => "audio_data");
  loadFont = jest.fn(async (_source: AssetSource): Promise<unknown> => "font_data");
  load = jest.fn(async (_source: AssetSource): Promise<unknown> => ({ ok: true }));
}

describe("AssetLoader validation", () => {
  let loader: AssetLoader;
  let provider: FakeAssetProvider;

  beforeEach(() => {
    provider = new FakeAssetProvider();
    loader = new AssetLoader(provider);
  });

  it("should successfully queue and load valid assets", async () => {
    const assets = [
      { id: "test_img", path: "test/img.png", type: "image" as const },
      { id: "test_snd", path: "test/sound.mp3", type: "audio" as const }
    ];

    loader.queueAssets(assets);
    await loader.loadAll();

    expect(provider.loadImage).toHaveBeenCalledWith("test/img.png");
    expect(provider.loadAudio).toHaveBeenCalledWith("test/sound.mp3");
    expect(loader.get("test_img")).toBe("image_data");
  });

  it("should throw validation error on invalid asset queueing", () => {
    const invalidAssets = [
      { id: "test_img", path: "test/img.png", type: "invalid_type" as unknown as "image" }
    ];

    expect(() => {
      loader.queueAssets(invalidAssets);
    }).toThrow();
  });

  it("should throw validation error on loading invalid assets directly", async () => {
    const invalidAssets = [
      { id: "test_img", path: "test/img.png", type: "invalid_type" as unknown as "image" }
    ];

    await expect(loader.load(invalidAssets)).rejects.toThrow();
  });

  it("forwards every AssetSource shape unchanged to the provider", async () => {
    const sources: AssetSource[] = [
      "test/img.png",
      42,
      { uri: "test/uri.png" },
      { localUri: 7 },
      { src: "test/src.png" },
      { default: 9 },
      { path: "test/path.wav" },
      { source: 11 }
    ];
    const assets: AssetDescriptor[] = sources.map((path, index) => ({
      id: `shape_${index}`,
      path,
      type: "image"
    }));

    await loader.load(assets);

    for (const source of sources) {
      expect(provider.loadImage).toHaveBeenCalledWith(source);
    }
  });

  it("should throw an error when loading assets and no provider is registered", async () => {
    const loaderNoProvider = new AssetLoader();
    const assets = [
      { id: "test_img", path: "test/img.png", type: "image" as const }
    ];
    await expect(loaderNoProvider.load(assets)).rejects.toThrow("AssetLoader: no provider registered");
  });
});
