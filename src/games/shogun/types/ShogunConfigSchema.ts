import { BaseConfigSchema } from "@arcadekernel/core";
import { z } from "zod";
import { SHOGUN_BIOMES } from "../shogunRules";

export const ShogunConfigSchema = BaseConfigSchema.extend({
  maxSpeed: z.number().positive().default(8800),
  trafficDensity: z.number().min(0.4).max(2.0).default(1),
  fugitiveSpeed: z.number().positive().default(6400),
  curveFactor: z.number().min(0).default(1),
  startBiome: z.number().int().min(0).max(SHOGUN_BIOMES.length - 1).default(0),
  timeScale: z.number().min(0.25).max(2).default(1),
});

export type ShogunConfig = z.infer<typeof ShogunConfigSchema>;
export const DEFAULT_SHOGUN_CONFIG: ShogunConfig = ShogunConfigSchema.parse({});
