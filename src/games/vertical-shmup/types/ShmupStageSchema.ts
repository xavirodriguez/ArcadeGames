import { z } from "zod";

/** World resource holding the validated stage definition for the active run. */
export const SHMUP_STAGE_CONFIG_RESOURCE = "ShmupStageConfig";
/** World resource carrying the boss outcome (set by ST-095A); the stage runtime only consumes it. */
export const SHMUP_BOSS_RESULT_RESOURCE = "ShmupBossResult";

export const ShmupStageSectionSchema = z.object({
  id: z.enum(["A", "B", "C"]),
  /** Section budget in fixed simulation ticks (never seconds or accumulated dt). */
  durationTicks: z.number().int().positive(),
  waveTableRef: z.string().min(1),
  midBossRef: z.string().min(1).optional(),
  /** When true, the stage must not advance past this section until the mid-boss is resolved. */
  midBossGate: z.boolean().default(false)
});

export const ShmupStageSchema = z
  .object({
    stageId: z.string().min(1),
    sections: z.array(ShmupStageSectionSchema).length(3),
    boss: z.object({
      ref: z.string().min(1),
      /** Ticks spent in the WARNING state before the boss enters. */
      warningTicks: z.number().int().nonnegative()
    }),
    timeoutPolicy: z
      .object({
        /** Boss timeout budget in ticks. Enforced by ST-095A; the stage runtime only consumes the resulting outcome. */
        bossTimeoutTicks: z.number().int().positive()
      })
      .optional()
  })
  .superRefine((stage, ctx) => {
    const ids = stage.sections.map((section) => section.id).join(",");
    if (ids !== "A,B,C") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Stage sections must be ordered A, B, C (got ${ids || "none"})`
      });
    }
  });

export type ShmupStageSection = z.infer<typeof ShmupStageSectionSchema>;
export type ShmupStageConfig = z.infer<typeof ShmupStageSchema>;

/**
 * Validates a raw stage definition. Throws on the first contract violation so
 * a malformed stage fails fast at load instead of mid-run.
 */
export function parseShmupStageConfig(raw: unknown): ShmupStageConfig {
  return ShmupStageSchema.parse(raw);
}

/**
 * Looks up an authored section ("A" | "B" | "C") by id. Returns `undefined`
 * for runtime phases (WARNING, BOSS, CLEAR), which have no authored section.
 */
export function getStageSection(
  stage: ShmupStageConfig,
  sectionId: string
): ShmupStageSection | undefined {
  return stage.sections.find((section) => section.id === sectionId);
}
