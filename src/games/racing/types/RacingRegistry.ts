import { CoreComponentRegistry, CoreEvents, BlueprintDefinition, MultiplayerRegistry } from "@arcadekernel/core";
import type {
  RacingComponentRegistry as LocalRacingComponentRegistry,
  RacingEventRegistry as LocalRacingEventRegistry,
  RacingInputState,
  RacingGameState,
  AIPersonalityPreset
} from "./RacingTypes";
import type { VehicleSpec } from "./TrackSpecSchema";

// Extends MultiplayerRegistry (RemotePlayer/LocalPlayer/Input) so the core
// LocalPredictionSystem/RemoteInterpolationSystem accept this registry
// without casts; RacingInputComponent is structurally the multiplayer Input.
export interface RacingComponentRegistry extends MultiplayerRegistry, LocalRacingComponentRegistry {}
export interface RacingEventRegistry extends CoreEvents, LocalRacingEventRegistry {}

export interface RacingBlueprintMap extends Record<string, BlueprintDefinition<RacingComponentRegistry, RacingEventRegistry, unknown>> {
  car: BlueprintDefinition<
    RacingComponentRegistry,
    RacingEventRegistry,
    {
      x: number;
      y: number;
      rotation?: number;
      isAI?: boolean;
      color?: string;
      vehicleSpec?: VehicleSpec;
      /** AI difficulty preset. Ignored for human players. Defaults to "normal". */
      aiDifficulty?: AIPersonalityPreset;
      /** Explicit lane offset override (otherwise taken from personality). */
      laneOffset?: number;
    }
  >;
  wall: BlueprintDefinition<RacingComponentRegistry, RacingEventRegistry, { x: number; y: number; width: number; height: number }>;
  checkpoint: BlueprintDefinition<RacingComponentRegistry, RacingEventRegistry, {
    index: number; x: number; y: number; width?: number; height?: number; isFinish?: boolean;
  }>;
  state: BlueprintDefinition<RacingComponentRegistry, RacingEventRegistry, Record<string, never>>;
  track_surface: BlueprintDefinition<RacingComponentRegistry, RacingEventRegistry, {
    width: number; height: number;
  }>;
  track_ribbon: BlueprintDefinition<RacingComponentRegistry, RacingEventRegistry, Record<string, never>>;
  skid_marks: BlueprintDefinition<RacingComponentRegistry, RacingEventRegistry, Record<string, never>>;
  smoke: BlueprintDefinition<RacingComponentRegistry, RacingEventRegistry, Record<string, never>>;
  collision_sparks: BlueprintDefinition<RacingComponentRegistry, RacingEventRegistry, Record<string, never>>;
  track_zone: BlueprintDefinition<RacingComponentRegistry, RacingEventRegistry, {
    id: string; x: number; y: number; width: number; height: number; surface: string;
  }>;
  track_obstacle: BlueprintDefinition<RacingComponentRegistry, RacingEventRegistry, {
    id: string; x: number; y: number; radius: number; kind: string;
  }>;
}

export type { RacingInputState, RacingGameState, AIPersonalityPreset };
