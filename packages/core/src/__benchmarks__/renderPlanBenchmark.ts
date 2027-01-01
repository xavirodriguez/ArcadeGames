import { execSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { PerformanceObserver } from "node:perf_hooks";
import { World } from "../ecs/World";
import type {
  Camera2DComponent,
  RenderComponent,
  TransformComponent,
  VisualOffsetComponent,
} from "../ecs/CoreComponents";
import type { CoreComponentRegistry } from "../ecs/CoreComponents";
import {
  buildRenderPlan,
  resolveViewportDimensions,
  type RenderCameraState,
  type RenderQueueEntry,
} from "../rendering/RendererUtils";

export type DepthSortMode = "all-flat" | "all-depth" | "mixed-ties";
export type BufferMode = "reused-buffer" | "fresh-array";
export type ChurnMode = "none" | "visibility" | "structural";

export interface ScenarioConfig {
  id: string;
  entityCount: number;
  culledRatio: number;
  depthSortMode: DepthSortMode;
  churnRatio: number;
  churnMode?: ChurnMode;
  bufferMode: BufferMode;
}

export interface PercentileStats {
  samples: number;
  minMs: number;
  p50Ms: number;
  meanMs: number;
  p95Ms: number;
  p99Ms: number;
  maxMs: number;
}

export interface StageBreakdownStats {
  queryAndContext: PercentileStats;
  componentReadsAndFilter: PercentileStats;
  readsFilterAndExtract: PercentileStats;
  derivedExtractMarginalMs: number;
  sortOnly: PercentileStats;
  stageSumP50Ms: number;
}

export interface AllocationProxyStats {
  batchFrames: number;
  exposeGcAvailable: boolean;
  gcCount: number;
  gcTotalMs: number;
  retainedHeapDeltaBytesPerFrame: number | null;
  uncollectedHeapDeltaBytesPerFrame: number | null;
  bufferAliasRate: number | null;
}

export interface ScenarioResult {
  config: ScenarioConfig;
  visibleCountSteady: number;
  visibleCountAlt: number;
  endToEnd: PercentileStats;
  stages: StageBreakdownStats;
  allocations: AllocationProxyStats;
  parityVerified: boolean;
}

export interface EnvironmentMetadata {
  timestampIso: string;
  nodeVersion: string;
  v8Version: string;
  nodeEnv: string;
  isDev: boolean;
  platform: string;
  arch: string;
  cpuModel: string;
  cpuCores: number;
  totalMemoryGb: number;
  exposeGc: boolean;
  gitCommit: string;
}

export interface BenchmarkReport {
  environment: EnvironmentMetadata;
  warmupIterations: number;
  sampleCount: number;
  allocationBatchFrames: number;
  scenarios: ScenarioResult[];
}

export const DEFAULT_SCENARIOS: readonly ScenarioConfig[] = [
  { id: "small-steady-reused", entityCount: 32, culledRatio: 0, depthSortMode: "all-depth", churnRatio: 0, churnMode: "none", bufferMode: "reused-buffer" },
  { id: "small-steady-fresh", entityCount: 32, culledRatio: 0, depthSortMode: "all-depth", churnRatio: 0, churnMode: "none", bufferMode: "fresh-array" },
  { id: "medium-steady-reused", entityCount: 250, culledRatio: 0, depthSortMode: "all-depth", churnRatio: 0, churnMode: "none", bufferMode: "reused-buffer" },
  { id: "medium-steady-fresh", entityCount: 250, culledRatio: 0, depthSortMode: "all-depth", churnRatio: 0, churnMode: "none", bufferMode: "fresh-array" },
  { id: "medium-cull-50-reused", entityCount: 250, culledRatio: 0.5, depthSortMode: "all-depth", churnRatio: 0, churnMode: "none", bufferMode: "reused-buffer" },
  { id: "medium-cull-90-reused", entityCount: 250, culledRatio: 0.9, depthSortMode: "all-depth", churnRatio: 0, churnMode: "none", bufferMode: "reused-buffer" },
  { id: "medium-flat-reused", entityCount: 250, culledRatio: 0, depthSortMode: "all-flat", churnRatio: 0, churnMode: "none", bufferMode: "reused-buffer" },
  { id: "medium-mixed-ties-reused", entityCount: 250, culledRatio: 0, depthSortMode: "mixed-ties", churnRatio: 0, churnMode: "none", bufferMode: "reused-buffer" },
  { id: "large-steady-reused", entityCount: 1500, culledRatio: 0, depthSortMode: "all-depth", churnRatio: 0, churnMode: "none", bufferMode: "reused-buffer" },
  { id: "large-steady-fresh", entityCount: 1500, culledRatio: 0, depthSortMode: "all-depth", churnRatio: 0, churnMode: "none", bufferMode: "fresh-array" },
  { id: "large-mixed-ties-reused", entityCount: 1500, culledRatio: 0.2, depthSortMode: "mixed-ties", churnRatio: 0, churnMode: "none", bufferMode: "reused-buffer" },
  { id: "large-churn-reused", entityCount: 1500, culledRatio: 0, depthSortMode: "mixed-ties", churnRatio: 0.8, churnMode: "visibility", bufferMode: "reused-buffer" },
  { id: "large-churn-fresh", entityCount: 1500, culledRatio: 0, depthSortMode: "mixed-ties", churnRatio: 0.8, churnMode: "visibility", bufferMode: "fresh-array" },
  { id: "large-structural-churn-reused", entityCount: 1500, culledRatio: 0, depthSortMode: "mixed-ties", churnRatio: 0.2, churnMode: "structural", bufferMode: "reused-buffer" },
];

const SHAPES = ["hero", "enemy_a", "enemy_b", "pickup", "spark", "crate"] as const;
const COLORS = ["red", "green", "blue", "white"] as const;

interface FixtureContext {
  world: World<CoreComponentRegistry>;
  entities: number[];
  baseVisible: boolean[];
  baseOpacity: number[];
  baseRenderComponents: RenderComponent[];
  structuralChurnFlags: boolean[];
  structuralActiveState: boolean[];
  visibleCountSteady: number;
  visibleCountAlt: number;
}

function buildFixtureWorld(config: ScenarioConfig): FixtureContext {
  const world = new World<CoreComponentRegistry>();
  world.setResource("GameConfig", {
    worldWidth: 1280,
    worldHeight: 720,
    viewportWidth: 1280,
    viewportHeight: 720,
  });

  const camEntity = world.createEntity();
  world.addComponent(camEntity, {
    type: "Camera2D",
    x: 120,
    y: 40,
    targetX: 120,
    targetY: 40,
    zoom: 1,
    isMain: true,
  });
  world.addComponent(camEntity, {
    type: "VisualOffset",
    offsetX: 2,
    offsetY: -1,
  });

  const entities: number[] = [];
  const baseVisible: boolean[] = [];
  const baseOpacity: number[] = [];
  const baseRenderComponents: RenderComponent[] = [];
  const structuralChurnFlags: boolean[] = [];
  const structuralActiveState: boolean[] = [];
  let visibleCountSteady = 0;

  for (let i = 0; i < config.entityCount; i++) {
    const entity = world.createEntity();
    // Deterministic pseudo-scrambled visibility and culling without Math.random().
    const cullBucket = ((i * 37 + 11) % 100) / 100;
    const isCulled = cullBucket < config.culledRatio;
    const visible = !isCulled || (i % 2 === 0 ? false : true);
    const opacity = isCulled && visible ? 0 : 1;

    let depthSort = false;
    let order = 2;
    let y = ((i * 73 + 19) % 720);
    let shape: string = SHAPES[i % SHAPES.length]!;
    let color: string = COLORS[i % COLORS.length]!;

    if (config.depthSortMode === "all-flat") {
      depthSort = false;
      order = i % 5;
    } else if (config.depthSortMode === "all-depth") {
      depthSort = true;
      order = 1 + (i % 3);
    } else {
      // Mixed depthSort + frequent duplicate keys to exercise tie-breakers down to entity ID.
      depthSort = i % 2 === 0;
      order = i % 2;
      y = ((i * 29) % 12) * 30;
      shape = SHAPES[i % 2]!;
      color = COLORS[i % 2]!;
    }

    world.addComponent(entity, {
      type: "Transform",
      x: (i * 41) % 1280,
      y,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      worldX: (i * 41) % 1280,
      worldY: y,
      worldRotation: 0,
      worldScaleX: 1,
      worldScaleY: 1,
      dirty: false,
    });
    const renderComponent: RenderComponent = {
      type: "Render",
      visible,
      opacity,
      order,
      depthSort,
      rotation: 0,
      angularVelocity: 0,
      hitFlashFrames: 0,
      shape,
      color,
    };
    world.addComponent(entity, renderComponent);

    entities.push(entity);
    baseVisible.push(visible);
    baseOpacity.push(opacity);
    baseRenderComponents.push(renderComponent);
    const churnSelected = ((i * 17 + 3) % 100) / 100 >= 1 - config.churnRatio;
    structuralChurnFlags.push(churnSelected);
    structuralActiveState.push(true);
    if (visible && opacity !== 0) {
      visibleCountSteady++;
    }
  }

  let visibleCountAlt = visibleCountSteady;
  if (config.churnRatio > 0) {
    visibleCountAlt = 0;
    const keepThreshold = 1 - config.churnRatio;
    for (let i = 0; i < config.entityCount; i++) {
      const keep = ((i * 17 + 3) % 100) / 100 < keepThreshold;
      if (keep && baseVisible[i] && baseOpacity[i] !== 0) {
        visibleCountAlt++;
      }
    }
  }

  return {
    world,
    entities,
    baseVisible,
    baseOpacity,
    baseRenderComponents,
    structuralChurnFlags,
    structuralActiveState,
    visibleCountSteady,
    visibleCountAlt,
  };
}

function resolveChurnMode(config: ScenarioConfig): ChurnMode {
  if (config.churnMode) return config.churnMode;
  return config.churnRatio > 0 ? "visibility" : "none";
}

function applyChurnFrame(
  ctx: FixtureContext,
  frameIndex: number,
  churnRatio: number,
  churnMode: ChurnMode
): void {
  if (churnRatio <= 0 || churnMode === "none") return;
  const shrunk = frameIndex % 2 === 1;

  if (churnMode === "structural") {
    for (let i = 0; i < ctx.entities.length; i++) {
      if (!ctx.structuralChurnFlags[i]) continue;
      const entity = ctx.entities[i]!;
      const shouldBeActive = !shrunk;
      if (ctx.structuralActiveState[i] === shouldBeActive) continue;
      if (shouldBeActive) {
        ctx.world.addComponent(entity, ctx.baseRenderComponents[i]!);
      } else {
        ctx.world.removeComponent(entity, "Render");
      }
      ctx.structuralActiveState[i] = shouldBeActive;
    }
    return;
  }

  const keepThreshold = 1 - churnRatio;
  for (let i = 0; i < ctx.entities.length; i++) {
    const render = ctx.world.getMutableComponent(ctx.entities[i]!, "Render");
    if (!render) continue;
    if (!shrunk) {
      render.visible = ctx.baseVisible[i]!;
      render.opacity = ctx.baseOpacity[i]!;
    } else {
      const keep = ((i * 17 + 3) % 100) / 100 < keepThreshold;
      render.visible = keep ? ctx.baseVisible[i]! : false;
      render.opacity = ctx.baseOpacity[i]!;
    }
  }
}

function normalizeFiniteNumber(value: number | undefined): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function compareEntriesA1(a: RenderQueueEntry, b: RenderQueueEntry): number {
  const orderA = normalizeFiniteNumber(a.order);
  const orderB = normalizeFiniteNumber(b.order);
  if (orderA !== orderB) return orderA < orderB ? -1 : 1;
  const ga = a.depthSort === true ? 1 : 0;
  const gb = b.depthSort === true ? 1 : 0;
  if (ga !== gb) return ga - gb;
  if (ga === 1) {
    const yA = normalizeFiniteNumber(a.y);
    const yB = normalizeFiniteNumber(b.y);
    if (yA !== yB) return yA < yB ? -1 : 1;
  }
  const sa = a.shape ?? "";
  const sb = b.shape ?? "";
  if (sa !== sb) return sa < sb ? -1 : 1;
  const ca = a.color ?? "";
  const cb = b.color ?? "";
  if (ca !== cb) return ca < cb ? -1 : 1;
  return a.entity === b.entity ? 0 : a.entity < b.entity ? -1 : 1;
}

function computeStats(rawSamples: Float64Array): PercentileStats {
  const sorted = Float64Array.from(rawSamples).sort();
  const n = sorted.length;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    sum += sorted[i]!;
  }
  const percentile = (p: number): number => {
    const idx = Math.min(n - 1, Math.max(0, Math.ceil(p * n) - 1));
    return sorted[idx]!;
  };
  return {
    samples: n,
    minMs: sorted[0]!,
    p50Ms: percentile(0.5),
    meanMs: sum / n,
    p95Ms: percentile(0.95),
    p99Ms: percentile(0.99),
    maxMs: sorted[n - 1]!,
  };
}

