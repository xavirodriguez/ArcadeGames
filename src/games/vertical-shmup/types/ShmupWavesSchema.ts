import { z } from "zod";
import { SeededRandom } from "@arcadekernel/core";

/** World resource holding the validated Stage 1 wave table for the active run. */
export const SHMUP_WAVES_RESOURCE = "ShmupStage1Waves";

/** Formation `kind` values map to `EntityFactory.createEnemy` behavior kinds. */
export const ShmupWaveKindSchema = z.enum(["straight", "sine", "arc", "armored", "spinner", "kamikaze", "turret"]);
export const ShmupWaveArchetypeSchema = z.enum(["scout", "interceptor", "armored", "support"]);

export const ShmupWaveFormationSchema = z.object({
  id: z.string().min(1),
  section: z.enum(["A", "B", "C"]),
  /** Fixed tick inside the section at which the formation fires (director reads `sectionTick`). */
  tick: z.number().int().nonnegative(),
  archetype: ShmupWaveArchetypeSchema,
  kind: ShmupWaveKindSchema,
  count: z.number().int().min(1).max(12),
  /** Leading slots of the formation are authored power carriers; each drops +1P on death. */
  carrierCount: z.number().int().nonnegative().default(0)
});

const SECTION_ORDER: Record<"A" | "B" | "C", number> = { A: 0, B: 1, C: 2 };

export const ShmupStage1WavesSchema = z
  .object({
    stageId: z.string().min(1),
    formations: z.array(ShmupWaveFormationSchema).min(12).max(16),
    midBoss: z.object({
      id: z.string().min(1),
      section: z.literal("B"),
      /** Scheduled tick inside section B (bundled Stage 1: tick 180 of the 240-tick budget). */
      tick: z.number().int().nonnegative(),
      /** Mid-boss health, locked to the slice range 300-400. */
      hp: z.number().int().min(300).max(400),
      /** The mid-boss runs exactly two boss patterns (ST-093A/AC-03). */
      patternCount: z.literal(2)
    })
  })
  .superRefine((waves, ctx) => {
    const ids = new Set<string>();
    for (const formation of waves.formations) {
      if (ids.has(formation.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate wave formation id "${formation.id}"`,
          path: ["formations"]
        });
      }
      ids.add(formation.id);
      if (formation.carrierCount > formation.count) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Formation "${formation.id}" authors ${formation.carrierCount} carriers for only ${formation.count} enemies`,
          path: ["formations"]
        });
      }
    }

    for (let i = 1; i < waves.formations.length; i += 1) {
      const prev = waves.formations[i - 1];
      const curr = waves.formations[i];
      if (!prev || !curr) continue;
      const outOfOrder =
        SECTION_ORDER[curr.section] < SECTION_ORDER[prev.section] ||
        (curr.section === prev.section && curr.tick < prev.tick);
      if (outOfOrder) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Formations must be ordered by section (A, B, C) then tick; "${curr.id}" follows "${prev.id}"`,
          path: ["formations"]
        });
      }
    }

    for (const section of ["A", "B", "C"] as const) {
      if (!waves.formations.some((formation) => formation.section === section)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Stage 1 wave table must author at least one formation in section ${section}`,
          path: ["formations"]
        });
      }
    }

    const carrierTotal = countAuthoredCarriers(waves);
    if (carrierTotal < 36 || carrierTotal > 40) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Authored power carriers must sum to 36-40 (got ${carrierTotal}); random carrier drops are forbidden`,
        path: ["formations"]
      });
    }
  });

export type ShmupWaveFormation = z.infer<typeof ShmupWaveFormationSchema>;
export type ShmupStage1WavesConfig = z.infer<typeof ShmupStage1WavesSchema>;

/**
 * Validates a raw Stage 1 wave table. Throws on the first contract violation
 * so a malformed table (including a carrier sum outside 36-40) fails fast at
 * load instead of mid-run.
 */
export function parseShmupStage1WavesConfig(raw: unknown): ShmupStage1WavesConfig {
  return ShmupStage1WavesSchema.parse(raw);
}

/** Total authored power carriers across every formation (+1P each on death). */
export function countAuthoredCarriers(waves: ShmupStage1WavesConfig): number {
  return waves.formations.reduce((total, formation) => total + formation.carrierCount, 0);
}

const FNV_OFFSET_BASIS = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

function fnvFeedUint32(hash: number, value: number): number {
  let next = hash;
  next = Math.imul(next ^ (value & 0xff), FNV_PRIME);
  next = Math.imul(next ^ ((value >>> 8) & 0xff), FNV_PRIME);
  next = Math.imul(next ^ ((value >>> 16) & 0xff), FNV_PRIME);
  next = Math.imul(next ^ ((value >>> 24) & 0xff), FNV_PRIME);
  return next >>> 0;
}

/**
 * Derives a per-spawn sub-seed from `(stageSeed, spawnId, purpose)` (ST-093A/
 * AC-04). Pure and independent of kill order or shared-RNG consumption: the
 * same triple always yields the same u32 via the repo `SeededRandom` stream.
 */
export function deriveStageSpawnSeed(stageSeed: number, spawnId: number, purpose: string): number {
  let hash = FNV_OFFSET_BASIS;
  for (let i = 0; i < purpose.length; i += 1) {
    hash = Math.imul(hash ^ purpose.charCodeAt(i), FNV_PRIME);
  }
  hash = fnvFeedUint32(hash, Math.trunc(stageSeed) >>> 0);
  hash = fnvFeedUint32(hash, Math.trunc(spawnId) >>> 0);
  return new SeededRandom(hash >>> 0 || 1).nextUint32();
}

/** Float in [0, 1) derived from `(stageSeed, spawnId, purpose)`. */
export function deriveStageSpawnUnit(stageSeed: number, spawnId: number, purpose: string): number {
  return deriveStageSpawnSeed(stageSeed, spawnId, purpose) / 4294967296;
}
