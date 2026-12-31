/**
 * Per-action edge and input-buffer state computed by {@link InputEdgeTracker}.
 * @public
 */
export interface ActionEdgeSnapshot {
  readonly held: boolean;
  readonly justPressed: boolean;
  readonly justReleased: boolean;
  readonly bufferRemaining: number;
}

/**
 * Deterministic edge-detection and input-buffer tracker for discrete & held actions.
 *
 * @remarks
 * Eliminates manual `prevPressed` / `pulse` flags across games and input controllers.
 * Call {@link InputEdgeTracker.step} once per fixed simulation tick (or frame).
 * @public
 */
export class InputEdgeTracker<TAction extends string = string> {
  private readonly held = new Set<TAction>();
  private readonly prevHeld = new Set<TAction>();
  private readonly justPressed = new Set<TAction>();
  private readonly justReleased = new Set<TAction>();
  private readonly buffers = new Map<TAction, number>();
  private readonly bufferWindowSeconds: number;

  constructor(bufferWindowSeconds = 0.14) {
    this.bufferWindowSeconds = Math.max(0, bufferWindowSeconds);
  }

  /**
   * Advances edge state by one step given the current held action map and `deltaTime`.
   */
  public step(
    currentHeld: Partial<Record<TAction, boolean>>,
    deltaTime = 1 / 60
  ): void {
    this.prevHeld.clear();
    this.held.forEach((a) => this.prevHeld.add(a));
    this.held.clear();
    this.justPressed.clear();
    this.justReleased.clear();

    // Decay existing input buffers
    if (deltaTime > 0 && this.buffers.size > 0) {
      for (const [action, remaining] of Array.from(this.buffers.entries())) {
        const next = remaining - deltaTime;
        if (next <= 0) {
          this.buffers.delete(action);
        } else {
          this.buffers.set(action, next);
        }
      }
    }

    for (const key of Object.keys(currentHeld) as TAction[]) {
      if (currentHeld[key]) {
        this.held.add(key);
        if (!this.prevHeld.has(key)) {
          this.justPressed.add(key);
          if (this.bufferWindowSeconds > 0) {
            this.buffers.set(key, this.bufferWindowSeconds);
          }
        }
      }
    }

    this.prevHeld.forEach((action) => {
      if (!this.held.has(action)) {
        this.justReleased.add(action);
      }
    });
  }

  public isHeld(action: TAction): boolean {
    return this.held.has(action);
  }

  public wasJustPressed(action: TAction): boolean {
    return this.justPressed.has(action);
  }

  public wasJustReleased(action: TAction): boolean {
    return this.justReleased.has(action);
  }

  public isBuffered(action: TAction): boolean {
    return (this.buffers.get(action) ?? 0) > 0;
  }

  /**
   * Consumes a buffered press (or current `justPressed`) returning `true` once.
   */
  public consumeBuffered(action: TAction): boolean {
    if (this.justPressed.has(action) || (this.buffers.get(action) ?? 0) > 0) {
      this.buffers.delete(action);
      return true;
    }
    return false;
  }

  public getActionState(action: TAction): ActionEdgeSnapshot {
    return {
      held: this.held.has(action),
      justPressed: this.justPressed.has(action),
      justReleased: this.justReleased.has(action),
      bufferRemaining: this.buffers.get(action) ?? 0,
    };
  }

  public reset(): void {
    this.held.clear();
    this.prevHeld.clear();
    this.justPressed.clear();
    this.justReleased.clear();
    this.buffers.clear();
  }
}
