import { SpriteAssetLoader } from "./SpriteAssetLoader";

interface TestImage {
  readonly id: string;
}

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

describe("SpriteAssetLoader", () => {
  it("reports registered and unregistered states through the loading lifecycle", async () => {
    const deferred = createDeferred<TestImage>();
    const image: TestImage = { id: "decoded" };
    const decode = jest.fn(() => deferred.promise);
    const loader = new SpriteAssetLoader<TestImage>(decode);

    expect(loader.getLoadState("ship", false)).toBe("unregistered");
    expect(loader.getLoadState("ship")).toBe("not-loaded");

    const pending = loader.preload("ship");
    expect(loader.getLoadState("ship")).toBe("loading");
    expect(loader.preload("ship")).toBe(pending);
    expect(decode).toHaveBeenCalledTimes(1);

    deferred.resolve(image);
    await pending;

    expect(loader.getLoadState("ship")).toBe("ready");
    expect(loader.getImage("ship")).toBe(image);
  });

  it("deduplicates a synchronous re-entrant preload before starting a second decode", async () => {
    const image: TestImage = { id: "decoded" };
    const loaderRef: { current: SpriteAssetLoader<TestImage> | undefined } = {
      current: undefined
    };
    const reentrant: { promise: Promise<void> | undefined } = { promise: undefined };
    const decode = jest.fn(() => {
      const currentLoader = loaderRef.current;
      if (!currentLoader) throw new Error("SpriteAssetLoader reference is not initialized.");
      reentrant.promise = currentLoader.preload("ship");
      return Promise.resolve(image);
    });
    const loader = new SpriteAssetLoader<TestImage>(decode);
    loaderRef.current = loader;

    const pending = loader.preload("ship");
    expect(reentrant.promise).toBe(pending);
    expect(decode).toHaveBeenCalledTimes(1);

    await pending;
    expect(loader.getImage("ship")).toBe(image);
    expect(loader.getLoadState("ship")).toBe("ready");
  });

  it("records synchronous decoder exceptions as failures and remains retryable", async () => {
    let attempts = 0;
    const loader = new SpriteAssetLoader<TestImage>(() => {
      attempts += 1;
      throw new Error("synchronous decoder failure");
    });
    await expect(loader.preload("ship")).rejects.toThrow("synchronous decoder failure");
    expect(loader.getLoadState("ship")).toBe("failed");
    expect(attempts).toBe(1);
    await expect(loader.preload("ship")).resolves.toBeUndefined();
    expect(attempts).toBe(1);
  });

  it("keeps a failure until retry and then publishes the recovered image", async () => {
    const recovered: TestImage = { id: "recovered" };
    let attempts = 0;
    const loader = new SpriteAssetLoader<TestImage>(async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("temporary decode failure");
      return recovered;
    });

    await expect(loader.preload("ship")).rejects.toThrow("temporary decode failure");
    expect(loader.getLoadState("ship")).toBe("failed");

    await loader.preload("ship");
    expect(attempts).toBe(1);

    await loader.retry("ship");
    expect(attempts).toBe(2);
    expect(loader.getLoadState("ship")).toBe("ready");
    expect(loader.getImage("ship")).toBe(recovered);
  });

  it("prevents a stale in-flight decode from replacing an externally supplied image", async () => {
    const deferred = createDeferred<TestImage>();
    const externalImage: TestImage = { id: "external" };
    const staleImage: TestImage = { id: "stale" };
    const loader = new SpriteAssetLoader<TestImage>(() => deferred.promise);

    const pending = loader.preload("ship");
    loader.setImage("ship", externalImage);
    deferred.resolve(staleImage);
    await pending;

    expect(loader.getLoadState("ship")).toBe("ready");
    expect(loader.getImage("ship")).toBe(externalImage);
  });

  it("prevents an invalidated request from deleting a newer pending request", async () => {
    const stale = createDeferred<TestImage>();
    const current = createDeferred<TestImage>();
    const staleImage: TestImage = { id: "stale" };
    const currentImage: TestImage = { id: "current" };
    let attempts = 0;
    const loader = new SpriteAssetLoader<TestImage>(() => {
      attempts += 1;
      return attempts === 1 ? stale.promise : current.promise;
    });

    const staleRequest = loader.preload("ship");
    loader.invalidate("ship");
    const currentRequest = loader.preload("ship");

    expect(loader.getLoadState("ship")).toBe("loading");
    stale.resolve(staleImage);
    await staleRequest;

    expect(loader.getLoadState("ship")).toBe("loading");
    current.resolve(currentImage);
    await currentRequest;

    expect(loader.getLoadState("ship")).toBe("ready");
    expect(loader.getImage("ship")).toBe(currentImage);
  });

  it("clears image, pending and failure state on explicit invalidation", async () => {
    const image: TestImage = { id: "ready" };
    const loader = new SpriteAssetLoader<TestImage>(async () => image);

    await loader.preload("ship");
    expect(loader.getLoadState("ship")).toBe("ready");

    loader.invalidate("ship");
    expect(loader.getImage("ship")).toBeUndefined();
    expect(loader.getLoadState("ship")).toBe("not-loaded");

    loader.setImage("ship", null);
    expect(loader.getLoadState("ship")).toBe("not-loaded");
  });
});
