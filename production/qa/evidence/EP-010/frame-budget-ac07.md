# EP-010 AC-07 Frame Budget Profiling Report (`shogun` & `streets`)

- **Date:** 2026-12-24
- **Command:** `pnpm run test:e2e:diagnostics -- tmp-ep010-perf.spec.ts`
- **Spec:** `e2e/tmp-ep010-perf.spec.ts`
- **Environment:** macOS, headless Chromium via Playwright, Expo web dev server (`localhost:8081`), CDP `Emulation.setCPUThrottlingRate` (`1x` and `4x`), viewport `1280x720`, 15 warmup frames discarded per run.
- **Target Budgets:** `16.67ms` (60 FPS) / `33.33ms` (30 FPS low-end).

## Measured Results (`requestAnimationFrame` delta)

| Game | Route | CPU Throttle | Frames | avg (ms) | p50 (ms) | p95 (ms) | p99 (ms) | max (ms) | >16.7ms | >33.3ms | Errors (console / page) |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `shogun` | `/shogun?seed=1600` | `1x` | 120 | 39.44 | 33.4 | 66.7 | 116.5 | 150.1 | 103 / 120 | 70 / 120 | 0 / 0 |
| `shogun` | `/shogun?seed=1600` | `4x` | 180 | 87.22 | 66.7 | 200.0 | 266.7 | 350.0 | 173 / 180 | 152 / 180 | 0 / 0 |
| `streets` | `/streets?seed=1992` | `1x` | 120 | 30.14 | 16.7 | 133.3 | 216.7 | 333.3 | 76 / 120 | 21 / 120 | 0 / 0 |
| `streets` | `/streets?seed=1992` | `4x` | 180 | 176.57 | 133.3 | 500.0 | 733.2 | 733.2 | 170 / 180 | 142 / 180 | 0 / 0 |

*(Earlier isolated `4x` pass of 180 frames produced comparable numbers: `shogun` `avgMs=104.9`, `p50Ms=83.3`, `p95Ms=283.4`, `over33_3MsCount=159/180`; `streets` `avgMs=51.02`, `p50Ms=33.4`, `p95Ms=183.3`, `over33_3MsCount=93/180`; `0` console/page errors.)*

## Findings & Verdict

- **Stability:** Both games boot cleanly from the web app, accept synthetic keyboard input, render without console/page errors, and stay well within their unit-level draw-call budget (<3,500 Canvas2D calls/frame).
- **Frame Budget Verdict:** **MEASURED — EXCEEDS LOW-END BUDGET (Follow-up optimization recommended).**
  - `streets` reaches a `16.7ms` median (`p50`) at `1x`, but spikes (`p95 = 133.3ms`) and degrades sharply under `4x` throttling (`p50 = 133.3ms`).
  - `shogun` averages `39.44ms` (`p50 = 33.4ms`) at `1x` in headless software Canvas2D (`SwiftShader` + Expo dev bundle) and `87.22ms` (`p50 = 66.7ms`) at `4x` throttling.
  - Likely hotspots to profile in a dedicated optimization pass: per-frame gradient/path allocations in `ShogunDrawers.ts` (960-segment projection, 135-segment draw distance, dynamic road/washi compositing) and per-frame shadow/backdrop redraws in `StreetDrawers.ts` (as well as measuring a production `expo export` bundle vs Metro dev mode).
