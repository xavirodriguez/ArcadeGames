/**
 * ST-102A AC-01 — Vertical Shmup HUD.
 *
 * Reads sim state ONLY from the ECS world (ShmupGameState, ShmupPower, boss
 * Health). Never mutates simulation, never invents a second data path.
 * Rendered as a React Native overlay over the canvas; identical positions and
 * values on both Canvas and Skia backends (parity proven by ST-103A).
 *
 * Layout (GDD-VSHMUP-05.1 / vertical-slice-v1.md §5):
 *   Score        Top-left    (comma format)
 *   Hi-Score     Top-right   (smaller, gray)
 *   Lives        Bottom-left (ship icons, ≤5)
 *   Bombs        Bottom-right(icons, ≤3)
 *   Power        Bottom-center (pips L1–L4)
 *   Graze mult   Center-top   (ring + ×n.n)
 *   Boss HP      Top-center  (bar, shown near boss)
 *
 * Mobile safe areas applied via GameLayoutShell insets; nothing covers the
 * player hitbox (center of field).
 */

import React, { useEffect, useMemo, useState } from "react";
import { View, Text, StyleSheet } from "react-native";
import { World } from "@tiny-aster/core";
import { colors } from "@/theme";
import {
  ShmupComponentRegistry,
  ShmupEventRegistry,
  ShmupGameStateComponent,
} from "../types/ShmupTypes";
import { loadRanking } from "../ranking/ShmupRankingService";
import { SHMUP_COLOR_TOKENS, colorWithAlpha } from "../rendering/ShmupColorTokens";
import { useOptionalGameLayoutShell } from "@/components/ui/GameLayoutShell";
import {
  formatScoreWithCommas,
  clampLivesIcons,
  clampBombsIcons,
} from "./scoreFormat";
import { useTranslation } from "@/hooks/useTranslation";

const C = SHMUP_COLOR_TOKENS;

/** Ship life icon (minimal vector shape, matches HUD icon scale). */
const ShipLifeIcon: React.FC = () => (
  <View style={styles.lifeIcon}>
    <View style={styles.lifeNose} />
    <View style={styles.lifeBody} />
    <View style={styles.lifeWing} />
  </View>
);

/** Bomb icon. */
const BombIcon: React.FC = () => (
  <View style={styles.bombIcon}>
    <View style={styles.bombBody} />
    <View style={styles.bombWick} />
  </View>
);

/** Power pip (one of L1–L4). */
const PowerPip: React.FC<{ lit: boolean }> = ({ lit }) => (
  <View style={[styles.powerPip, lit && styles.powerPipLit]} />
);

/** Graze multiplier ring indicator. */
const GrazeRing: React.FC<{ active: boolean; multiplier: number }> = ({
  active,
  multiplier,
}) => (
  <View style={[styles.grazeRing, active && styles.grazeRingActive]}>
    <Text style={styles.grazeText}>×{multiplier.toFixed(1)}</Text>
  </View>
);

