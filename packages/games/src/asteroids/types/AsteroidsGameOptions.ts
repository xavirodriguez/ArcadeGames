import type { StoryGraph, Mutator } from "@arcadekernel/core";
import type { AsteroidsComponentRegistry } from "./AsteroidRegistry";

/**
 * Game options for configuring `AsteroidsGame`.
 *
 * @public
 */
export interface AsteroidsGameOptions {
  /** Mode: infinite "deathmatch" or narrative "story". Defaults to "deathmatch". */
  mode?: "deathmatch" | "story";
  /** Injected StoryGraph instance required when `mode` is "story". */
  storyGraph?: StoryGraph;
  /** Active visual mod ("classic" | "iceberg"). */
  mod?: "classic" | "iceberg" | string;
  /** Initial random seed for gameplay determinism. */
  seed?: number;
  /** Authority role for this simulation World. Defaults from isMultiplayer when omitted. */
  networkRole?: "server" | "client" | "single";
  /** Active mutators applied to game simulation. */
  mutators?: Mutator<AsteroidsComponentRegistry>[] | unknown[];
  /** Optional modifiers array. */
  modifiers?: unknown[];
  /** Optional sector ID (1..10) to enable ST-037 sector mode (classic mode when omitted). */
  sectorId?: number;
  /** Optional sector specs override (defaults to built-in 10 sectors). */
  sectorSpecs?: import("./SectorTypes").SectorSpec[];
  /**
   * @deprecated Deprecated alias for `storyGraph`. Use `storyGraph` instead.
   */
  graphOverride?: StoryGraph;
  [key: string]: unknown;
}
