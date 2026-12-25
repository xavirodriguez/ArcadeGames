import { z } from "zod";

/**
 * Zod schema matching {@link AspectRatioPolicy}.
 * @public
 */
export const AspectRatioPolicySchema = z.enum(["contain", "cover", "stretch"]);

/**
 * Base configuration schema for all games.
 * @public
 */
export const BaseConfigSchema = z.object({
  KEYS: z.object({
    PAUSE: z.string(),
    RESTART: z.string()
  }).optional(),
  ENEMY_SFX_ENABLED: z.boolean().optional(),
  /** Optional logical render viewport width; omit for dynamic ScreenConfig-driven cameras. */
  viewportWidth: z.number().positive().optional(),
  /** Optional logical render viewport height; omit for dynamic ScreenConfig-driven cameras. */
  viewportHeight: z.number().positive().optional(),
  /** Aspect-ratio fitting policy when mapping logical viewport onto the render surface. */
  aspectRatioPolicy: AspectRatioPolicySchema.optional()
});

/**
 * Inferred type structure from {@link BaseConfigSchema}.
 * Represents default game control bindings and sound settings.
 * @public
 */
export type BaseConfig = z.infer<typeof BaseConfigSchema>;