function sampleTimed(
  warmup: number,
  samples: number,
  op: (iter: number) => void,
  beforeEach?: (iter: number) => void
): PercentileStats {
  for (let i = 0; i < warmup; i++) {
    if (beforeEach) beforeEach(i);
    op(i);
  }
  const timings = new Float64Array(samples);
  for (let i = 0; i < samples; i++) {
    if (beforeEach) beforeEach(i);
    const t0 = process.hrtime.bigint();
    op(i);
    const t1 = process.hrtime.bigint();
    timings[i] = Number(t1 - t0) / 1_000_000;
  }
  return computeStats(timings);
}

function probeQueryAndContext(world: World<CoreComponentRegistry>): RenderCameraState | null {
  const gameConfig = world.getResource<{ viewportWidth?: number; viewportHeight?: number }>("GameConfig");
  const screenConfig = world.getResource<{ width: number; height: number }>("ScreenConfig");
  const snapshot = world.getResource<{ game?: { referenceWidth?: number; referenceHeight?: number } }>("ViewportSnapshot");
  if (!(snapshot?.game?.referenceWidth && snapshot?.game?.referenceHeight)) {
    resolveViewportDimensions(gameConfig, screenConfig);
  }
  world.query("Transform", "Render");
  for (const camId of world.query("Camera2D")) {
    const cam = world.getComponent(camId, "Camera2D") as Camera2DComponent | undefined;
    if (!cam?.isMain) continue;
    const vo = world.getComponent(camId, "VisualOffset") as VisualOffsetComponent | undefined;
    return { x: cam.x, y: cam.y, zoom: cam.zoom, visualOffsetX: vo?.offsetX ?? 0, visualOffsetY: vo?.offsetY ?? 0 };
  }
  return null;
}

