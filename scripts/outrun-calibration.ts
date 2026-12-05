#!/usr/bin/env tsx
/**
 * OutRun Calibration Helper
 * 
 * Runs headless simulation with configurable physics parameters
 * and outputs metrics for calibration comparison.
 * 
 * Usage:
 *   pnpm exec tsx scripts/outrun-calibration.ts --seed 42 --steerSpeed 3.5 --accel 2200
 *   pnpm exec tsx scripts/outrun-calibration.ts --sweep steerSpeed 2.5,3.0,3.5,4.0
 */

import { OutrunGame } from "../src/games/outrun/OutrunGame";
import { DEFAULT_OUTRUN_CONFIG } from "../src/games/outrun/types/OutrunConfigSchema";
import type { OutrunConfig } from "../src/games/outrun/types/OutrunConfigSchema";

interface CliArgs {
  seed: number;
  steerSpeed?: number;
  accel?: number;
  brake?: number;
  decel?: number;
  offRoadDecel?: number;
  offRoadLimit?: number;
  centrifugalForce?: number;
  maxSpeed?: number;
  sweep?: string; // e.g. "steerSpeed:2.5,3.0,3.5,4.0"
  ticks: number;
  scenario?: "straight" | "curve" | "chicane" | "full";
}

const NUMERIC_ARG_KEYS = [
  "seed",
  "steerSpeed",
  "accel",
  "brake",
  "decel",
  "offRoadDecel",
  "offRoadLimit",
  "centrifugalForce",
  "maxSpeed",
  "ticks",
] as const;
type NumericArgKey = (typeof NUMERIC_ARG_KEYS)[number];

const SCENARIO_VALUES = ["straight", "curve", "chicane", "full"] as const;
type Scenario = (typeof SCENARIO_VALUES)[number];

function isNumericArgKey(key: string): key is NumericArgKey {
  return (NUMERIC_ARG_KEYS as readonly string[]).includes(key);
}

function isScenario(value: string | undefined): value is Scenario {
  return value !== undefined && (SCENARIO_VALUES as readonly string[]).includes(value);
}

function parseArgs(): CliArgs {
  const args: CliArgs = { seed: 42, ticks: 600 };
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith("--")) continue;

    const key = arg.slice(2);
    const nextArg = argv[i + 1];

    if (key === "sweep" && nextArg !== undefined) {
      args.sweep = nextArg;
      i++;
    } else if (key === "scenario") {
      if (isScenario(nextArg)) {
        args.scenario = nextArg;
        i++;
      }
    } else if (isNumericArgKey(key) && nextArg !== undefined && !nextArg.startsWith("--")) {
      args[key] = parseFloat(nextArg);
      i++;
    }
  }
  return args;
}

function buildConfig(overrides: Partial<OutrunConfig>): OutrunConfig {
  // Filter out undefined values to preserve defaults
  const filteredOverrides = Object.fromEntries(
    Object.entries(overrides).filter(([_, v]) => v !== undefined)
  ) as Partial<OutrunConfig>;
  
  return {
    ...DEFAULT_OUTRUN_CONFIG,
    ...filteredOverrides,
  };
}

async function runSimulation(config: OutrunConfig, inputFrames: Array<{ steer?: number; throttle?: number; accelerate?: boolean; brake?: boolean }>): Promise<{
  finalSpeed: number;
  finalX: number;
  finalZ: number;
  maxX: number;
  minX: number;
  speedProfile: number[];
  xProfile: number[];
}> {
  // OutrunGame loads config from JSON; we override by mutating the GameConfig resource after init
  const game = new OutrunGame({ headless: true });
  await game.init();

  const world = game.getWorld();
  
  // Override config values directly on the GameConfig resource
  const cfgResource = world.getResource<OutrunConfig>("GameConfig");
  if (cfgResource) {
    Object.assign(cfgResource, config);
    console.log(`  [DEBUG] Config resource accel: ${cfgResource.accel}, steerSpeed: ${cfgResource.steerSpeed}, brake: ${cfgResource.brake}, decel: ${cfgResource.decel}`);
  }
  
  // Apply input frames
  for (let tick = 0; tick < inputFrames.length; tick++) {
    const input = inputFrames[tick];
    if (input.steer !== undefined || input.throttle !== undefined) {
      world.setResource("CurrentInputFrame", {
        actions: {
          accelerate: input.accelerate ?? false,
          brake: input.brake ?? false,
        },
        axes: {
          steer: input.steer ?? 0,
          throttle: input.throttle ?? 0,
        },
      });
    }
    game.update(1 / 60);
  }

  const state = game.getGameState();
  return {
    finalSpeed: state.speed,
    finalX: state.playerX,
    finalZ: state.playerZ,
    maxX: state.playerX,
    minX: state.playerX,
    speedProfile: [],
    xProfile: [],
  };
}

