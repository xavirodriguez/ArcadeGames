import {
  buildRenderPlan,
  sortEntitiesByRenderOrder,
  World,
  type CoreComponentRegistry,
  type Entity,
  type RenderQueueEntry,
} from "../src/index";

interface EntitySpec {
  order: number;
  depthSort?: boolean;
  y: number;
  worldY?: number;
  shape?: string;
  color?: string;
  visible?: boolean;
  opacity?: number;
}

function addRenderEntity(world: World<CoreComponentRegistry>, spec: EntitySpec): Entity {
  const entity = world.createEntity();
  world.addComponent(entity, {
    type: "Transform",
    x: 0,
    y: spec.y,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    worldX: 0,
    worldY: spec.worldY ?? spec.y,
    worldRotation: 0,
    worldScaleX: 1,
    worldScaleY: 1,
    dirty: false,
  });
  world.addComponent(entity, {
    type: "Render",
    visible: spec.visible ?? true,
    opacity: spec.opacity ?? 1,
    order: spec.order,
    depthSort: spec.depthSort,
    rotation: 0,
    angularVelocity: 0,
    hitFlashFrames: 0,
    shape: spec.shape,
    color: spec.color,
  });
  return entity;
}

function compareViaBuildRenderPlan(a: EntitySpec, b: EntitySpec): -1 | 0 | 1 {
  const world = new World<CoreComponentRegistry>();
  const entityA = addRenderEntity(world, a);
  const entityB = addRenderEntity(world, b);
  const ordered = buildRenderPlan(world).entries.map((e) => e.entity);
  if (ordered[0] === entityA && ordered[1] === entityB) return -1;
  if (ordered[0] === entityB && ordered[1] === entityA) return 1;
  return 0;
}

function permute<T>(items: readonly T[]): T[][] {
  if (items.length <= 1) return [Array.from(items)];
  const result: T[][] = [];
  for (let i = 0; i < items.length; i++) {
    const rest = [...items.slice(0, i), ...items.slice(i + 1)];
    for (const tail of permute(rest)) {
      result.push([items[i]!, ...tail]);
    }
  }
  return result;
}