function runCandidatePass(
  world: World<CoreComponentRegistry>,
  mode: "filter-only" | "extract-fresh" | "extract-reused",
  reusableBuffer?: RenderQueueEntry[]
): RenderQueueEntry[] | number {
  const entities = world.query("Transform", "Render");
  const extract = mode !== "filter-only";
  const entries = !extract
    ? undefined
    : mode === "extract-reused" && reusableBuffer
      ? reusableBuffer
      : new Array<RenderQueueEntry>(entities.length);
  if (entries && mode === "extract-reused" && entries.length < entities.length) {
    entries.length = entities.length;
  }

  let writeIndex = 0;
  for (let i = 0; i < entities.length; i++) {
    const entity = entities[i]!;
    const render = world.getComponent(entity, "Render") as RenderComponent | undefined;
    const transform = world.getComponent(entity, "Transform") as TransformComponent | undefined;
    if (!render || !transform || !render.visible || render.opacity === 0) {
      continue;
    }
    if (entries) {
      const order = typeof render.order === "number" && Number.isFinite(render.order) ? render.order : 0;
      const depthSort = render.depthSort === true;
      const rawY = transform.worldY ?? transform.y;
      const y = depthSort && typeof rawY === "number" && Number.isFinite(rawY) ? rawY : 0;
      const existing = entries[writeIndex];
      if (existing) {
        existing.entity = entity; existing.render = render; existing.transform = transform;
        existing.order = order; existing.depthSort = depthSort; existing.y = y;
        existing.shape = render.shape; existing.color = render.color;
      } else {
        entries[writeIndex] = { entity, render, transform, order, depthSort, y, shape: render.shape, color: render.color };
      }
    }
    writeIndex++;
  }
  if (entries) {
    entries.length = writeIndex;
    return entries;
  }
  return writeIndex;
}

