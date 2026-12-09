import React from "react";
import { useHudProfile } from "@/hooks";
import type { HudProfile } from "@/context/GameThemeContext";

export type HudPriority = "P0" | "P1" | "P2" | "P3";

export const HUD_ELEMENT_PRIORITIES: Record<string, HudPriority> = {
  lives: "P0",
  health: "P0",
  pause: "P0",
  score: "P1",
  combo: "P1",
  missionObjective: "P2",
  timer: "P2",
  wave: "P2",
  level: "P2",
  highScore: "P3",
  stats: "P3",
  powerUps: "P3",
};

/**
 * Resolves a priority from an explicit `HudPriority` or a known HUD element key.
 */
export function resolveHudPriority(
  priority?: HudPriority,
  element?: string
): HudPriority {
  if (priority) return priority;
  if (element && element in HUD_ELEMENT_PRIORITIES) {
    return HUD_ELEMENT_PRIORITIES[element];
  }
  return "P1";
}

/**
 * Determines whether a HUD item with `priority` should render for the active profile.
 * - `compact`: renders P0 + P1, conditionally P2 (hidden when `overflow` is true), hides P3.
 * - `regular`: renders P0–P3 (hides P3 when `overflow` is true).
 */
export function shouldRenderHudPriority(
  priority: HudPriority,
  profile: HudProfile,
  options?: { overflow?: boolean }
): boolean {
  const overflow = options?.overflow ?? false;
  if (profile === "compact") {
    if (priority === "P0" || priority === "P1") return true;
    if (priority === "P2") return !overflow;
    return false;
  }
  if (overflow && priority === "P3") return false;
  return true;
}

export interface HudSlotProps {
  priority?: HudPriority;
  element?: string;
  overflow?: boolean;
  children?: React.ReactNode;
}

/**
 * Priority-aware HUD slot wrapper that hides lower-priority items on compact profiles or overflow.
 */
export const HudSlot: React.FC<HudSlotProps> = ({
  priority,
  element,
  overflow = false,
  children,
}) => {
  const profile = useHudProfile();
  const resolved = resolveHudPriority(priority, element);
  if (!shouldRenderHudPriority(resolved, profile, { overflow })) {
    return null;
  }
  return <>{children}</>;
};
