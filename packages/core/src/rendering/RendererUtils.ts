import { Renderer, RenderContext } from "./Renderer";
import { ComponentRegistry } from "../ecs/Component";
import { Entity } from "../ecs/Entity";
import { World } from "../ecs/World";
import {
  RenderComponent,
  TransformComponent,
  Camera2DComponent,
  VisualOffsetComponent,
} from "../ecs/CoreComponents";

/**
 * Callback function for registering renderer elements.
 * @public
 */
export type RendererRegistrationCallback<TReg extends ComponentRegistry = ComponentRegistry, TContext = unknown> =
  (renderer: Renderer<TReg, TContext>) => void;

/**
 * Configuration for registration callbacks across different rendering pipelines.
 * @public
 */
export interface RendererRegistrationConfig<TReg extends ComponentRegistry = ComponentRegistry> {
  canvas?: (renderer: Renderer<TReg, CanvasRenderingContext2D>) => void;
  skia?: (renderer: Renderer<TReg, unknown>) => void;
}

/**
 * Utility functions for managing different rendering implementations.
 * @public
 */
export class RendererUtils {
  /**
   * Registra assets, formas y efectos basándose en el tipo de renderizador activo.
   * Elimina la necesidad de hacer branching (if/else) y casteo manual (as any)
   * en las clases de los juegos.
   */
  public static registerAssets<T extends ComponentRegistry>(
    renderer: Renderer<T, unknown>,
    config: RendererRegistrationConfig<T>
  ): void {
    const rendererType = (renderer as { type?: string }).type;

    if (rendererType === "canvas" && config.canvas) {
      config.canvas(renderer);
    } else if (rendererType === "skia" && config.skia) {
      config.skia(renderer);
    } else if (!rendererType) {
      console.warn("[RendererUtils] No se pudo determinar el tipo de renderizador (missing 'type' property).");
    }
  }
}

/**
 * Narrows a generic registry lookup to the core VisualOffset component without
 * relying on an unchecked cast in renderer implementations.
 * @public
 */
export function isVisualOffsetComponent(value: unknown): value is VisualOffsetComponent {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    value.type === "VisualOffset" &&
    "offsetX" in value &&
    typeof value.offsetX === "number" &&
    "offsetY" in value &&
    typeof value.offsetY === "number"
  );
}

/**
 * Returns true when a runtime value satisfies the renderer drawer contract
 * (`{ draw(): void }`).
 *
 * Registration APIs are typed, but `as never`/`as any` casts at call sites can
 * smuggle bare functions into the drawer maps. Validating at the registration
 * and draw boundaries keeps that mismatch from surfacing as a per-frame
 * `drawer.draw is not a function` crash.
 * @public
 */
export function hasDrawMethod(drawer: unknown): boolean {
  return typeof (drawer as { draw?: unknown } | null | undefined)?.draw === "function";
}

/**
 * Resolves logical viewport dimensions in this order: explicit GameConfig viewport,
 * current ScreenConfig dimensions, then stable 800x600 defaults. World bounds
 * are never treated as viewport dimensions.
 * @public
 */
export function resolveViewportDimensions(
  gameConfig?: { worldWidth?: number; worldHeight?: number; viewportWidth?: number; viewportHeight?: number },
  screenConfig?: { width?: number; height?: number }
): { viewportWidth: number; viewportHeight: number } {
  const configuredWidth = gameConfig?.viewportWidth;
  const configuredHeight = gameConfig?.viewportHeight;
  const screenWidth = screenConfig?.width;
  const screenHeight = screenConfig?.height;
  const viewportWidth =
    typeof configuredWidth === "number" && Number.isFinite(configuredWidth) && configuredWidth > 0
      ? configuredWidth
      : typeof screenWidth === "number" && Number.isFinite(screenWidth) && screenWidth > 0
        ? screenWidth
        : 800;
  const viewportHeight =
    typeof configuredHeight === "number" && Number.isFinite(configuredHeight) && configuredHeight > 0
      ? configuredHeight
      : typeof screenHeight === "number" && Number.isFinite(screenHeight) && screenHeight > 0
        ? screenHeight
        : 600;
  return { viewportWidth, viewportHeight };
}