function yieldForGcEntries(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 15);
  });
}

async function measureAllocations(
  ctx: FixtureContext,
  config: ScenarioConfig,
  batchFrames: number
): Promise<AllocationProxyStats> {
  const maybeGc = (globalThis as { gc?: () => void }).gc;
  const exposeGcAvailable = typeof maybeGc === "function";
  const churnMode = resolveChurnMode(config);

  let gcCount = 0;
  let gcTotalMs = 0;
  const obs = new PerformanceObserver((list) => {
    const items = list.getEntries();
    for (let i = 0; i < items.length; i++) {
      gcCount++;
      gcTotalMs += items[i]!.duration;
    }
  });
  obs.observe({ entryTypes: ["gc"] });

  const buffer: RenderQueueEntry[] | undefined = config.bufferMode === "reused-buffer" ? [] : undefined;
  let aliasMatches = 0;

  // Pre-warm buffer & steady fixture state before heapBefore so steady scenarios
  // measure per-frame steady allocations instead of frame-0 buffer population.
  applyChurnFrame(ctx, 0, config.churnRatio, churnMode);
  buildRenderPlan(ctx.world, buffer);

  if (maybeGc) maybeGc();
  await yieldForGcEntries();
  const heapBefore = process.memoryUsage().heapUsed;

  // Reset GC counters after pre-batch collection and observer flush.
  gcCount = 0;
  gcTotalMs = 0;

  for (let i = 0; i < batchFrames; i++) {
    applyChurnFrame(ctx, i, config.churnRatio, churnMode);
    const plan = buildRenderPlan(ctx.world, buffer);
    if (buffer && plan.entries === buffer) {
      aliasMatches++;
    }
  }

  const heapImmediate = process.memoryUsage().heapUsed;
  // Wait for Node perf_hooks to flush async GC notifications from the batch
  // before running post-batch forced collection.
  await yieldForGcEntries();
  const gcCountDuringBatch = gcCount;
  const gcTotalMsDuringBatch = gcTotalMs;

  let retainedHeapDeltaBytesPerFrame: number | null = null;
  if (maybeGc) {
    maybeGc();
    await yieldForGcEntries();
    const heapAfterGc = process.memoryUsage().heapUsed;
    retainedHeapDeltaBytesPerFrame = (heapAfterGc - heapBefore) / batchFrames;
  }

  obs.disconnect();

  const uncollectedHeapDeltaBytesPerFrame =
    exposeGcAvailable && gcCountDuringBatch === 0
      ? (heapImmediate - heapBefore) / batchFrames
      : null;

  return {
    batchFrames,
    exposeGcAvailable,
    gcCount: gcCountDuringBatch,
    gcTotalMs: gcTotalMsDuringBatch,
    retainedHeapDeltaBytesPerFrame,
    uncollectedHeapDeltaBytesPerFrame,
    bufferAliasRate: buffer ? aliasMatches / batchFrames : null,
  };
}

