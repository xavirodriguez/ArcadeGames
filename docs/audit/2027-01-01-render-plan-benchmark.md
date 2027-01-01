# `buildRenderPlan` Performance Baseline (#1331 Follow-up)

## Scope

Measurement-only baseline for [`buildRenderPlan`](../../packages/core/src/rendering/RendererUtils.ts) under the hardened Option A1 ordering and `entriesBuffer` lifecycle contract ([#1331](https://github.com/xavirodriguez/ArcadeGames/issues/1331)). No production behavior or optimization changes were introduced.

## Reproduction

Run from the repository root:

```sh
pnpm run bench:render-plan
```

Flags supported by [`renderPlanBenchmark.ts`](../../packages/core/src/__benchmarks__/renderPlanBenchmark.ts):
- `--json`: emit machine-readable JSON report
- `--quick`: run reduced warmup/sample counts for fast sanity checks

## Environment & Policy (Recorded Baseline)

- **Timestamp**: `2027-01-01T01:57:04.512Z`
- **Git commit (base)**: `4f07c840`
- **Runtime**: Node `v24.21.0` (V8 `13.6.233.17-node.53`)
- **OS / Arch**: `darwin 22.6.0` (`x64`)
- **CPU / RAM**: `Intel(R) Core(TM) i5-8210Y CPU @ 1.60GHz` (4 cores), `8 GiB`
- **GC hook (`--expose-gc`)**: enabled
- **Sampling policy**: `200` warmup calls, `1,000` timed samples per scenario (`process.hrtime.bigint()`), `500` frames per allocation proxy batch.

## Workload Matrix

All fixtures are deterministic (index arithmetic, zero `Math.random()`):

- **`small-steady-*` (`32` entities, `32` visible)**: `all-depth` (`depthSort: true`), steady queue size.
- **`medium-steady-*` (`250` entities, `250` visible)**: `all-depth`, steady queue size.
- **`medium-cull-50-reused` (`250` entities, `125` visible)**: 50% culled (`visible: false` / `opacity: 0`).
- **`medium-cull-90-reused` (`250` entities, `25` visible)**: 90% culled (mostly inactive pooled entities).
- **`medium-flat-reused` (`250` entities, `250` visible)**: `all-flat` (`depthSort: false`).
- **`medium-mixed-ties-reused` (`250` entities, `250` visible)**: 50/50 `depthSort` mix with colliding `order`/`y`/`shape`/`color` forcing tie-breaks down to `entity` ID.
- **`large-steady-*` (`1,500` entities, `1,500` visible)**: `all-depth`, steady queue size.
- **`large-mixed-ties-reused` (`1,500` entities, `1,200` visible)**: 20% culled, 50/50 `depthSort` mix with heavy duplicate keys.
- **`large-churn-*` (`1,500` entities, `1,500 ↔ 300` visible)**: visible count alternates between 1,500 and 300 every frame, exercising buffer shrink/grow.
- Each buffer pair compares **`reused-buffer`** (`buildRenderPlan(world, entriesBuffer)`) vs. **`fresh-array`** (`buildRenderPlan(world)`).

## Baseline Results

### End-to-End & Stage Breakdown

| Scenario | N (Visible) | E2E P50 | E2E P95 | E2E P99 | Query P50 | Filter P50 | Filter+Ext P50 | Sort P50 | StageSum P50 | Parity |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :---: |
| `small-steady-reused` | 32 (32) | 16.2 µs | 20.8 µs | 203.7 µs | 1.0 µs | 9.9 µs | 11.2 µs | 3.4 µs | 15.6 µs | OK |
| `small-steady-fresh` | 32 (32) | 16.2 µs | 16.9 µs | 47.3 µs | 1.0 µs | 9.1 µs | 10.8 µs | 3.4 µs | 15.2 µs | OK |
| `medium-steady-reused` | 250 (250) | 140.2 µs | 191.5 µs | 577.3 µs | 1.0 µs | 66.2 µs | 56.5 µs | 49.3 µs | 106.8 µs | OK |
| `medium-steady-fresh` | 250 (250) | 140.5 µs | 231.6 µs | 656.1 µs | 1.0 µs | 52.4 µs | 57.3 µs | 50.6 µs | 108.9 µs | OK |
| `medium-cull-50-reused` | 250 (125) | 99.8 µs | 144.5 µs | 330.2 µs | 0.8 µs | 48.8 µs | 44.1 µs | 16.6 µs | 61.5 µs | OK |
| `medium-cull-90-reused` | 250 (25) | 68.6 µs | 86.6 µs | 137.6 µs | 0.8 µs | 46.7 µs | 47.6 µs | 2.2 µs | 50.6 µs | OK |
| `medium-flat-reused` | 250 (250) | 137.2 µs | 210.5 µs | 442.0 µs | 0.9 µs | 45.3 µs | 47.3 µs | 53.6 µs | 101.7 µs | OK |
| `medium-mixed-ties-reused` | 250 (250) | 132.6 µs | 193.2 µs | 276.5 µs | 1.0 µs | 39.4 µs | 48.9 µs | 37.0 µs | 86.9 µs | OK |
| `large-steady-reused` | 1500 (1500) | 1089.0 µs | 1693.3 µs | 2469.0 µs | 0.8 µs | 281.8 µs | 313.7 µs | 368.2 µs | 682.7 µs | OK |
| `large-steady-fresh` | 1500 (1500) | 1038.4 µs | 1550.4 µs | 2135.9 µs | 0.8 µs | 292.3 µs | 319.2 µs | 367.7 µs | 687.6 µs | OK |
| `large-mixed-ties-reused` | 1500 (1200) | 757.8 µs | 1160.5 µs | 2001.3 µs | 0.9 µs | 270.3 µs | 310.0 µs | 208.7 µs | 519.7 µs | OK |
| `large-churn-reused` | 1500 (1500↔300) | 688.8 µs | 1064.9 µs | 1458.5 µs | 0.7 µs | 296.8 µs | 343.2 µs | 261.0 µs | 605.0 µs | OK |
| `large-churn-fresh` | 1500 (1500↔300) | 714.7 µs | 1211.1 µs | 1660.1 µs | 0.7 µs | 312.4 µs | 332.8 µs | 252.9 µs | 586.4 µs | OK |

### Allocation & GC Proxies

| Scenario | Buffer Mode | Alias Rate | Uncollected Heap Proxy (B/frame) | Retained Heap Delta (B/frame) | Batch GCs | Batch GC Time |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `small-steady-reused` | `reused-buffer` | 100% | 1818.0 B | 3.7 B | 0 | 0.00 ms |
| `small-steady-fresh` | `fresh-array` | — | 4763.7 B | 3.8 B | 0 | 0.00 ms |
| `medium-steady-reused` | `reused-buffer` | 100% | 4954.5 B | 49.7 B | 0 | 0.00 ms |
| `medium-steady-fresh` | `fresh-array` | — | 4106.6 B | 50.6 B | 0 | 0.00 ms |
| `medium-cull-50-reused` | `reused-buffer` | 100% | 2906.5 B | 26.5 B | 0 | 0.00 ms |
| `medium-cull-90-reused` | `reused-buffer` | 100% | 3632.0 B | 24.7 B | 0 | 0.00 ms |
| `medium-flat-reused` | `reused-buffer` | 100% | 4931.2 B | 67.2 B | 0 | 0.00 ms |
| `medium-mixed-ties-reused` | `reused-buffer` | 100% | 4208.7 B | 48.5 B | 0 | 0.00 ms |
| `large-steady-reused` | `reused-buffer` | 100% | 10922.4 B | 288.5 B | 0 | 0.00 ms |
| `large-steady-fresh` | `fresh-array` | — | 5453.3 B | 288.2 B | 0 | 0.00 ms |
| `large-mixed-ties-reused` | `reused-buffer` | 100% | 16116.7 B | 235.2 B | 0 | 0.00 ms |
| `large-churn-reused` | `reused-buffer` | 100% | 42817.8 B | 388.2 B | 0 | 0.00 ms |
| `large-churn-fresh` | `fresh-array` | — | 6411.7 B | 360.0 B | 0 | 0.00 ms |

## Key Observations

1. **Query cost is negligible (~0.7–1.0 µs)** because `World.query("Transform", "Render")` reads a cached `Query` set.
2. **Component reads + filtering (`getComponent` × 2 per candidate) and `Array.prototype.sort` dominate total runtime** (~30–50 µs each at `N=250`, ~300–370 µs each at `N=1,500`). Culling 90% of entities (`medium-cull-90-reused`) drops sort P50 from `49.3 µs` to `2.2 µs`, while `Filter P50` remains ~`46.7 µs` because every candidate entity still reads `Render` and `Transform` before checking `visible`/`opacity`.
3. **End-to-end scaling**: Small (`N=32`) sits at `16.2 µs` P50, Medium (`N=250`) at `~133–141 µs` P50, and Large (`N=1,500`) at `~1.04–1.09 ms` P50 (`~1.55–2.47 ms` P99 in steady state).
4. **Buffer reuse vs. queue-size churn**:
   - Under `large-churn-reused` (`1,500 ↔ 300`), `entries.length = writeIndex` truncates the backing array on shrink frames, discarding `1,200` pooled `RenderQueueEntry` objects and forcing re-allocation on the next grow frame (`42.8 KB/frame` uncollected heap proxy).
   - Even with `reused-buffer` in steady state, `buildRenderPlan` is **not** zero-allocation: it allocates the returned `{ entries, mainCamera, viewportWidth, viewportHeight }` plan wrapper, `RenderCameraState` when a main camera exists, and V8 TimSort internal workspace.

## Methodology Caveats & Limitations

- **Environment-specific baseline**: Numbers reflect this specific macOS x64 machine (1.6 GHz Intel Core i5-8210Y). Never compare raw µs across different hardware or CI runners; rerun `pnpm run bench:render-plan` on the target machine before and after optimization work.
- **Fused loop vs. stage probes**: [`RendererUtils.ts`](../../packages/core/src/rendering/RendererUtils.ts) was intentionally left untouched. Because `buildRenderPlan` fuses `getComponent` reads, filtering, and entry extraction in one loop, isolated `Filter P50` and `Filter+Ext P50` probes reflect separate V8 optimization/cache behavior (`StageSum P50` vs. `E2E P50`).
- **Heap delta is an allocation proxy, not an allocation byte counter**: `heapUsed` deltas (`Uncollected Heap Proxy`) reflect net V8 heap growth during a 500-frame batch without GC and include V8/loop overhead; `Retained Heap Delta` reflects post-GC retention. Use a V8 heap/allocation profiler (`--heap-prof` / DevTools) before making micro-allocation optimizations.