/**
 * Pre-extracted, sorted entry used by both Canvas and Skia backends.
 * Fields needed for the deterministic comparator are normalized and cached so
 * the sort comparator never calls `getComponent`.
 *
 * Mutability / temporal validity:
 * - When `entriesBuffer` is passed to {@link buildRenderPlan}, entry objects
 *   are overwritten **in place** on subsequent calls. Do not retain
 *   `RenderQueueEntry` references across frames when reusing a buffer.
 * - `render` and `transform` are live references to ECS components, not deep
 *   copies or snapshots.
 *
 * @public
 */
export interface RenderQueueEntry {
  entity: Entity;
  render: RenderComponent;
  transform: TransformComponent;
  /** Normalized finite render order (`0` if missing or non-finite). */
  order: number;
  /** Strict boolean (`render.depthSort === true`). */
  depthSort: boolean;
  /** Normalized finite Y when `depthSort === true`, otherwise `0`. */
  y: number;
  shape?: string;
  color?: string;
}

/**
 * Resolved main-camera state. Camera origin and VisualOffset use world-space
 * units; zoom is a positive, dimensionless magnification.
 * @public
 */
export interface RenderCameraState {
  /** Top-left X origin of the camera viewport in world units. */
  x: number;
  /** Top-left Y origin of the camera viewport in world units. */
  y: number;
  /** Positive camera magnification. */
  zoom: number;
  /** Camera displacement in world units, applied before zoom. */
  visualOffsetX: number;
  /** Camera displacement in world units, applied before zoom. */
  visualOffsetY: number;
}

/**
 * Render plan produced by {@link buildRenderPlan}.
 * Backends consume `entries` (already filtered + sorted) and `mainCamera`.
 *
 * Temporal validity and mutability:
 * - A returned `RenderPlan` is valid only for the **current frame / immediate
 *   render pass** before the next ECS mutation or {@link buildRenderPlan} call.
 * - When `entriesBuffer` is provided, `plan.entries` **aliases** that exact
 *   array and its `RenderQueueEntry` objects are reused and mutated in place on
 *   the next call with the same buffer (trimmed via `entries.length = writeIndex`).
 * - Even when `entriesBuffer` is omitted, `entry.render` and `entry.transform`
 *   remain live references to the underlying ECS components (no deep immutability
 *   or snapshot isolation is guaranteed). Callers that need frame-independent
 *   scalar values should use `extractVisualRenderSnapshot`.
 * - Callers may safely read `entries[0..entries.length - 1]`, `mainCamera`,
 *   `viewportWidth`, and `viewportHeight` synchronously during the render pass.
 *
 * @public
 */
export interface RenderPlan {
  /** Visible entities sorted with the deterministic strict-weak-ordering comparator. */
  entries: RenderQueueEntry[];
  /** Main camera state, or null when no main camera is present. */
  mainCamera: RenderCameraState | null;
  /** Resolved logical viewport width. */
  viewportWidth: number;
  /** Resolved logical viewport height. */
  viewportHeight: number;
}

