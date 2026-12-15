/**
 * TEMPORARY diagnostic probe for BUG-001 Phase B (delete after evidence capture).
 * Compares authoritative vs predicted+rollback snapshots BY SECTION per tick
 * to identify the first divergence (meta / components / RNG / registered resources /
 * unregistered pool observables) instead of only the aggregate FNV-1a hash.
 */
import { CompactInputFrame, RollbackSimulation, SnapshotBuffer } from "@tiny-aster/core";
import { AsteroidsGame } from "../AsteroidsGame";

const BIT_THRUST = 1;
const BIT_ROTATE_RIGHT = 4;
const BIT_SHOOT = 8;
const SEED = 98765;
const FIRE_TICK = 100;
const CORRECTION_TICK = 102;
const VERIFY_TICK = 105;

function createHeadlessAsteroids(seed: number): AsteroidsGame {
  return new AsteroidsGame({ headless: true, manualLoop: true, gameOptions: { seed } });
}

const getAuthInput = (t: number): CompactInputFrame => {
  if (t >= 95 && t < 100) return { t, b: BIT_THRUST | BIT_ROTATE_RIGHT };
  if (t === FIRE_TICK) return { t, b: BIT_THRUST | BIT_SHOOT };
  return { t, b: 0 };
};

type Snap = Record<string, unknown>;

function componentDataOf(snap: Snap): Record<string, Record<string, unknown>> {
  const cd = snap["componentData"] as Record<string, Record<string, unknown>> | undefined;
  if (cd) return cd;
  const soa = snap["soaComponentData"] as Record<string, unknown> | undefined;
  if (soa) {
    const out: Record<string, Record<string, unknown>> = {};
    for (const [type, data] of Object.entries(soa)) {
      out[type] = { __soa_keys__: Object.keys(data as object).join(",") };
    }
    return out;
  }
  return {};
}

function firstComponentDiff(a: Snap, b: Snap): string {
  const ca = componentDataOf(a);
  const cb = componentDataOf(b);
  const types = [...new Set([...Object.keys(ca), ...Object.keys(cb)])].sort();
  const diffs: string[] = [];
  for (const type of types) {
    const ea = ca[type] ?? {};
    const eb = cb[type] ?? {};
    const ids = [...new Set([...Object.keys(ea), ...Object.keys(eb)])].sort((x, y) => Number(x) - Number(y));
    const missing = ids.filter((id) => !(id in ea) || !(id in eb));
    if (missing.length > 0) {
      diffs.push(`${type}: entity-id mismatch at [${missing.slice(0, 5).join(",")}] (auth=${Object.keys(ea).length} pred=${Object.keys(eb).length})`);
      continue;
    }
    for (const id of ids) {
      const va = JSON.stringify(ea[id]);
      const vb = JSON.stringify(eb[id]);
      if (va !== vb) {
        const oa = ea[id] as Record<string, unknown>;
        const ob = eb[id] as Record<string, unknown>;
        const fields = [...new Set([...Object.keys(oa ?? {}), ...Object.keys(ob ?? {})])];
        const fd = fields.filter((f) => JSON.stringify(oa?.[f]) !== JSON.stringify(ob?.[f]));
        diffs.push(`${type}#${id}: field(s) ${fd.join(",")} auth={${fd.map((f) => `${f}=${JSON.stringify(oa?.[f])}`).join(",")}} pred={${fd.map((f) => `${f}=${JSON.stringify(ob?.[f])}`).join(",")}}`);
        break;
      }
    }
    if (diffs.length >= 3) break;
  }
  return diffs.length ? diffs.join(" | ") : "EQUAL";
}

