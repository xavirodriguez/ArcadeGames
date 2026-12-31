import type { FrameTimeStats } from "@arcadekernel/core";

/** Computational cost tier for declarative render layers. @public */
export type RenderLayerCostTier = "low" | "medium" | "high";

/**
 * Declarative visual layer descriptor controlled by settings UI or adaptive frame budgets.
 * @public
 */
export interface RenderLayerDescriptor {
  readonly id: string;
  readonly label?: string;
  enabled: boolean;
  readonly costTier: RenderLayerCostTier;
  readonly autoDisableOnSlowFrame: boolean;
}

/**
 * Registry tracking visual layer toggles and adaptive quality shedding against {@link FrameTimeStats}.
 * @public
 */
export class RenderLayerToggleRegistry {
  private readonly layers = new Map<string, RenderLayerDescriptor>();
  private readonly autoDisabledIds = new Set<string>();

  public register(
    id: string,
    options: {
      label?: string;
      enabled?: boolean;
      costTier?: RenderLayerCostTier;
      autoDisableOnSlowFrame?: boolean;
    } = {}
  ): void {
    this.layers.set(id, {
      id,
      label: options.label,
      enabled: options.enabled ?? true,
      costTier: options.costTier ?? "medium",
      autoDisableOnSlowFrame: options.autoDisableOnSlowFrame ?? false,
    });
  }

  public isEnabled(id: string): boolean {
    const entry = this.layers.get(id);
    if (!entry) return true;
    return entry.enabled && !this.autoDisabledIds.has(id);
  }

  public setEnabled(id: string, enabled: boolean): void {
    const entry = this.layers.get(id);
    if (entry) {
      entry.enabled = enabled;
      if (enabled) {
        this.autoDisabledIds.delete(id);
      }
    } else {
      this.register(id, { enabled });
    }
  }

  public getAll(): readonly RenderLayerDescriptor[] {
    return Array.from(this.layers.values());
  }

  public getSnapshot(): Record<string, boolean> {
    const out: Record<string, boolean> = {};
    this.layers.forEach((layer, id) => {
      out[id] = this.isEnabled(id);
    });
    return out;
  }

  /**
   * Automatically sheds `autoDisableOnSlowFrame` high-cost layers when `stats.p95`
   * exceeds `frameBudgetMs` (e.g. `16.6`), and restores them when `p95` drops below `recoverBudgetMs`.
   */
  public evaluateAdaptiveBudget(
    stats: Pick<FrameTimeStats, "p95" | "count">,
    frameBudgetMs = 16.6,
    recoverBudgetMs = 12.5
  ): void {
    if (stats.count < 10) return;
    if (stats.p95 > frameBudgetMs) {
      this.layers.forEach((layer, id) => {
        if (layer.autoDisableOnSlowFrame && layer.costTier === "high") {
          this.autoDisabledIds.add(id);
        }
      });
    } else if (stats.p95 < recoverBudgetMs && this.autoDisabledIds.size > 0) {
      this.autoDisabledIds.clear();
    }
  }
}
