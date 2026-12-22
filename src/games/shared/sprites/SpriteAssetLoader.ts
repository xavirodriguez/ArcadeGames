/**
 * Renderer-specific asynchronous image cache.
 *
 * One instance belongs to one decoder/backend. It deduplicates in-flight work,
 * records failures, and uses per-key generations so invalidated requests cannot
 * publish stale images or erase a newer pending request.
 */
export type SpriteAssetLoadState =
  | "unregistered"
  | "not-loaded"
  | "loading"
  | "ready"
  | "failed";

export type SpriteImageDecoder<TImage> = (assetId: string) => Promise<TImage>;

interface PendingSpriteLoad {
  readonly token: symbol;
  readonly promise: Promise<void>;
}

export class SpriteAssetLoader<TImage> {
  private readonly images = new Map<string, TImage>();
  private readonly pendingLoads = new Map<string, PendingSpriteLoad>();
  private readonly failedLoads = new Set<string>();
  private readonly generations = new Map<string, number>();

  public constructor(private readonly decode: SpriteImageDecoder<TImage>) {}

  public getImage(assetId: string): TImage | undefined {
    return this.images.get(assetId);
  }

  public getLoadState(assetId: string, registered = true): SpriteAssetLoadState {
    if (!registered) return "unregistered";
    if (this.images.has(assetId)) return "ready";
    if (this.pendingLoads.has(assetId)) return "loading";
    if (this.failedLoads.has(assetId)) return "failed";
    return "not-loaded";
  }

  /**
   * Resolve the current image or join the one in-flight decode for this key.
   * A failed key remains failed until retry(), setImage(), or invalidate().
   */
  public preload(assetId: string): Promise<void> {
    const pending = this.pendingLoads.get(assetId);
    if (pending) return pending.promise;
    if (this.images.has(assetId) || this.failedLoads.has(assetId)) {
      return Promise.resolve();
    }

    const generation = this.getGeneration(assetId);
    const token = Symbol(assetId);
    let resolvePending!: () => void;
    let rejectPending!: (error: unknown) => void;
    const promise = new Promise<void>((resolve, reject) => {
      resolvePending = resolve;
      rejectPending = reject;
    });

    // Publish the in-flight request before invoking the decoder. This preserves
    // synchronous start semantics while remaining safe if a decoder re-enters
    // preload() for the same key.
    this.pendingLoads.set(assetId, { token, promise });

    let decodePromise: Promise<TImage>;
    try {
      decodePromise = this.decode(assetId);
    } catch (error: unknown) {
      decodePromise = Promise.reject(error);
    }

    void decodePromise.then(
      (image) => {
        if (this.isCurrentGeneration(assetId, generation)) {
          this.images.set(assetId, image);
          this.failedLoads.delete(assetId);
        }
        resolvePending();
      },
      (error: unknown) => {
        if (this.isCurrentGeneration(assetId, generation)) {
          this.failedLoads.add(assetId);
        }
        rejectPending(error);
      }
    ).finally(() => {
      if (this.pendingLoads.get(assetId)?.token === token) {
        this.pendingLoads.delete(assetId);
      }
    });

    return promise;
  }

  /**
   * Retry a failed load. Calls made while loading join that request; a ready
   * image is retained. A stale completion is prevented from changing state.
   */
  public retry(assetId: string): Promise<void> {
    const pending = this.pendingLoads.get(assetId);
    if (pending) return pending.promise;
    if (this.images.has(assetId)) return Promise.resolve();

    this.failedLoads.delete(assetId);
    return this.preload(assetId);
  }

  /**
   * Publish an externally decoded image (or clear it with null).
   * This publishes a new authoritative generation: any earlier asynchronous
   * decode becomes stale and cannot overwrite the supplied value.
   */
  public setImage(assetId: string, image: TImage | null): void {
    this.advanceGeneration(assetId);
    this.pendingLoads.delete(assetId);
    this.failedLoads.delete(assetId);

    if (image === null) {
      this.images.delete(assetId);
      return;
    }

    this.images.set(assetId, image);
  }

  /**
   * Forget all state for a key and detach its current request. The underlying
   * decoder is not cancellable, but its completion can no longer publish.
   */
  public invalidate(assetId: string): void {
    this.advanceGeneration(assetId);
    this.pendingLoads.delete(assetId);
    this.failedLoads.delete(assetId);
    this.images.delete(assetId);
  }

  /** Invalidate every key currently represented by this loader. */
  public clear(): void {
    const assetIds = new Set([
      ...this.images.keys(),
      ...this.pendingLoads.keys(),
      ...this.failedLoads.values(),
      ...this.generations.keys()
    ]);
    for (const assetId of assetIds) {
      this.invalidate(assetId);
    }
  }

  private getGeneration(assetId: string): number {
    return this.generations.get(assetId) ?? 0;
  }

  private advanceGeneration(assetId: string): void {
    this.generations.set(assetId, this.getGeneration(assetId) + 1);
  }

  private isCurrentGeneration(assetId: string, generation: number): boolean {
    return this.getGeneration(assetId) === generation;
  }
}
