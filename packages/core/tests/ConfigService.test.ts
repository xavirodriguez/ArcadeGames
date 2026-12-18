import { z } from "zod";
import { ConfigService } from "../src/config/ConfigService";
import type { ConfigSchema } from "../src/config/ConfigService";
import { BaseConfigSchema, BaseConfig } from "../src/config/BaseConfigSchema";

const AsteroidConfigSchema = BaseConfigSchema.extend({
  SCREEN_WIDTH: z.number().default(800),
  SCREEN_HEIGHT: z.number().default(600),
  SCREEN_CENTER_X: z.number().default(400),
  SCREEN_CENTER_Y: z.number().default(300),
  INITIAL_ASTEROID_COUNT: z.number().default(5),
  TRAIL_MAX_LENGTH: z.number().default(10),
});
type AsteroidConfig = z.infer<typeof AsteroidConfigSchema>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function captureThrown(action: () => void): unknown {
  let thrown: unknown;
  try {
    action();
  } catch (error) {
    thrown = error;
  }
  return thrown;
}

describe("ConfigService", () => {
  it("should parse and validate a valid BaseConfig", () => {
    const rawConfig = {
      KEYS: {
        PAUSE: "KeyP",
        RESTART: "KeyR"
      },
      ENEMY_SFX_ENABLED: true
    };

    const config = ConfigService.load<BaseConfig>("test-game", BaseConfigSchema, rawConfig);
    expect(config.KEYS?.PAUSE).toBe("KeyP");
    expect(config.KEYS?.RESTART).toBe("KeyR");
    expect(config.ENEMY_SFX_ENABLED).toBe(true);
  });

  it("should automatically populate defaults for AsteroidConfigSchema when raw config is empty", () => {
    const rawConfig = {};
    const config = ConfigService.load<AsteroidConfig>("asteroids", AsteroidConfigSchema, rawConfig);

    expect(config.SCREEN_WIDTH).toBe(800);
    expect(config.SCREEN_HEIGHT).toBe(600);
    expect(config.SCREEN_CENTER_X).toBe(400);
    expect(config.SCREEN_CENTER_Y).toBe(300);
    expect(config.INITIAL_ASTEROID_COUNT).toBe(5);
    expect(config.TRAIL_MAX_LENGTH).toBe(10);
  });

  it("should fail validation with clear error message and original cause when invalid type is provided", () => {
    const rawConfig = {
      SCREEN_WIDTH: "eight hundred" // invalid type, should be number
    } as unknown;

    const thrown = captureThrown(() => {
      ConfigService.load<AsteroidConfig>("asteroids", AsteroidConfigSchema, rawConfig);
    });

    expect(thrown).toBeInstanceOf(Error);
    if (!(thrown instanceof Error)) throw thrown;
    expect(thrown.message).toBe('Configuration validation failed for game "asteroids"');
    expect(thrown.cause).toBeInstanceOf(z.ZodError);
  });

  it("should throw a descriptive error with cause when schema is not parseable", () => {
    const rawConfig = { someField: 42 };
    const nonParseableSchema = { foo: "bar" };

    const thrown = captureThrown(() => {
      // @ts-expect-error ConfigSchema<T> requires parse(); non-parseable schemas are rejected at compile time.
      ConfigService.load("custom", nonParseableSchema, rawConfig);
    });

    expect(thrown).toBeInstanceOf(Error);
    if (!(thrown instanceof Error)) throw thrown;
    expect(thrown.message).toBe('Configuration validation failed for game "custom"');
    expect(thrown.cause).toBeInstanceOf(TypeError);
  });

  it("should accept any structural schema exposing parse, not only Zod schemas", () => {
    const structuralSchema: ConfigSchema<{ value: number }> = {
      parse(input: unknown): { value: number } {
        if (!isRecord(input) || typeof input.value !== "number") {
          throw new TypeError("value must be a number");
        }
        return { value: input.value };
      }
    };

    const loaded = ConfigService.load("structural", structuralSchema, { value: 7 });
    expect(loaded).toEqual({ value: 7 });

    const thrown = captureThrown(() => {
      ConfigService.load("structural", structuralSchema, { value: "seven" });
    });
    expect(thrown).toBeInstanceOf(Error);
    if (!(thrown instanceof Error)) throw thrown;
    expect(thrown.message).toBe('Configuration validation failed for game "structural"');
    expect(thrown.cause).toBeInstanceOf(TypeError);
  });

  it("should preserve Zod transformations and defaults with the inferred output type", () => {
    const TransformConfigSchema = z.object({
      RAW_LABEL: z.string().transform((value) => value.trim().toUpperCase()),
      LIMIT: z.coerce.number().int().min(1).default(5)
    });
    type TransformConfig = z.infer<typeof TransformConfigSchema>;

    const config: TransformConfig = ConfigService.load("transform", TransformConfigSchema, {
      RAW_LABEL: "  hello  "
    });
    const limit: number = config.LIMIT;

    expect(config.RAW_LABEL).toBe("HELLO");
    expect(limit).toBe(5);
    expect(config).toEqual({ RAW_LABEL: "HELLO", LIMIT: 5 });
  });
});