function collectEnvironmentMetadata(): EnvironmentMetadata {
  let gitCommit = "unknown";
  try {
    gitCommit = execSync("git rev-parse --short HEAD", { encoding: "utf8" }).trim();
  } catch {
    gitCommit = "unavailable";
  }
  const cpus = os.cpus();
  const nodeEnv = process.env.NODE_ENV ?? "unset";
  const devFlag = (globalThis as { __DEV__?: boolean }).__DEV__;
  const isDev = typeof devFlag === "boolean" ? devFlag : nodeEnv !== "production";
  return {
    timestampIso: new Date().toISOString(),
    nodeVersion: process.version,
    v8Version: process.versions.v8,
    nodeEnv,
    isDev,
    platform: `${os.platform()} ${os.release()}`,
    arch: os.arch(),
    cpuModel: cpus[0]?.model ?? "unknown",
    cpuCores: cpus.length,
    totalMemoryGb: Number((os.totalmem() / (1024 ** 3)).toFixed(2)),
    exposeGc: typeof (globalThis as { gc?: () => void }).gc === "function",
    gitCommit,
  };
}

export interface BenchmarkOptions {
  warmupIterations?: number;
  sampleCount?: number;
  allocationBatchFrames?: number;
  scenarios?: readonly ScenarioConfig[];
}