describe("buildRenderPlan ordering, filtering, buffer reuse, and validity contract", () => {
  it("produces the same ordered Entity ID sequence across repeated builds from equivalent inputs", () => {
    const specs: EntitySpec[] = [
      { order: 2, depthSort: true, y: 200, shape: "a", color: "#fff" },
      { order: 2, depthSort: false, y: 0, shape: "b", color: "#000" },
      { order: 2, depthSort: true, y: 100, shape: "c", color: "#fff" },
      { order: 1, depthSort: false, y: 500, shape: "z", color: "#aaa" },
      { order: 2, depthSort: true, y: Number.NaN, shape: "d", color: "#111" },
    ];

    const results: number[][] = [];
    for (let run = 0; run < 5; run++) {
      const world = new World<CoreComponentRegistry>();
      for (const spec of specs) {
        addRenderEntity(world, spec);
      }
      results.push(buildRenderPlan(world).entries.map((e) => e.entity));
    }

    for (let run = 1; run < results.length; run++) {
      expect(results[run]).toEqual(results[0]);
    }
  });

  it("enforces Option A1 strict weak ordering on the deliberately mixed 3-entry cycle case (all 6 permutations)", () => {
    // Previously non-transitive cycle under `if (a.depthSort && b.depthSort)`:
    // A(true, 200, "a") < B(false, 0, "b") < C(true, 100, "c") < A(true, 200, "a")
    const labeledSpecs: Array<{ label: string; spec: EntitySpec }> = [
      { label: "A", spec: { order: 0, depthSort: true, y: 200, shape: "a", color: "" } },
      { label: "B", spec: { order: 0, depthSort: false, y: 0, shape: "b", color: "" } },
      { label: "C", spec: { order: 0, depthSort: true, y: 100, shape: "c", color: "" } },
    ];

    for (const perm of permute(labeledSpecs)) {
      const world = new World<CoreComponentRegistry>();
      const labelById = new Map<Entity, string>();
      const entities: Entity[] = [];
      for (const item of perm) {
        const id = addRenderEntity(world, item.spec);
        labelById.set(id, item.label);
        entities.push(id);
      }

      // Option A1: depthSort === false (B) precedes depthSort === true sorted by y (C=100, A=200).
      const planLabels = buildRenderPlan(world).entries.map((e) => labelById.get(e.entity));
      expect(planLabels).toEqual(["B", "C", "A"]);

      sortEntitiesByRenderOrder(entities, world, "Render", "Transform");
      expect(entities.map((id) => labelById.get(id))).toEqual(["B", "C", "A"]);
    }
  });

  it("satisfies antisymmetry and transitivity across mixed depthSort, order, y (including NaN), shape, and color", () => {
    // Grid covers both depthSort values, finite and NaN y values, and equal/different order/shape/color.
    const samples: EntitySpec[] = [
      { order: 0, depthSort: false, y: 200, shape: "a", color: "#000" },
      { order: 0, depthSort: false, y: 0, shape: "b", color: "#fff" },
      { order: 0, depthSort: false, y: Number.NaN, shape: "a", color: "#fff" },
      { order: 0, depthSort: true, y: 200, shape: "a", color: "#000" },
      { order: 0, depthSort: true, y: 100, shape: "c", color: "#fff" },
      { order: 0, depthSort: true, y: 0, shape: "b", color: "#000" },
      { order: 0, depthSort: true, y: Number.NaN, shape: "a", color: "#000" },
      { order: 0, depthSort: true, y: Number.NaN, shape: "b", color: "#000" },
      { order: 0, depthSort: true, y: Number.POSITIVE_INFINITY, shape: "a", color: "#000" },
      { order: 1, depthSort: false, y: -100, shape: "a", color: "#000" },
      { order: 1, depthSort: true, y: -100, shape: "a", color: "#000" },
    ];

    // Precompute key-only pairwise order using reversed creation order for entity tie-break check.
    const n = samples.length;
    const cmp: number[][] = Array.from({ length: n }, () => new Array(n).fill(0));
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (i === j) {
          cmp[i]![j] = 0;
          continue;
        }
        // Compare in fresh worlds where i is created first (smaller id) vs j created first.
        const ab = compareViaBuildRenderPlan(samples[i]!, samples[j]!);
        const ba = compareViaBuildRenderPlan(samples[j]!, samples[i]!);
        // Antisymmetry: if i precedes j when i < j AND j precedes i when j < i, keys are equal;
        // otherwise the strict ordering must invert cleanly.
        if (ab === -1 && ba === 1) {
          cmp[i]![j] = -1;
        } else if (ab === 1 && ba === -1) {
          cmp[i]![j] = 1;
        } else {
          // Only valid when every sort key is equal (entity id broke the tie in both directions).
          expect(ab).toBe(-1);
          expect(ba).toBe(-1);
          cmp[i]![j] = 0;
        }
      }
    }

    // Transitivity across every triple (i, j, k), including NaN y entries.
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        for (let k = 0; k < n; k++) {
          if (cmp[i]![j] === -1 && cmp[j]![k] === -1) {
            expect(cmp[i]![k]).toBe(-1);
          }
          if (cmp[i]![j] === 0 && cmp[j]![k] === 0) {
            expect(cmp[i]![k]).toBe(0);
          }
        }
      }
    }

    // Normalized entries must never contain NaN in order or y.
    const world = new World<CoreComponentRegistry>();
    for (const s of samples) {
      addRenderEntity(world, s);
    }
    const plan = buildRenderPlan(world);
    for (const entry of plan.entries) {
      expect(Number.isFinite(entry.order)).toBe(true);
      expect(Number.isFinite(entry.y)).toBe(true);
      expect(typeof entry.depthSort).toBe("boolean");
      if (!entry.depthSort) {
        expect(entry.y).toBe(0);
      }
    }
  });

  it("uses numeric Entity ID as the final tie-break when all preceding keys are equal", () => {
    const world = new World<CoreComponentRegistry>();
    const e1 = addRenderEntity(world, { order: 2, depthSort: true, y: 120, shape: "box", color: "#fff" });
    const e2 = addRenderEntity(world, { order: 2, depthSort: true, y: 120, shape: "box", color: "#fff" });
    const e3 = addRenderEntity(world, { order: 2, depthSort: true, y: 120, shape: "box", color: "#fff" });

    const plan = buildRenderPlan(world);
    expect(plan.entries.map((e) => e.entity)).toEqual([e1, e2, e3].sort((a, b) => a - b));
  });

  it("excludes invisible entities and entities with opacity === 0", () => {
    const world = new World<CoreComponentRegistry>();
    const visible = addRenderEntity(world, { order: 1, y: 10, shape: "visible", visible: true, opacity: 1 });
    addRenderEntity(world, { order: 1, y: 10, shape: "hidden", visible: false, opacity: 1 });
    addRenderEntity(world, { order: 1, y: 10, shape: "transparent", visible: true, opacity: 0 });
    const translucent = addRenderEntity(world, { order: 1, y: 10, shape: "translucent", visible: true, opacity: 0.25 });

    const plan = buildRenderPlan(world);
    expect(plan.entries.map((e) => e.entity)).toEqual([translucent, visible]);
  });

  it("reuses a larger entriesBuffer without retaining stale entries when visible count shrinks", () => {
    const world = new World<CoreComponentRegistry>();
    const buffer: RenderQueueEntry[] = [];

    const e1 = addRenderEntity(world, { order: 0, depthSort: true, y: 10, shape: "e1" });
    const e2 = addRenderEntity(world, { order: 0, depthSort: true, y: 20, shape: "e2" });
    const e3 = addRenderEntity(world, { order: 0, depthSort: true, y: 30, shape: "e3" });
    const e4 = addRenderEntity(world, { order: 0, depthSort: true, y: 40, shape: "e4" });

    const first = buildRenderPlan(world, buffer);
    expect(first.entries).toBe(buffer);
    expect(first.entries.map((e) => e.entity)).toEqual([e1, e2, e3, e4]);

    // Shrink visible set from 4 to 1.
    world.mutateComponent(e2, "Render", (r) => { r.visible = false; });
    world.mutateComponent(e3, "Render", (r) => { r.opacity = 0; });
    world.removeEntity(e4);

    const second = buildRenderPlan(world, buffer);
    expect(second.entries).toBe(buffer);
    expect(second.entries).toHaveLength(1);
    expect(second.entries.map((e) => e.entity)).toEqual([e1]);
  });

  it("reflects ECS mutations between consecutive builds (visibility, opacity, ordering keys, transform Y)", () => {
    const world = new World<CoreComponentRegistry>();
    const buffer: RenderQueueEntry[] = [];

    const a = addRenderEntity(world, { order: 1, depthSort: true, y: 200, shape: "a", color: "#000" });
    const b = addRenderEntity(world, { order: 1, depthSort: true, y: 100, shape: "b", color: "#000" });
    const c = addRenderEntity(world, { order: 2, depthSort: false, y: 0, shape: "c", color: "#000", visible: false });

    // Frame 1: b (y=100) before a (y=200); c hidden.
    expect(buildRenderPlan(world, buffer).entries.map((e) => e.entity)).toEqual([b, a]);

    // Frame 2: swap transform worldY -> a (50) before b (300); show c at order 1 (depthSort=false precedes depthSort=true).
    world.mutateComponent(a, "Transform", (t) => { t.y = 50; t.worldY = 50; });
    world.mutateComponent(b, "Transform", (t) => { t.y = 300; t.worldY = 300; });
    world.mutateComponent(c, "Render", (r) => { r.visible = true; r.order = 1; });
    expect(buildRenderPlan(world, buffer).entries.map((e) => e.entity)).toEqual([c, a, b]);

    // Frame 3: fade b to opacity 0; flip c to depthSort=true at y=500 -> a (50) before c (500).
    world.mutateComponent(b, "Render", (r) => { r.opacity = 0; });
    world.mutateComponent(c, "Render", (r) => { r.depthSort = true; });
    world.mutateComponent(c, "Transform", (t) => { t.y = 500; t.worldY = 500; });
    expect(buildRenderPlan(world, buffer).entries.map((e) => e.entity)).toEqual([a, c]);

    // Frame 4: tie order/depthSort/y on a and c, break by color then shape.
    world.mutateComponent(c, "Transform", (t) => { t.y = 50; t.worldY = 50; });
    world.mutateComponent(a, "Render", (r) => { r.shape = "same"; r.color = "#fff"; });
    world.mutateComponent(c, "Render", (r) => { r.shape = "same"; r.color = "#000"; });
    expect(buildRenderPlan(world, buffer).entries.map((e) => e.entity)).toEqual([c, a]);
  });
});
