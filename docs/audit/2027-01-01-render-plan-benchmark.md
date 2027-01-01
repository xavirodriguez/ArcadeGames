# `buildRenderPlan` Performance Baseline (#1331 Follow-up)

## Scope

Measurement-only baseline for [`buildRenderPlan`](../../packages/core/src/rendering/RendererUtils.ts) under the hardened Option A1 ordering and `entriesBuffer` lifecycle contract ([#1331](https://github.com/xavirodriguez/ArcadeGames/issues/1331)). No production behavior or optimization changes were introduced.

## Reproduction

Run from the repository root (runs under `NODE_ENV=production` with `--expose-gc` so `World.getComponent` does not apply dev-only `Object.freeze` or `ComponentCloner` overhead):

```sh
pnpm run bench:render-plan
```

Flags supported by [`renderPlanBenchmark.ts`](../../packages/core/src/__benchmarks__/renderPlanBenchmark.ts):
- `--json`: emit machine-readable JSON report
- `--quick`: run reduced warmup/sample counts for fast sanity checks

## Environment & Policy (Recorded Baseline)

- **Timestamp**: `2027-01-01T16:37:33.638Z`
- **Git commit (base)**: `235f9e0d`
- **Runtime**: Node `v24.21.0` (V8 `13.6.233.17-node.53`)
- **Mode**: `NODE_ENV=production`, `__DEV__=false`
- **OS / Arch**: `darwin 22.6.0` (`x64`)
- **CPU / RAM**: `Intel(R) Core(TM) i5-8210Y CPU @ 1.60GHz` (4 cores), `8 GiB`
- **GC hook (`--expose-gc`)**: enabled
- **Sampling policy**: `200` warmup calls, `1,000` timed samples per scenario (`process.hrtime.bigint()`), `500` frames per allocation proxy batch (with buffer pre-warmed prior to `heapBefore` and an event-loop yield before reading `PerformanceObserver` GC entries).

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
- **`large-churn-*` (`1,500` entities, `1,500 ↔ 300` visible)**: visibility churn alternating between 1,500 and 300 visible entities every frame (`entries.length = writeIndex` shrink/grow).
- **`large-structural-churn-reused` (`1,500` entities, `1,500 ↔ 1,200` active)**: structural ECS churn adding/removing `Render` on 20% of entities every alternating frame, forcing `Query` dirty rebuild/re-sort (`O(N log N)`).
- Each buffer pair compares **`reused-buffer`** (`buildRenderPlan(world, entriesBuffer)`) vs. **`fresh-array`** (`buildRenderPlan(world)`).

## Baseline Results

### End-to-End & Stage Breakdown

| Scenario | N (Visible) | E2E P50 | E2E P95 | E2E P99 | Query P50 | Filter P50 | Filter+Ext P50 | Sort P50 | StageSum P50 | Parity |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :---: |
| `small-steady-reused` | 32 (32) | 12.8 µs | 15.9 µs | 29.2 µs | 1.5 µs | 6.7 µs | 6.9 µs | 3.3 µs | 11.7 µs | OK |
| `small-steady-fresh` | 32 (32) | 14.2 µs | 21.4 µs | 76.4 µs | 1.0 µs | 5.6 µs | 7.0 µs | 3.0 µs | 11.0 µs | OK |
| `medium-steady-reused` | 250 (250) | 97.7 µs | 168.5 µs | 284.4 µs | 0.8 µs | 32.9 µs | 20.0 µs | 42.4 µs | 63.2 µs | OK |
| `medium-steady-fresh` | 250 (250) | 117.9 µs | 270.2 µs | 693.2 µs | 0.8 µs | 20.7 µs | 23.5 µs | 44.4 µs | 68.8 µs | OK |
| `medium-cull-50-reused` | 250 (125) | 61.9 µs | 90.3 µs | 198.7 µs | 0.7 µs | 19.5 µs | 21.6 µs | 18.1 µs | 40.4 µs | OK |
| `medium-cull-90-reused` | 250 (25) | 31.4 µs | 72.8 µs | 159.3 µs | 0.8 µs | 23.5 µs | 21.7 µs | 2.2 µs | 24.7 µs | OK |
| `medium-flat-reused` | 250 (250) | 116.5 µs | 224.6 µs | 661.2 µs | 0.6 µs | 22.9 µs | 23.0 µs | 50.5 µs | 74.1 µs | OK |
| `medium-mixed-ties-reused` | 250 (250) | 74.4 µs | 105.2 µs | 184.1 µs | 0.6 µs | 17.7 µs | 23.4 µs | 46.3 µs | 70.3 µs | OK |
| `large-steady-reused` | 1500 (1500) | 800.6 µs | 1738.4 µs | 2877.9 µs | 1.0 µs | 136.4 µs | 136.8 µs | 505.3 µs | 643.0 µs | OK |
| `large-steady-fresh` | 1500 (1500) | 678.4 µs | 1123.3 µs | 1730.4 µs | 0.8 µs | 134.7 µs | 133.3 µs | 527.2 µs | 661.3 µs | OK |
| `large-mixed-ties-reused` | 1500 (1200) | 615.8 µs | 2817.4 µs | 6263.4 µs | 0.8 µs | 162.1 µs | 199.9 µs | 305.3 µs | 506.0 µs | OK |
| `large-churn-reused` | 1500 (1500↔300) | 611.8 µs | 3222.1 µs | 11373.4 µs | 0.8 µs | 180.2 µs | 234.0 µs | 368.6 µs | 603.3 µs | OK |
| `large-churn-fresh` | 1500 (1500↔300) | 543.8 µs | 1765.3 µs | 6821.2 µs | 0.8 µs | 198.5 µs | 177.5 µs | 385.8 µs | 564.0 µs | OK |
| `large-structural-churn-reused` | 1500 (1500↔1200) | 968.3 µs | 5516.7 µs | 14310.6 µs | 76.0 µs | 147.0 µs | 180.0 µs | 339.5 µs | 595.5 µs | OK |

### Allocation & GC Proxies

| Scenario | Buffer Mode | Alias Rate | Uncollected Heap Proxy (B/frame) | Retained Heap Delta (B/frame) | Batch GCs | Batch GC Time |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `small-steady-reused` | `reused-buffer` | 100% | 1828.5 B | -1102.2 B | 0 | 0.00 ms |
| `small-steady-fresh` | `fresh-array` | — | 4743.8 B | 4.4 B | 0 | 0.00 ms |
| `medium-steady-reused` | `reused-buffer` | 100% | 4907.6 B | -56.8 B | 0 | 0.00 ms |
| `medium-steady-fresh` | `fresh-array` | — | N/A (GC ran) | -472.2 B | 3 | 1.23 ms |
| `medium-cull-50-reused` | `reused-buffer` | 100% | 3038.6 B | -387.8 B | 0 | 0.00 ms |
| `medium-cull-90-reused` | `reused-buffer` | 100% | 3587.0 B | -447.9 B | 0 | 0.00 ms |
| `medium-flat-reused` | `reused-buffer` | 100% | 4863.8 B | -382.9 B | 0 | 0.00 ms |
| `medium-mixed-ties-reused` | `reused-buffer` | 100% | 4163.3 B | -519.7 B | 0 | 0.00 ms |
| `large-steady-reused` | `reused-buffer` | 100% | N/A (GC ran) | -520.6 B | 1 | 0.37 ms |
| `large-steady-fresh` | `fresh-array` | — | N/A (GC ran) | -2929.5 B | 5 | 2.18 ms |
| `large-mixed-ties-reused` | `reused-buffer` | 100% | 16370.4 B | -2636.5 B | 0 | 0.00 ms |
| `large-churn-reused` | `reused-buffer` | 100% | N/A (GC ran) | -3270.7 B | 2 | 3.37 ms |
| `large-churn-fresh` | `fresh-array` | — | N/A (GC ran) | -2877.7 B | 3 | 1.90 ms |
| `large-structural-churn-reused` | `reused-buffer` | 100% | N/A (GC ran) | -2700.2 B | 3 | 19.11 ms |

## Key Observations

1. **Query cost is negligible when cached (~0.6–1.5 µs), but jumps under structural churn (`76.0 µs`)**:
   - In steady-state and visibility-only churn, `World.query("Transform", "Render")` returns a cached `Query` array.
   - Under `large-structural-churn-reused` (20% of entities adding/removing `Render` every alternating frame), `Query.getEntities()` triggers an `O(N log N)` rebuild (`Query P50` = `76.0 µs`, `E2E P50` = `968.3 µs`, `E2E P99` = `14.3 ms`).
2. **`Array.prototype.sort` dominates production-mode runtime at medium and large scales**:
   - Under `NODE_ENV=production` (without dev-only `Object.freeze` on `World.getComponent`), `Filter+Ext P50` at `N=1,500` is `~133–137 µs`, whereas `Sort P50` (`compareRenderQueueEntries`) is **`~505–527 µs`** (~3.7× larger).
   - Culling 90% of entities (`medium-cull-90-reused`) drops `Sort P50` from `42.4 µs` to `2.2 µs`, while `Filter P50` stays `~23.5 µs` because every candidate entity still reads `Render` and `Transform` before checking `visible`/`opacity`.
3. **End-to-end scaling (`NODE_ENV=production`)**:
   - Small (`N=32`): `12.8–14.2 µs` P50 (`29.2–76.4 µs` P99).
   - Medium (`N=250`): `~74–118 µs` P50 (`~184–693 µs` P99).
   - Large (`N=1,500`): `~678–801 µs` P50 (`~1.73–2.88 ms` P99) in steady state; `~968 µs` P50 (`14.3 ms` P99) under structural churn.
4. **Buffer reuse vs. fresh allocation & churn**:
   - In steady state, `reused-buffer` materially reduces GC pressure compared to `fresh-array` (`0` vs `3` GCs in `medium-steady-*`, `1` vs `5` GCs in `large-steady-*`).
   - Under `large-churn-reused` (`1,500 ↔ 300`), `entries.length = writeIndex` truncates the backing array on shrink frames, discarding `1,200` pooled `RenderQueueEntry` objects and forcing re-allocation on grow frames (`2` GCs / `3.37 ms`).
   - Even with `reused-buffer` pre-warmed in steady state, `buildRenderPlan` is **not** zero-allocation: it allocates the returned `{ entries, mainCamera, viewportWidth, viewportHeight }` wrapper, `RenderCameraState` when a main camera exists, and V8 TimSort internal workspace (`~1.8–4.9 KB/frame` uncollected proxy at small/medium scale, and `1` Scavenge GC over 500 frames at `N=1,500`).

## Methodology Caveats & Limitations

- **Environment-specific baseline**: Numbers reflect this specific macOS x64 machine (1.6 GHz Intel Core i5-8210Y). Never compare raw µs across different hardware or CI runners; rerun `pnpm run bench:render-plan` on the target machine before and after optimization work.
- **Dev vs. production ECS overhead**: Default `World.getComponent` freezes returned components (`Object.freeze`) when `NODE_ENV !== "production"`; `bench:render-plan` pins `NODE_ENV=production` so measurements reflect production runtime costs.
- **Fused loop vs. stage probes**: [`RendererUtils.ts`](../../packages/core/src/rendering/RendererUtils.ts) was intentionally left untouched. Because `buildRenderPlan` fuses `getComponent` reads, filtering, and entry extraction in one loop, isolated `Filter P50` and `Filter+Ext P50` probes reflect separate V8 optimization/cache behavior (`StageSum P50` vs. `E2E P50`).
- **Allocation batch scope in churn scenarios**: While `E2E` and `Query` timing probes exclude `beforeEach` fixture mutations from `hrtime.bigint()`, `measureAllocations` executes `applyChurnFrame` inside the 500-frame batch loop. For `large-structural-churn-reused`, `Batch GCs` (`3` / `19.11 ms`) and `Retained Heap Delta` therefore include `World.addComponent`/`removeComponent` and `Query` rebuild overhead in addition to `buildRenderPlan`.
- **Heap delta is an allocation proxy, not an allocation byte counter**: `heapUsed` deltas reflect net V8 heap change during a 500-frame batch; whenever V8 GC triggers during the batch (`Batch GCs > 0`), `Uncollected Heap Proxy` is intentionally reported as `N/A (GC ran)` rather than misreporting post-scavenge heap size as uncollected allocations. Use `--heap-prof` or DevTools allocation sampling before making micro-allocation changes.