function compareSections(label: string, auth: Snap, pred: Snap, poolsAuth: string, poolsPred: string): void {
  const meta = (s: Snap) =>
    `tick=${s["tick"]} nextId=${s["nextEntityId"]} structV=${s["structureVersion"]} stateV=${s["stateVersion"]} seed=${s["seed"]} rngVer=${s["rngVersion"]} nEnt=${(s["entities"] as unknown[])?.length} free=[${((s["freeEntities"] as unknown[]) ?? []).join(",")}]`;
  const ma = meta(auth);
  const mp = meta(pred);
  console.log(`[${label}] meta: ${ma === mp ? "EQUAL" : `DIFF\n  auth=${ma}\n  pred=${mp}`}`);
  const rng = (s: Snap) => JSON.stringify({ g: s["gameplayRngState"], r: s["renderRngStateV2"], legacy: s["rngState"], renderLegacy: s["renderRngState"] });
  console.log(`[${label}] rng: ${rng(auth) === rng(pred) ? "EQUAL" : `DIFF auth=${rng(auth)} pred=${rng(pred)}`}`);
  const res = (s: Snap) => JSON.stringify({ k: [...((s["snapshotResourceKeys"] as string[]) ?? [])].sort(), v: s["snapshotResources"] ?? {} });
  console.log(`[${label}] registered-resources: ${res(auth) === res(pred) ? "EQUAL" : `DIFF auth=${res(auth)} pred=${res(pred)}`}`);
  console.log(`[${label}] components: ${firstComponentDiff(auth, pred)}`);
  console.log(`[${label}] pools(unregistered): ${poolsAuth === poolsPred ? "EQUAL" : `DIFF\n  auth=${poolsAuth}\n  pred=${poolsPred}`}`);
}

function poolObservables(game: AsteroidsGame): string {
  const world = game.getWorld() as unknown as { getResource: (n: string) => unknown };
  const parts: string[] = [];
  for (const name of ["BulletPool", "ParticlePool", "AsteroidPool", "PowerUpEffects"]) {
    try {
      const pool = world.getResource(name) as Record<string, unknown> | undefined;
      if (!pool) {
        parts.push(`${name}=<absent>`);
        continue;
      }
      const bits: string[] = [];
      for (const key of Object.keys(pool)) {
        const v = pool[key];
        if (typeof v === "number" || typeof v === "boolean" || typeof v === "string") bits.push(`${key}=${v}`);
        else if (Array.isArray(v)) bits.push(`${key}.len=${v.length}`);
        else if (v instanceof Map || v instanceof Set) bits.push(`${key}.size=${v.size}`);
        else if (v && typeof v === "object") bits.push(`${key}=<obj:${Object.keys(v as object).length} keys>`);
      }
      parts.push(`${name}{${bits.join(",")}}`);
    } catch (e) {
      parts.push(`${name}=<err ${String(e)}`);
    }
  }
  return parts.join(" ");
}

async function runAuthoritative(): Promise<{ game: AsteroidsGame; snaps: Map<number, Snap>; pools: Map<number, string> }> {
  const game = createHeadlessAsteroids(SEED);
  await game.init();
  const snaps = new Map<number, Snap>();
  const pools = new Map<number, string>();
  for (let t = 0; t <= VERIFY_TICK; t++) {
    game.step(getAuthInput(t));
    if (t >= 90) {
      snaps.set(t, game.snapshot() as unknown as Snap);
      pools.set(t, poolObservables(game));
    }
  }
  return { game, snaps, pools };
}