export async function runRenderPlanBenchmark(options: BenchmarkOptions = {}): Promise<BenchmarkReport> {
  const warmupIterations = options.warmupIterations ?? 200;
  const sampleCount = options.sampleCount ?? 1_000;
  const allocationBatchFrames = options.allocationBatchFrames ?? 500;
  const scenarios = options.scenarios ?? DEFAULT_SCENARIOS;

  const results: ScenarioResult[] = [];

  for (const config of scenarios) {
    const ctx = buildFixtureWorld(config);
    const churnMode = resolveChurnMode(config);
    const e2eBuffer: RenderQueueEntry[] | undefined = config.bufferMode === "reused-buffer" ? [] : undefined;
    const stageExtractBuffer: RenderQueueEntry[] | undefined = config.bufferMode === "reused-buffer" ? [] : undefined;

    const endToEnd = sampleTimed(
      warmupIterations,
      sampleCount,
      () => {
        buildRenderPlan(ctx.world, e2eBuffer);
      },
      churnMode !== "none" ? (iter) => applyChurnFrame(ctx, iter, config.churnRatio, churnMode) : undefined
    );

    // Ensure steady fixture state for isolated stage probes.
    applyChurnFrame(ctx, 0, config.churnRatio, churnMode);

    const queryAndContext = sampleTimed(
      warmupIterations,
      sampleCount,
      () => {
        probeQueryAndContext(ctx.world);
      },
      churnMode === "structural" ? (iter) => applyChurnFrame(ctx, iter, config.churnRatio, churnMode) : undefined
    );

    applyChurnFrame(ctx, 0, config.churnRatio, churnMode);

    const componentReadsAndFilter = sampleTimed(warmupIterations, sampleCount, () => {
      runCandidatePass(ctx.world, "filter-only");
    });

    const extractMode = config.bufferMode === "reused-buffer" ? "extract-reused" : "extract-fresh";
    const readsFilterAndExtract = sampleTimed(warmupIterations, sampleCount, () => {
      runCandidatePass(ctx.world, extractMode, stageExtractBuffer);
    });

    const templateRaw = runCandidatePass(ctx.world, "extract-fresh") as RenderQueueEntry[];
    const unsortedTemplate = templateRaw.map((e) => ({ ...e }));
    const sortWork: RenderQueueEntry[] = new Array(unsortedTemplate.length);
    const sortOnly = sampleTimed(
      warmupIterations,
      sampleCount,
      () => {
        sortWork.sort(compareEntriesA1);
      },
      () => {
        for (let i = 0; i < unsortedTemplate.length; i++) {
          sortWork[i] = unsortedTemplate[i]!;
        }
        sortWork.length = unsortedTemplate.length;
      }
    );

    // Sanity parity verification: stage-4 comparator must match buildRenderPlan order.
    const planIds = buildRenderPlan(ctx.world).entries.map((e) => e.entity);
    const sortIds = sortWork.map((e) => e.entity);
    const parityVerified =
      planIds.length === sortIds.length && planIds.every((id, idx) => id === sortIds[idx]);

    const derivedExtractMarginalMs = Math.max(
      0,
      readsFilterAndExtract.p50Ms - componentReadsAndFilter.p50Ms
    );
    const stageSumP50Ms =
      queryAndContext.p50Ms + readsFilterAndExtract.p50Ms + sortOnly.p50Ms;

    const allocations = await measureAllocations(ctx, config, allocationBatchFrames);

    results.push({
      config,
      visibleCountSteady: ctx.visibleCountSteady,
      visibleCountAlt: ctx.visibleCountAlt,
      endToEnd,
      stages: {
        queryAndContext,
        componentReadsAndFilter,
        readsFilterAndExtract,
        derivedExtractMarginalMs,
        sortOnly,
        stageSumP50Ms,
      },
      allocations,
      parityVerified,
    });
  }

  return {
    environment: collectEnvironmentMetadata(),
    warmupIterations,
    sampleCount,
    allocationBatchFrames,
    scenarios: results,
  };
}

function fmtUs(ms: number): string {
  return `${(ms * 1000).toFixed(1)} µs`;
}

