import { World, ComponentRegistry } from "@tiny-aster/core";

/**
 * Type of mission condition logic.
 * @public
 */
export type MissionConditionType =
  | "event_count"
  | "continuous_time"
  | "state_threshold"
  | "composite"
  | "event_counter"
  | "continuous"
  | "combo_multiplier"
  | "time_limit"
  | "survival"
  | "distance_event"
  | "timed_sequence"
  | "shield_event";

/**
 * Reward awarded upon mission completion.
 * @public
 */
export interface MissionReward {
  xp?: number;
  scoreBonus?: number;
  mutatorId?: string;
  achievementId?: string;
  description?: string;
}

/**
 * Declarative definition of a minigame mission.
 * @public
 */
export interface MissionDefinition {
  id: string;
  titleKey: string;
  descriptionKey: string;
  title: string;
  description: string;
  conditionType: MissionConditionType;
  targetCount?: number;
  targetTime?: number;
  eventKeys?: string[];
  reward?: MissionReward;
  fallbackCondition?: MissionDefinition;
  /**
   * Callback invoked when a subscribed event fires.
   */
  onEvent?: (
    world: World<ComponentRegistry>,
    state: ActiveMissionState,
    eventName: string,
    payload: Record<string, unknown> | undefined
  ) => void;
  /**
   * Callback invoked every frame tick for continuous state or time checks.
   */
  onUpdate?: (
    world: World<ComponentRegistry>,
    state: ActiveMissionState,
    deltaTime: number
  ) => void;
  /**
   * Callback invoked when the mission is initialized/activated.
   */
  onInit?: (
    world: World<ComponentRegistry>,
    state: ActiveMissionState
  ) => void;
}

/**
 * Active runtime state for a mission.
 * @public
 */
export interface ActiveMissionState {
  id: string;
  titleKey: string;
  descriptionKey: string;
  title: string;
  description: string;
  currentCount: number;
  targetCount: number;
  currentTimer: number;
  targetTimer: number;
  completed: boolean;
  failed: boolean;
  reward?: MissionReward;
  /**
   * Per-mission scratchpad. Values are untyped by design (each mission stores
   * its own fields); implementations must narrow with `typeof` guards before
   * arithmetic instead of relying on `any`.
   */
  customData: Record<string, unknown>;
  definition: MissionDefinition;
}

/**
 * Alias for backward compatibility with MissionProgress.
 * @public
 */
export type MissionProgress = ActiveMissionState;