function generateInputScenario(scenario: string, ticks: number): Array<{ steer?: number; throttle?: number; accelerate?: boolean; brake?: boolean }> {
  const frames: Array<{ steer?: number; throttle?: number; accelerate?: boolean; brake?: boolean }> = [];
  
  switch (scenario) {
    case "straight":
      // Full throttle for first half, then coast
      const accelTicks = Math.floor(ticks * 0.5);
      for (let i = 0; i < ticks; i++) {
        if (i < accelTicks) {
          frames.push({ throttle: 1.0 });
        } else {
          frames.push({ throttle: 0 });
        }
      }
      break;
      
    case "curve":
      // Full throttle + steady right steer after 60 ticks
      for (let i = 0; i < ticks; i++) {
        frames.push({ 
          throttle: 1.0,
          steer: i > 60 ? 0.5 : 0,
        });
      }
      break;
      
    case "chicane":
      // Alternating left/right
      for (let i = 0; i < ticks; i++) {
        const phase = Math.floor(i / 30) % 4;
        let steer = 0;
        if (phase === 0) steer = -0.8;
        else if (phase === 1) steer = 0;
        else if (phase === 2) steer = 0.8;
        else steer = 0;
        frames.push({ throttle: 1.0, steer });
      }
      break;
      
    case "brake-test":
      // Accelerate then brake hard
      const brakeStart = Math.floor(ticks * 0.5);
      for (let i = 0; i < ticks; i++) {
        if (i < brakeStart) {
          frames.push({ throttle: 1.0 });
        } else {
          frames.push({ throttle: -1.0 }); // Full brake via throttle axis
        }
      }
      break;
      
    case "full":
    default:
      // Full lap simulation with varying inputs
      for (let i = 0; i < ticks; i++) {
        // Simplified: mostly straight with some curves
        frames.push({ throttle: 1.0, steer: Math.sin(i * 0.02) * 0.3 });
      }
      break;
  }
  
  return frames;
}

async function main() {
  const args = parseArgs();
  
  if (args.sweep) {
    const [param, valuesStr] = args.sweep.split(":");
    const values = valuesStr.split(",").map(v => parseFloat(v.trim()));
    
    console.log(`\n=== SWEEP: ${param} ===`);
    console.log(`Values: ${values.join(", ")}\n`);
    
    const scenario = args.scenario || "full";
    const inputFrames = generateInputScenario(scenario, args.ticks);
    
    for (const value of values) {
      const config = buildConfig({ [param]: value });
      const result = await runSimulation(config, inputFrames);
      
      console.log(`${param}=${value}: speed=${result.finalSpeed.toFixed(0)}, x=${result.finalX.toFixed(2)}, z=${result.finalZ.toFixed(0)}`);
    }
    
    return;
  }
  
  // Single run
  const config = buildConfig({
    steerSpeed: args.steerSpeed,
    accel: args.accel,
    brake: args.brake,
    decel: args.decel,
    offRoadDecel: args.offRoadDecel,
    offRoadLimit: args.offRoadLimit,
    centrifugalForce: args.centrifugalForce,
    maxSpeed: args.maxSpeed,
  });
  
  const scenario = args.scenario || "full";
  const inputFrames = generateInputScenario(scenario, args.ticks);
  
  console.log(`\n=== OutRun Calibration Run ===`);
  console.log(`Seed: ${args.seed}`);
  console.log(`Scenario: ${scenario} (${args.ticks} ticks = ${(args.ticks/60).toFixed(1)}s)`);
  console.log(`Config: steerSpeed=${config.steerSpeed}, accel=${config.accel}, brake=${config.brake}, decel=${config.decel}`);
  console.log(`         offRoadDecel=${config.offRoadDecel}, offRoadLimit=${config.offRoadLimit}, centrifugalForce=${config.centrifugalForce}, maxSpeed=${config.maxSpeed}\n`);
  
  const result = await runSimulation(config, inputFrames);
  
  console.log(`\n=== RESULTS ===`);
  console.log(`Final Speed: ${result.finalSpeed.toFixed(0)} / ${config.maxSpeed} (${(result.finalSpeed/config.maxSpeed*100).toFixed(1)}%)`);
  console.log(`Final X: ${result.finalX.toFixed(3)} (range: ${result.minX.toFixed(3)} to ${result.maxX.toFixed(3)})`);
  console.log(`Final Z: ${result.finalZ.toFixed(0)}`);
}

main().catch(console.error);