export function formatMarkdownReport(report: BenchmarkReport): string {
  const env = report.environment;
  const lines: string[] = [];
  lines.push("## buildRenderPlan Performance Baseline");
  lines.push("");
  lines.push(`- **Timestamp**: ${env.timestampIso}`);
  lines.push(`- **Git commit**: \`${env.gitCommit}\``);
  lines.push(`- **Runtime**: Node ${env.nodeVersion} (V8 ${env.v8Version})`);
  lines.push(`- **Mode**: \`NODE_ENV=${env.nodeEnv}\`, \`__DEV__=${env.isDev}\``);
  lines.push(`- **OS / Arch**: ${env.platform} (${env.arch})`);
  lines.push(`- **CPU / RAM**: ${env.cpuModel} (${env.cpuCores} cores), ${env.totalMemoryGb} GiB`);
  lines.push(`- **GC hook (\`--expose-gc\`)**: ${env.exposeGc ? "enabled" : "disabled"}`);
  lines.push(`- **Policy**: ${report.warmupIterations} warmup, ${report.sampleCount} timed samples, ${report.allocationBatchFrames} allocation-batch frames`);
  lines.push("");
  lines.push("### End-to-End & Stage Breakdown (P50 / P95 / P99)");
  lines.push("");
  lines.push("| Scenario | N (Visible) | E2E P50 | E2E P95 | E2E P99 | Query P50 | Filter P50 | Filter+Ext P50 | Sort P50 | StageSum P50 | Parity |");
  lines.push("| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :---: |");
  for (const r of report.scenarios) {
    const visLabel =
      r.visibleCountAlt === r.visibleCountSteady
        ? `${r.config.entityCount} (${r.visibleCountSteady})`
        : `${r.config.entityCount} (${r.visibleCountSteady}↔${r.visibleCountAlt})`;
    lines.push(
      `| \`${r.config.id}\` | ${visLabel} | ${fmtUs(r.endToEnd.p50Ms)} | ${fmtUs(r.endToEnd.p95Ms)} | ${fmtUs(r.endToEnd.p99Ms)} | ` +
      `${fmtUs(r.stages.queryAndContext.p50Ms)} | ${fmtUs(r.stages.componentReadsAndFilter.p50Ms)} | ` +
      `${fmtUs(r.stages.readsFilterAndExtract.p50Ms)} | ${fmtUs(r.stages.sortOnly.p50Ms)} | ` +
      `${fmtUs(r.stages.stageSumP50Ms)} | ${r.parityVerified ? "OK" : "FAIL"} |`
    );
  }
  lines.push("");
  lines.push("### Allocation & GC Proxies");
  lines.push("");
  lines.push("| Scenario | Buffer Mode | Alias Rate | Uncollected Heap Proxy (B/frame) | Retained Heap Delta (B/frame) | Batch GCs | Batch GC Time |");
  lines.push("| --- | --- | ---: | ---: | ---: | ---: | ---: |");
  for (const r of report.scenarios) {
    const a = r.allocations;
    const alias = a.bufferAliasRate === null ? "—" : `${(a.bufferAliasRate * 100).toFixed(0)}%`;
    const uncoll =
      a.uncollectedHeapDeltaBytesPerFrame === null
        ? a.exposeGcAvailable
          ? "N/A (GC ran)"
          : "N/A (no --expose-gc)"
        : `${a.uncollectedHeapDeltaBytesPerFrame.toFixed(1)} B`;
    const retained =
      a.retainedHeapDeltaBytesPerFrame === null
        ? "N/A (no --expose-gc)"
        : `${a.retainedHeapDeltaBytesPerFrame.toFixed(1)} B`;
    lines.push(
      `| \`${r.config.id}\` | \`${r.config.bufferMode}\` | ${alias} | ${uncoll} | ${retained} | ${a.gcCount} | ${a.gcTotalMs.toFixed(2)} ms |`
    );
  }
  return lines.join("\n");
}

const cliEntry = process.argv[1] ? path.basename(process.argv[1]) : "";
if (cliEntry === "renderPlanBenchmark.ts" || cliEntry === "renderPlanBenchmark.js") {
  const args = new Set(process.argv.slice(2));
  const quick = args.has("--quick");
  const json = args.has("--json");
  void (async () => {
    const report = await runRenderPlanBenchmark(
      quick
        ? { warmupIterations: 20, sampleCount: 50, allocationBatchFrames: 50 }
        : undefined
    );
    if (json) {
      process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    } else {
      process.stdout.write(`${formatMarkdownReport(report)}\n`);
    }
  })();
}