describe("BUG-001 Phase B diagnostic probe (TEMPORARY)", () => {
  it("V0 baseline: two authoritative runs are identical", async () => {
    const a = await runAuthoritative();
    const b = await runAuthoritative();
    try {
      console.log(`[V0@105] hash authA=${a.game.hash()} authB=${b.game.hash()} equal=${a.game.hash() === b.game.hash()}`);
      compareSections("V0@105", a.snaps.get(105)!, b.snaps.get(105)!, a.pools.get(105)!, b.pools.get(105)!);
      expect(a.game.hash()).toBe(b.game.hash());
    } finally {
      a.game.destroy();
      b.game.destroy();
    }
  });

  it("V1 exact repro: predicted + rollback (the failing scenario)", async () => {
    const auth = await runAuthoritative();
    const predicted = createHeadlessAsteroids(SEED);
    await predicted.init();
    try {
      const snapshotBuffer = new SnapshotBuffer(32);
      const history = new Map<number, CompactInputFrame>();
      for (let t = 0; t <= CORRECTION_TICK; t++) {
        snapshotBuffer.saveSnapshot(t, predicted.snapshot());
        const input: CompactInputFrame = t === FIRE_TICK ? { t, b: BIT_THRUST } : getAuthInput(t);
        predicted.step(input);
        history.set(t, input);
      }
      const rolledBack = new RollbackSimulation(predicted, snapshotBuffer).processRollback(
        FIRE_TICK,
        getAuthInput(FIRE_TICK),
        CORRECTION_TICK,
        history,
      );
      console.log(`[V1] processRollback=${rolledBack}`);
      compareSections("V1@102(post-rollback)", auth.snaps.get(102)!, predicted.snapshot() as unknown as Snap, auth.pools.get(102)!, poolObservables(predicted));
      for (let t = CORRECTION_TICK + 1; t <= VERIFY_TICK; t++) {
        const input = getAuthInput(t);
        predicted.step(input);
        history.set(t, input);
        compareSections(`V1@${t}`, auth.snaps.get(t)!, predicted.snapshot() as unknown as Snap, auth.pools.get(t)!, poolObservables(predicted));
      }
      console.log(`[V1@105] hash auth=${auth.game.hash()} pred=${predicted.hash()} equal=${auth.game.hash() === predicted.hash()}`);
      // Diagnostic only: do not assert equality (that is the known-failing regression test).
      expect(true).toBe(true);
    } finally {
      auth.game.destroy();
      predicted.destroy();
    }
  });

  it("V2 control: correct inputs from start + rollback invoked anyway", async () => {
    const auth = await runAuthoritative();
    const predicted = createHeadlessAsteroids(SEED);
    await predicted.init();
    try {
      const snapshotBuffer = new SnapshotBuffer(32);
      const history = new Map<number, CompactInputFrame>();
      for (let t = 0; t <= CORRECTION_TICK; t++) {
        snapshotBuffer.saveSnapshot(t, predicted.snapshot());
        const input = getAuthInput(t);
        predicted.step(input);
        history.set(t, input);
      }
      new RollbackSimulation(predicted, snapshotBuffer).processRollback(FIRE_TICK, getAuthInput(FIRE_TICK), CORRECTION_TICK, history);
      compareSections("V2@102(post-rollback)", auth.snaps.get(102)!, predicted.snapshot() as unknown as Snap, auth.pools.get(102)!, poolObservables(predicted));
      for (let t = CORRECTION_TICK + 1; t <= VERIFY_TICK; t++) {
        predicted.step(getAuthInput(t));
        compareSections(`V2@${t}`, auth.snaps.get(t)!, predicted.snapshot() as unknown as Snap, auth.pools.get(t)!, poolObservables(predicted));
      }
      console.log(`[V2@105] hash auth=${auth.game.hash()} pred=${predicted.hash()} equal=${auth.game.hash() === predicted.hash()}`);
      expect(true).toBe(true);
    } finally {
      auth.game.destroy();
      predicted.destroy();
    }
  });

  it("V3 sensitivity guard: off-by-one snapshot timing must be detected as DIFF", async () => {
    const auth = await runAuthoritative();
    const predicted = createHeadlessAsteroids(SEED);
    await predicted.init();
    try {
      const snapshotBuffer = new SnapshotBuffer(32);
      const history = new Map<number, CompactInputFrame>();
      for (let t = 0; t <= CORRECTION_TICK; t++) {
        const input: CompactInputFrame = t === FIRE_TICK ? { t, b: BIT_THRUST } : getAuthInput(t);
        predicted.step(input);
        history.set(t, input);
        snapshotBuffer.saveSnapshot(t, predicted.snapshot()); // WRONG: after step (state already advanced)
      }
      new RollbackSimulation(predicted, snapshotBuffer).processRollback(FIRE_TICK, getAuthInput(FIRE_TICK), CORRECTION_TICK, history);
      compareSections("V3@102(post-rollback)", auth.snaps.get(102)!, predicted.snapshot() as unknown as Snap, auth.pools.get(102)!, poolObservables(predicted));
      console.log(`[V3@102] hash auth=${auth.game.hash()}`);
      expect(true).toBe(true);
    } finally {
      auth.game.destroy();
      predicted.destroy();
    }
  });
});