function normalizeFiniteNumber(value: number | undefined): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function compareString(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

/**
 * Strict-weak-ordering comparator derived from a pure lexicographic key tuple
 * (Option A1: non-depth-sorted entries precede depth-sorted entries within the
 * same `order`):
 *
 *   1. order             (ascending finite number; non-finite -> 0)
 *   2. depthSort group   (false -> 0 before true -> 1)
 *   3. y                 (ascending finite number when depthSort === true; 0 otherwise)
 *   4. shape             (UTF-16 ascending; "" for missing)
 *   5. color             (UTF-16 ascending; "" for missing)
 *   6. entity            (ascending numeric tie-break)
 *
 * Because every clause depends solely on each entry's normalized key tuple,
 * irreflexivity, antisymmetry, and transitivity hold for all combinations
 * including mixed `depthSort` values and `NaN`/non-finite inputs.
 */
function compareNormalizedRenderKeys(
  orderA: number,
  depthSortA: boolean,
  yA: number,
  shapeA: string,
  colorA: string,
  entityA: Entity,
  orderB: number,
  depthSortB: boolean,
  yB: number,
  shapeB: string,
  colorB: string,
  entityB: Entity
): number {
  if (orderA !== orderB) {
    return orderA < orderB ? -1 : 1;
  }
  const groupA = depthSortA ? 1 : 0;
  const groupB = depthSortB ? 1 : 0;
  if (groupA !== groupB) {
    return groupA - groupB;
  }
  if (depthSortA && yA !== yB) {
    return yA < yB ? -1 : 1;
  }
  const shapeCmp = compareString(shapeA, shapeB);
  if (shapeCmp !== 0) {
    return shapeCmp;
  }
  const colorCmp = compareString(colorA, colorB);
  if (colorCmp !== 0) {
    return colorCmp;
  }
  if (entityA === entityB) {
    return 0;
  }
  return entityA < entityB ? -1 : 1;
}

/**
 * Sorts entities in-place using the shared deterministic strict-weak-ordering
 * comparator (Option A1: `depthSort: false` before `depthSort: true` within
 * the same `order`):
 *
 *   1. render.order          (ascending finite number; non-finite -> 0)
 *   2. depthSort group       (false before true)
 *   3. depthSort Y           (ascending finite number when depthSort === true)
 *   4. render.shape          (alphabetical, empty string for missing)
 *   5. render.color          (alphabetical, empty string for missing)
 *   6. entity id             (strict numeric tie-break)
 *
 * Prefer {@link buildRenderPlan} for new code; this function remains for
 * callers that already hold a plain Entity[] (e.g. tests).
 *
 * @public
 */
export function sortEntitiesByRenderOrder<TRegistry extends ComponentRegistry>(
  sortedEntities: Entity[],
  world: World<TRegistry>,
  renderType: Extract<keyof TRegistry, string>,
  transformType: Extract<keyof TRegistry, string>
): void {
  sortedEntities.sort((a, b) => {
    const renderA = world.getComponent(a, renderType) as RenderComponent | undefined;
    const renderB = world.getComponent(b, renderType) as RenderComponent | undefined;

    const orderA = normalizeFiniteNumber(renderA?.order);
    const orderB = normalizeFiniteNumber(renderB?.order);

    const depthSortA = renderA?.depthSort === true;
    const depthSortB = renderB?.depthSort === true;

    const transformA = depthSortA ? (world.getComponent(a, transformType) as TransformComponent | undefined) : undefined;
    const transformB = depthSortB ? (world.getComponent(b, transformType) as TransformComponent | undefined) : undefined;
    const yA = depthSortA ? normalizeFiniteNumber(transformA ? (transformA.worldY ?? transformA.y) : 0) : 0;
    const yB = depthSortB ? normalizeFiniteNumber(transformB ? (transformB.worldY ?? transformB.y) : 0) : 0;

    return compareNormalizedRenderKeys(
      orderA,
      depthSortA,
      yA,
      renderA?.shape ?? "",
      renderA?.color ?? "",
      a,
      orderB,
      depthSortB,
      yB,
      renderB?.shape ?? "",
      renderB?.color ?? "",
      b
    );
  });
}

/**
 * Comparator used by {@link buildRenderPlan} on pre-extracted normalized entries
 * (zero `getComponent` calls during sort).
 */
function compareRenderQueueEntries(a: RenderQueueEntry, b: RenderQueueEntry): number {
  const depthSortA = a.depthSort === true;
  const depthSortB = b.depthSort === true;
  return compareNormalizedRenderKeys(
    normalizeFiniteNumber(a.order),
    depthSortA,
    depthSortA ? normalizeFiniteNumber(a.y) : 0,
    a.shape ?? "",
    a.color ?? "",
    a.entity,
    normalizeFiniteNumber(b.order),
    depthSortB,
    depthSortB ? normalizeFiniteNumber(b.y) : 0,
    b.shape ?? "",
    b.color ?? "",
    b.entity
  );
}

/**
 * Builds a deterministic render plan from the current world state.
 *
 * Responsibilities:
 * - Resolve viewport dimensions from GameConfig and ScreenConfig
 * - Query Transform+Render entities
 * - Filter out invisible / zero-opacity entities
 * - Pre-extract and normalize sort keys into {@link RenderQueueEntry}
 * - Sort with the strict-weak-ordering comparator (Option A1)
 * - Resolve the main Camera2D (+ VisualOffset) if present
 *
 * Not included (backend-specific):
 * - Letterboxing / DPR / surface clear
 * - Background effects
 * - Actual drawing / shape drawers
 * - Scene transitions
 *
 * Temporal validity and mutability:
 * - When `entriesBuffer` is provided, the returned `plan.entries` aliases that
 *   array, grows it as needed, mutates existing entry objects in place, and
 *   trims it via `entries.length = writeIndex`. Do NOT retain `plan` or its
 *   `RenderQueueEntry` elements across calls that reuse the same buffer.
 * - `entry.render` and `entry.transform` are live ECS component references;
 *   neither `entriesBuffer` reuse nor fresh array allocation provides deep
 *   immutability or snapshot isolation.
 * - Callers may safely read `plan.entries[0..plan.entries.length - 1]`,
 *   `plan.mainCamera`, `plan.viewportWidth`, and `plan.viewportHeight` for the
 *   current render pass.
 *
 * @param world - ECS world to plan for
 * @param entriesBuffer - Optional reusable array to avoid per-frame allocation
 *   (CanvasRenderer pattern). When provided it is reused in place and trimmed
 *   to the visible entity count via `length`.
 * @public
 */
export function buildRenderPlan<TRegistry extends ComponentRegistry>(
  world: World<TRegistry>,
  entriesBuffer?: RenderQueueEntry[]
): RenderPlan {
  const transformType = "Transform" as Extract<keyof TRegistry, string>;
  const renderType = "Render" as Extract<keyof TRegistry, string>;
  const cameraType = "Camera2D" as Extract<keyof TRegistry, string>;
  const visualOffsetType = "VisualOffset" as Extract<keyof TRegistry, string>;

  const gameConfig = world.getResource<{
    worldWidth?: number;
    worldHeight?: number;
    viewportWidth?: number;
    viewportHeight?: number;
  }>("GameConfig");
  const screenConfig = world.getResource<{ width: number; height: number }>("ScreenConfig");
  // Prefer the unified ViewportSnapshot (presentation scope) when available.
  const viewportSnapshot = world.getResource<{
    game?: { referenceWidth?: number; referenceHeight?: number };
  }>("ViewportSnapshot");
  const snapshotDims =
    viewportSnapshot?.game?.referenceWidth && viewportSnapshot?.game?.referenceHeight
      ? { viewportWidth: viewportSnapshot.game.referenceWidth, viewportHeight: viewportSnapshot.game.referenceHeight }
      : undefined;
  const { viewportWidth, viewportHeight } = snapshotDims
    ? snapshotDims
    : resolveViewportDimensions(gameConfig, screenConfig);

  const entities = world.query(transformType, renderType);

  // Reuse or allocate the entries buffer
  let entries: RenderQueueEntry[];
  if (entriesBuffer) {
    entries = entriesBuffer;
    if (entries.length < entities.length) {
      // Grow without discarding existing slots
      entries.length = entities.length;
    }
  } else {
    entries = new Array(entities.length);
  }

  let writeIndex = 0;
  for (let i = 0; i < entities.length; i++) {
    const entity = entities[i];
    const render = world.getComponent(entity, renderType) as RenderComponent | undefined;
    const transform = world.getComponent(entity, transformType) as TransformComponent | undefined;

    // Filter invisible / fully transparent early so they never enter the queue
    if (!render || !transform || !render.visible || render.opacity === 0) {
      continue;
    }

    const order = normalizeFiniteNumber(render.order);
    const depthSort = render.depthSort === true;
    const rawY = transform.worldY ?? transform.y;
    const y = depthSort ? normalizeFiniteNumber(rawY) : 0;
    const shape = render.shape;
    const color = render.color;

    let entry = entries[writeIndex];
    if (!entry) {
      entry = { entity, render, transform, order, depthSort, y, shape, color };
      entries[writeIndex] = entry;
    } else {
      entry.entity = entity;
      entry.render = render;
      entry.transform = transform;
      entry.order = order;
      entry.depthSort = depthSort;
      entry.y = y;
      entry.shape = shape;
      entry.color = color;
    }
    writeIndex++;
  }

  // Trim to the number of visible entities
  entries.length = writeIndex;

  // Deterministic sort on pre-extracted keys
  entries.sort(compareRenderQueueEntries);

  // Resolve main camera
  let mainCamera: RenderCameraState | null = null;
  const cameras = world.query(cameraType);
  for (let i = 0; i < cameras.length; i++) {
    const cam = world.getComponent(cameras[i], cameraType) as Camera2DComponent | undefined;
    if (cam?.isMain) {
      let visualOffsetX = 0;
      let visualOffsetY = 0;
      const visualOffset = world.getComponent(cameras[i], visualOffsetType) as VisualOffsetComponent | undefined;
      if (visualOffset) {
        visualOffsetX = visualOffset.offsetX;
        visualOffsetY = visualOffset.offsetY;
      }
      mainCamera = {
        x: cam.x,
        y: cam.y,
        zoom: cam.zoom,
        visualOffsetX,
        visualOffsetY,
      };
      break;
    }
  }

  return {
    entries,
    mainCamera,
    viewportWidth,
    viewportHeight,
  };
}

/**
 * Logs an invalid drawer warning once per `(kind, name)` pair with a stack trace.
 * @public
 */
export function warnInvalidDrawerOnce(
  warnedKeys: Set<string>,
  rendererLabel: string,
  kind: string,
  name: string,
  drawer: unknown
): void {
  const key = `${kind}:${name}`;
  if (warnedKeys.has(key)) return;
  warnedKeys.add(key);
  console.error(
    `[${rendererLabel}] Invalid ${kind} drawer "${name}": expected an object with a draw() method.`,
    drawer
  );
  if (typeof console.trace === "function") {
    console.trace();
  }
}

/**
 * Validates and registers a shape/effect drawer into `target` map, warning once on invalid values.
 * @public
 */
export function registerValidatedDrawer<TDrawer>(
  target: Map<string, TDrawer>,
  warnedKeys: Set<string>,
  rendererLabel: string,
  kind: string,
  name: string,
  drawer: TDrawer
): void {
  if (!hasDrawMethod(drawer)) {
    warnInvalidDrawerOnce(warnedKeys, rendererLabel, kind, name, drawer);
    return;
  }
  target.set(name, drawer);
}

/**
 * Executes every registered effect drawer in `effects`, skipping and warning once on invalid entries.
 * @public
 */
export function executeEffectPass<TContext, TRegistry extends ComponentRegistry>(
  effects: ReadonlyMap<string, { draw: (ctx: TContext, world: World<TRegistry>) => void }>,
  ctx: TContext,
  world: World<TRegistry>,
  warnedKeys: Set<string>,
  rendererLabel: string,
  kind: string
): void {
  for (const [name, drawer] of effects) {
    if (!hasDrawMethod(drawer)) {
      warnInvalidDrawerOnce(warnedKeys, rendererLabel, kind, name, drawer);
      continue;
    }
    drawer.draw(ctx, world);
  }
}
