import { AssetDescriptorSchema, AssetLoader, type AssetDescriptor, type IAssetProvider } from "../AssetLoader";
import { AssetSourceSchema, type AssetSource } from "../AssetTypes";
import { WebAssetProvider } from "../WebAssetProvider";
import type { AudioAssetSource } from "../../audio/AudioTypes";

const ACCEPTED_SOURCES: Array<{ source: AssetSource; normalized: string }> = [
  { source: "assets/sprites/ship.png", normalized: "assets/sprites/ship.png" },
  { source: 42, normalized: "42" },
  { source: { uri: "https://example.test/uri.png" }, normalized: "https://example.test/uri.png" },
  { source: { uri: 7 }, normalized: "7" },
  { source: { localUri: "file:///local/image.png" }, normalized: "file:///local/image.png" },
  { source: { localUri: 8 }, normalized: "8" },
  { source: { src: "assets/src.png" }, normalized: "assets/src.png" },
  { source: { default: "assets/default.png" }, normalized: "assets/default.png" },
  { source: { path: "assets/audio.wav" }, normalized: "assets/audio.wav" },
  { source: { source: 99 }, normalized: "99" },
  {
    source: {
      uri: "first",
      localUri: "second",
      src: "third",
      default: "fourth",
      path: "fifth",
      source: "sixth"
    },
    normalized: "first"
  },
  {
    source: {
      localUri: 2,
      src: "third",
      default: "fourth",
      path: "fifth",
      source: "sixth"
    },
    normalized: "2"
  },
  {
    source: {
      src: "third",
      default: "fourth",
      path: "fifth",
      source: "sixth"
    },
    normalized: "third"
  },
  {
    source: {
      default: "fourth",
      path: "fifth",
      source: "sixth"
    },
    normalized: "fourth"
  },
  {
    source: {
      path: "fifth",
      source: "sixth"
    },
    normalized: "fifth"
  },
  { source: { source: "sixth" }, normalized: "sixth" }
];

describe("AssetSource typed contracts (ADR-009)", () => {
  test("WebAssetProvider and AssetLoader satisfy the typed provider contract", () => {
    const provider: IAssetProvider = new WebAssetProvider();
    const loader = new AssetLoader(provider);

    expect(loader.hasProvider()).toBe(true);
    expect(loader.getProvider()).toBe(provider);
  });

  test("AssetDescriptorSchema and AssetSourceSchema accept every AssetSource shape", () => {
    for (const { source } of ACCEPTED_SOURCES) {
      expect(AssetSourceSchema.parse(source)).toEqual(source);

      const descriptor = AssetDescriptorSchema.parse({
        id: "asset",
        path: source,
        type: "image"
      });
      expect(descriptor.path).toEqual(source);

      const unified: AssetSource = descriptor.path;
      expect(unified).toEqual(source);
    }
  });

  test("WebAssetProvider normalizes every AssetSource shape across all methods", async () => {
    const provider = new WebAssetProvider();
    const fetchSpy = jest
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => new Response(JSON.stringify({ ok: true })));

    try {
      for (const { source, normalized } of ACCEPTED_SOURCES) {
        await expect(provider.loadImage(source)).resolves.toEqual({
          src: normalized,
          width: 64,
          height: 64,
          complete: true
        });
        await expect(provider.loadAudio(source)).resolves.toEqual({
          src: normalized,
          type: "audio"
        });
        await expect(provider.loadFont(source)).resolves.toEqual({ font: normalized });
        await expect(provider.load(source)).resolves.toEqual({ ok: true });
      }

      expect(fetchSpy.mock.calls.map(([url]) => url)).toEqual(
        ACCEPTED_SOURCES.map(({ normalized }) => normalized)
      );
    } finally {
      fetchSpy.mockRestore();
    }
  });

  test("AssetSourceSchema rejects non-source descriptor paths", () => {
    const invalidSources: unknown[] = [
      null,
      undefined,
      true,
      false,
      [],
      ["assets/ship.png"],
      {},
      { foo: "bar" },
      { width: 64, height: 64 },
      { uri: undefined },
      { uri: null },
      { uri: true },
      { path: { nested: "assets/ship.png" } }
    ];

    for (const invalid of invalidSources) {
      expect(AssetSourceSchema.safeParse(invalid).success).toBe(false);
      expect(() => AssetSourceSchema.parse(invalid)).toThrow();
      expect(
        AssetDescriptorSchema.safeParse({ id: "invalid_asset", path: invalid, type: "image" }).success
      ).toBe(false);
    }
  });

  test("AudioAssetSource aliases the unified AssetSource contract", () => {
    const audioSources: AudioAssetSource[] = ACCEPTED_SOURCES.map(({ source }) => source);
    const assetSources: AssetSource[] = audioSources;

    expect(assetSources).toHaveLength(ACCEPTED_SOURCES.length);
  });

  test("rejects non-sources and incompatible provider calls at the type level", () => {
    const acceptSource = (_source: AssetSource): void => {};
    // @ts-expect-error null is not an AssetSource
    acceptSource(null);
    // @ts-expect-error boolean is not an AssetSource
    acceptSource(true);
    // @ts-expect-error object without locator keys is not an AssetSource
    acceptSource({ width: 64 });
    // @ts-expect-error locator values must be string or number
    acceptSource({ uri: true });

    const provider: IAssetProvider = new WebAssetProvider();
    // @ts-expect-error null is not an AssetSource
    void provider.loadImage(null);
    // @ts-expect-error boolean is not an AssetSource
    void provider.loadAudio(true);
    // @ts-expect-error playback options are not an AssetSource
    void provider.loadFont({ volume: 0.5 });

    // @ts-expect-error Descriptor path must be an AssetSource
    const invalidDescriptor: AssetDescriptor = { id: "bad", path: true, type: "image" };
    void invalidDescriptor;
  });
});