export const ShmupHUD: React.FC<{ world: World<ShmupComponentRegistry, ShmupEventRegistry> }> = ({
  world,
}) => {
  const { t } = useTranslation();
  const ts = t["vertical-shmup"];
  const shell = useOptionalGameLayoutShell();
  const insets = shell?.insets ?? { top: 0, right: 0, bottom: 0, left: 0 };

  const [hiScore, setHiScore] = useState(0);

  // Hi-score is the top persisted score for the ship (presentation-only read).
  useEffect(() => {
    let mounted = true;
    loadRanking("type-a").then((data) => {
      if (!mounted) return;
      const best = data.entries.reduce((max, e) => Math.max(max, e.score), 0);
      setHiScore(best);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const state = world.getSingleton("ShmupGameState") as
    | ShmupGameStateComponent
    | undefined;
  const power = world.query("ShmupPlayer", "ShmupPower")[0];
  const powerComp = power
    ? world.getComponent(power, "ShmupPower")
    : undefined;
  const bossEntity = world.query("ShmupEnemy", "Health").find(
    (e) => world.getComponent(e, "ShmupEnemy")?.archetype === "boss"
  );
  const bossHealth = bossEntity
    ? world.getComponent(bossEntity, "Health")
    : undefined;

  const score = state?.score ?? 0;
  const lives = clampLivesIcons(state?.lives ?? 3);
  const bombs = clampBombsIcons(state?.bombsRemaining ?? 3);
  const powerLevel = powerComp?.level ?? 1;
  const grazeStreak = state?.grazeStreak ?? 0;
  const grazeMultiplierBP = state?.grazeMultiplierBP ?? 1000;
  const grazeMultiplier = grazeMultiplierBP / 1000;
  const grazeActive = grazeStreak > 0;

  const bossPercent = bossHealth && bossHealth.max > 0
    ? Math.max(0, Math.min(100, (bossHealth.current / bossHealth.max) * 100))
    : 0;
  const bossActive = bossEntity !== undefined;

  const headerHeight = useMemo(
    () => (shell?.isCompact ? 36 : 44),
    [shell?.isCompact]
  );

  return (
    <View style={styles.container}>
      {/* Top-left: Score */}
      <View style={[styles.topLeft, { left: insets.left, top: insets.top + headerHeight / 2 }]}>
        <Text style={styles.label}>{ts.score}</Text>
        <Text style={styles.scoreValue}>{formatScoreWithCommas(score)}</Text>
      </View>

      {/* Top-right: Hi-Score */}
      <View style={[styles.topRight, { right: insets.right, top: insets.top + headerHeight / 2 }]}>
        <Text style={styles.label}>{ts.hiScore}</Text>
        <Text style={styles.hiScoreValue}>{formatScoreWithCommas(hiScore)}</Text>
      </View>

      {/* Top-center: Boss HP bar (only when a boss is present) */}
      {bossActive && (
        <View style={[styles.bossPanel, { top: insets.top + headerHeight / 2 }]}>
          <Text style={styles.bossLabel}>{ts.bossHp}</Text>
          <View style={styles.bossTrack}>
            <View style={[styles.bossFill, { width: `${bossPercent}%` }]} />
          </View>
          <Text style={styles.bossValue}>
            {Math.floor(bossHealth?.current ?? 0)} / {bossHealth?.max ?? 0}
          </Text>
        </View>
      )}

      {/* Center-top: Graze multiplier ring */}
      {grazeActive && (
        <View style={[styles.grazeContainer, { top: insets.top + headerHeight / 2 }]}>
          <GrazeRing active={grazeActive} multiplier={grazeMultiplier} />
        </View>
      )}

      {/* Bottom-left: Lives icons */}
      <View style={[styles.bottomLeft, { left: insets.left, bottom: insets.bottom }]}>
        <Text style={styles.label}>{ts.lives}</Text>
        <View style={styles.livesRow}>
          {Array.from({ length: lives }).map((_, i) => (
            <ShipLifeIcon key={i} />
          ))}
        </View>
      </View>

      {/* Bottom-right: Bombs */}
      <View style={[styles.bottomRight, { right: insets.right, bottom: insets.bottom }]}>
        <Text style={styles.label}>{ts.bombs}</Text>
        <View style={styles.bombsRow}>
          {Array.from({ length: bombs }).map((_, i) => (
            <BombIcon key={i} />
          ))}
        </View>
      </View>

      {/* Bottom-center: Power pips (L1–L4) */}
      <View style={[styles.bottomCenter, { bottom: insets.bottom }]}>
        <Text style={styles.label}>{ts.power}</Text>
        <View style={styles.powerRow}>
          {[1, 2, 3, 4].map((lvl) => (
            <PowerPip key={lvl} lit={powerLevel >= lvl} />
          ))}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    pointerEvents: "none",
  },
  topLeft: {
    position: "absolute",
    alignItems: "flex-start",
  },
  topRight: {
    position: "absolute",
    alignItems: "flex-end",
    width: "100%",
    paddingRight: 8,
  },
  bottomLeft: {
    position: "absolute",
    alignItems: "flex-start",
  },
  bottomRight: {
    position: "absolute",
    alignItems: "flex-end",
    width: "100%",
    paddingRight: 8,
  },
  bottomCenter: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: "center",
  },
  label: {
    color: C.ui.labelMuted,
    fontFamily: "monospace",
    fontSize: 8,
    fontWeight: "bold",
    letterSpacing: 1.2,
    marginBottom: 2,
    textTransform: "uppercase",
    opacity: 0.8,
  },
  scoreValue: {
    color: C.ui.primary,
    fontFamily: "monospace",
    fontSize: 16,
    fontWeight: "bold",
    letterSpacing: 0.5,
    textShadowColor: colorWithAlpha(C.ui.ink, 0.5),
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 1,
  },
  hiScoreValue: {
    color: colors.textSecondary,
    fontFamily: "monospace",
    fontSize: 11,
    fontWeight: "bold",
    letterSpacing: 0.5,
    textShadowColor: colorWithAlpha(C.ui.ink, 0.5),
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 1,
  },
  bossPanel: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    paddingHorizontal: 10,
  },
  bossLabel: {
    color: C.warning,
    fontFamily: "monospace",
    fontSize: 8,
    fontWeight: "bold",
    letterSpacing: 1,
    marginBottom: 3,
  },
  bossTrack: {
    width: 180,
    height: 7,
    backgroundColor: colorWithAlpha(colors.system, 0.18),
    borderRadius: 4,
    overflow: "hidden",
    marginBottom: 2,
  },
  bossFill: {
    height: "100%",
    borderRadius: 4,
    backgroundColor: C.enemy.accent,
  },
  bossValue: {
    color: C.cloud.light,
    fontFamily: "monospace",
    fontSize: 9,
    fontWeight: "bold",
  },
  grazeContainer: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
  },
  grazeRing: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: colorWithAlpha(C.player.primary, 0.35),
    alignItems: "center",
    justifyContent: "center",
  },
  grazeRingActive: {
    borderColor: C.player.primary,
    backgroundColor: colorWithAlpha(C.player.primary, 0.1),
  },
  grazeText: {
    color: C.player.primary,
    fontFamily: "monospace",
    fontSize: 13,
    fontWeight: "bold",
    letterSpacing: 0.5,
  },
  livesRow: {
    flexDirection: "row",
    gap: 4,
  },
  lifeIcon: {
    width: 20,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  lifeNose: {
    width: 0,
    height: 0,
    borderLeftWidth: 5,
    borderRightWidth: 5,
    borderBottomWidth: 8,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderBottomColor: C.player.primary,
  },
  lifeBody: {
    width: 6,
    height: 10,
    backgroundColor: C.player.primary,
    marginTop: -2,
  },
  lifeWing: {
    width: 10,
    height: 2,
    backgroundColor: C.player.primary,
    marginTop: 2,
    transform: [{ rotate: "-25deg" }],
    marginLeft: -2,
  },
  bombsRow: {
    flexDirection: "row",
    gap: 4,
  },
  bombIcon: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: C.warning,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colorWithAlpha(C.ui.ink, 0.4),
  },
  bombBody: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.surface,
    marginTop: -2,
  },
  bombWick: {
    position: "absolute",
    top: -2,
    left: 9,
    width: 2,
    height: 4,
    backgroundColor: C.warning,
  },
  powerRow: {
    flexDirection: "row",
    gap: 5,
  },
  powerPip: {
    width: 10,
    height: 10,
    borderRadius: 2,
    backgroundColor: colorWithAlpha(C.player.primary, 0.25),
    borderWidth: 1,
    borderColor: colorWithAlpha(C.player.primary, 0.5),
  },
  powerPipLit: {
    backgroundColor: C.player.primary,
    borderColor: C.player.primary,
  },
});
