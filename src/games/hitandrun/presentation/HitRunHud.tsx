import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { HudLives, HudScore, HudProgress, HudCombo, HudNotification } from "@/components/ui/hud";
import { useGameTheme, useHudProfile } from "@/hooks";
import { useMissionHud } from "@/hooks/useMissionHud";
import { World } from "@tiny-aster/core";

interface HitRunHudProps {
  world: World<any>;
  score: number;
  health: { current: number; max: number };
  combo: number;
  wave: {
    current: number;
    total: number;
    sectionLabel?: string;
  };
  weapon: {
    ammoCurrent: number;
    ammoMax: number;
    cooldownRemaining: number;
  };
}

export const HitRunHud: React.FC<HitRunHudProps> = ({
  world,
  score,
  health,
  combo,
  wave,
  weapon,
}) => {
  const { tokens, accentColors } = useGameTheme();
  const profile = useHudProfile();
  const missionModel = useMissionHud({ world });

  const healthRatio = health.max > 0 ? health.current / health.max : 0;
  const waveRatio = wave.total > 0 ? wave.current / wave.total : 0;

  return (
    <>
      {/* Top-left: Lives/Health */}
      <View style={styles.topLeft}>
        <HudProgress
          value={health.current}
          max={health.max}
          variant="segmented"
          segments={health.max}
          color={accentColors.primary}
          label="HP"
          width={100}
        />
      </View>

      {/* Center: Score + Combo */}
      <View style={[styles.center, { gap: tokens.hud.spacing[profile] }]}>
        <HudScore score={score} showHighScore={false} />
        {combo > 1 && <HudCombo multiplier={combo} tiers={[2, 4, 8, 16, 32]} />}
      </View>

      {/* Top-right: Wave progress */}
      <View style={styles.topRight}>
        <HudProgress
          value={wave.current}
          max={wave.total}
          variant="linear"
          color={accentColors.accent}
          label={wave.sectionLabel ? `WAVE ${wave.current}/${wave.total} · ${wave.sectionLabel}` : `WAVE ${wave.current}/${wave.total}`}
          width={160}
        />
      </View>

      {/* Mission slot */}
      {missionModel && (
        <HudNotification model={missionModel} variant="mission" />
      )}
    </>
  );
};

/** Extract HUD data from world for HitRunHud component */
export function extractHitRunHudData(world: World<any>) {
  // Player entity with BeltInput or PlatformerInput
  let players = world.query("BeltInput", "Health");
  if (players.length === 0) players = world.query("PlatformerInput", "Health");
  const player = players[0];

  const health = player !== undefined
    ? world.getComponent(player, "Health") as { current?: number; max?: number } | undefined
    : undefined;

  const weapon = player !== undefined
    ? world.getComponent(player, "HitRunWeapon") as { weaponId?: string; ammoCurrent?: number; ammoMax?: number; cooldownRemaining?: number } | undefined
    : undefined;

  const runState = world.getResource<{ collectedTemporalIds: any[] }>("RunState");
  const scoreState = world.getResource<{ score: number; comboMultiplier: number }>("HitRunScore");
  const wave = world.getResource<{ scriptId?: string; totalSpawned: number }>("WaveDirector");
  const script = world.getResource<{ name?: string }>("WaveScript");
  const cameraState = world.getResource<{ currentSectionIndex: number; gateLocked?: boolean; sectionCleared?: boolean }>("BeltCameraState");
  const cameraConfig = world.getResource<{ sections: Array<{ id: string }> }>("BeltCameraConfig");
  const publishedAlive = world.getResource<number>("BeltAliveEnemies");

  const section = cameraState && cameraConfig
    ? cameraConfig.sections[cameraState.currentSectionIndex]
    : undefined;

  return {
    score: scoreState?.score ?? (runState ? runState.collectedTemporalIds.length * 10 : 0),
    health: {
      current: health?.current ?? 0,
      max: health?.max ?? 3,
    },
    combo: scoreState?.comboMultiplier ?? 1,
    wave: {
      current: wave?.totalSpawned ?? 0,
      total: wave?.totalSpawned ?? 0, // This would need actual wave total from script
      sectionLabel: section?.id ? section.id.replace(/_/g, " ").toUpperCase() : "—",
    },
    weapon: {
      ammoCurrent: weapon?.ammoCurrent ?? Number.POSITIVE_INFINITY,
      ammoMax: weapon?.ammoMax ?? Number.POSITIVE_INFINITY,
      cooldownRemaining: weapon?.cooldownRemaining ?? 0,
    },
  };
}

const styles = StyleSheet.create({
  topLeft: {
    alignItems: "flex-start",
  },
  center: {
    flexDirection: "row",
    alignItems: "center",
  },
  topRight: {
    alignItems: "flex-end",
  },
});