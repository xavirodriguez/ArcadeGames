import React, { useEffect, useRef } from "react";
import { World } from "@arcadekernel/core";
import { useGameTheme, useReduceMotion } from "@/hooks";

/**
 * Engine event types that trigger HUD animations.
 * These are emitted by the ECS world via EventBus.
 */
export type HudEventType =
  | "LIFE_LOST"
  | "LIFE_GAINED"
  | "SCORE_CHANGED"
  | "COMBO_UP"
  | "COMBO_RESET"
  | "MISSION_COMPLETED"
  | "MISSION_FAILED"
  | "LEVEL_UP"
  | "HIGH_SCORE"
  | "WAVE_START"
  | "WAVE_COMPLETE"
  | "POWERUP_COLLECTED";

export interface HudEvent {
  type: HudEventType;
  payload: any;
  timestamp: number;
}

/**
 * HudEventAdapter connects engine events to HUD animations.
 * It subscribes to the world's EventBus and triggers Reanimated/Animated
 * animations on shared HUD components.
 *
 * Usage: Place <HudEventAdapter world={game.getWorld()} /> in your game screen.
 * Then use the animation refs in your HUD components via context or props.
 */
interface HudEventAdapterProps {
  world: World<any>;
  /** Optional custom event handlers */
  onEvent?: (event: HudEvent) => void;
}

export const HudEventAdapter: React.FC<HudEventAdapterProps> = ({
  world,
  onEvent,
}) => {
  const { reduceMotion: themeReduceMotion } = useGameTheme();
  const reduceMotion = useReduceMotion() || themeReduceMotion;

  // Animation refs that HUD components can consume
  const lifeLostFlash = useRef(0);
  const lifeGainedPulse = useRef(0);
  const comboUpScale = useRef(0);
  const highScoreGlow = useRef(0);
  const missionCompleteFlash = useRef(0);
  const levelUpRise = useRef(0);

  useEffect(() => {
    if (!world) return;

    const eventBus = world.getEventBus();
    if (!eventBus) return;

    const handleEvent = (eventName: string, payload: any) => {
      const event: HudEvent = {
        type: eventName as HudEventType,
        payload,
        timestamp: Date.now(),
      };

      // Trigger animations based on event type
      if (!reduceMotion) {
        switch (eventName) {
          case "LIFE_LOST":
            lifeLostFlash.current = 1;
            // Reset after animation
            setTimeout(() => { lifeLostFlash.current = 0; }, 300);
            break;
          case "LIFE_GAINED":
            lifeGainedPulse.current = 1;
            setTimeout(() => { lifeGainedPulse.current = 0; }, 500);
            break;
          case "COMBO_UP":
            comboUpScale.current = 1.3;
            setTimeout(() => { comboUpScale.current = 1; }, 200);
            break;
          case "COMBO_RESET":
            comboUpScale.current = 0.8;
            setTimeout(() => { comboUpScale.current = 1; }, 200);
            break;
          case "HIGH_SCORE":
            highScoreGlow.current = 1;
            setTimeout(() => { highScoreGlow.current = 0; }, 1000);
            break;
          case "MISSION_COMPLETED":
            missionCompleteFlash.current = 1;
            setTimeout(() => { missionCompleteFlash.current = 0; }, 500);
            break;
          case "LEVEL_UP":
            levelUpRise.current = 1;
            setTimeout(() => { levelUpRise.current = 0; }, 800);
            break;
        }
      }

      onEvent?.(event);
    };

    // Subscribe to relevant events
    const unsubscribers = [
      eventBus.on("LIFE_LOST", (payload) => handleEvent("LIFE_LOST", payload)),
      eventBus.on("LIFE_GAINED", (payload) => handleEvent("LIFE_GAINED", payload)),
      eventBus.on("COMBO_UP", (payload) => handleEvent("COMBO_UP", payload)),
      eventBus.on("COMBO_RESET", (payload) => handleEvent("COMBO_RESET", payload)),
      eventBus.on("HIGH_SCORE", (payload) => handleEvent("HIGH_SCORE", payload)),
      eventBus.on("MISSION_COMPLETED", (payload) => handleEvent("MISSION_COMPLETED", payload)),
      eventBus.on("MISSION_FAILED", (payload) => handleEvent("MISSION_FAILED", payload)),
      eventBus.on("LEVEL_UP", (payload) => handleEvent("LEVEL_UP", payload)),
      eventBus.on("WAVE_START", (payload) => handleEvent("WAVE_START", payload)),
      eventBus.on("WAVE_COMPLETE", (payload) => handleEvent("WAVE_COMPLETE", payload)),
      eventBus.on("POWERUP_COLLECTED", (payload) => handleEvent("POWERUP_COLLECTED", payload)),
    ];

    return () => {
      unsubscribers.forEach(unsub => unsub());
    };
  }, [world, reduceMotion, onEvent]);

  // This component doesn't render anything itself - it provides animation refs via context
  // HUD components should use the HudEventAnimationsContext to access these refs
  return null;
};

/**
 * Context for HUD event animations.
 * Allows HUD components to consume animation values without prop drilling.
 */
export const HudEventAnimationsContext = React.createContext<{
  lifeLostFlash: number;
  lifeGainedPulse: number;
  comboUpScale: number;
  highScoreGlow: number;
  missionCompleteFlash: number;
  levelUpRise: number;
}>({
  lifeLostFlash: 0,
  lifeGainedPulse: 0,
  comboUpScale: 0,
  highScoreGlow: 0,
  missionCompleteFlash: 0,
  levelUpRise: 0,
});

/**
 * Hook to access HUD event animations.
 * Usage: const { lifeLostFlash, comboUpScale } = useHudEventAnimations();
 */
export function useHudEventAnimations() {
  const ctx = React.useContext(HudEventAnimationsContext);
  if (!ctx) {
    throw new Error("useHudEventAnimations must be used within HudEventAdapter");
  }
  return ctx;
}