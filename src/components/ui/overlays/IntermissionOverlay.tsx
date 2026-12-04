import React from "react";
import { View, Text, StyleSheet, Animated } from "react-native";
import { useTranslation } from "@/hooks/useTranslation";
import { useGameTheme, useReduceMotion } from "@/hooks";
import { formatLevel } from "../hud/GameHudTop";

interface IntermissionOverlayProps {
  remaining: number;
  level: number;
  title?: string;
  message?: string;
}

export const IntermissionOverlay: React.FC<IntermissionOverlayProps> = ({ remaining, level, title, message }) => {
  const { t } = useTranslation();
  const { reduceMotion: themeReduceMotion } = useGameTheme();
  const reduceMotion = useReduceMotion() || themeReduceMotion;

  const nextSector = level + 1;
  const countdown = Math.max(0, Math.ceil(remaining));

  return (
    <Animated.View style={styles.centerOverlay} pointerEvents="none" accessibilityLiveRegion="polite" accessibilityLabel={`${title ?? "SECTOR CLEARED"}. Next sector ${formatLevel(nextSector)} in ${countdown} seconds`}>
      <View style={styles.cinematicLetterboxTop} />
      <View style={styles.cinematicLetterboxBottom} />
      <TechnicalRail color="success" label="SECTOR STATUS" />
      <TechnicalRail color="system" label="NAV VECTOR" align="right" />

      <Animated.View style={styles.intermissionFrame}>
        <TechnicalCorners color="success" />

        <View style={styles.intermissionTopRow}>
          <Text style={styles.intermissionSystemLabel}>ODISEA-7 // MISSION SYSTEM</Text>
          <Text style={styles.intermissionStatus}>STATUS // GREEN</Text>
        </View>

        <View style={styles.intermissionSuccessRule} />
        <Text style={styles.intermissionKicker}>COMBAT VECTOR COMPLETE</Text>
        <Text style={styles.intermissionTitle}>{title ?? "SECTOR CLEARED"}</Text>
        <Text style={styles.intermissionSub}>{message ?? "CALCULATING NEXT VECTOR..."}</Text>

        <View style={styles.intermissionRouteRow}>
          <View style={styles.routeNodeActive} />
          <View style={styles.routeLine} />
          <View style={styles.routeNodeActive} />
          <View style={styles.routeLineMuted} />
          <View style={styles.routeNodePending} />
        </View>

        <View style={styles.intermissionFooterRow}>
          <Text style={styles.intermissionFooterText}>NEXT // SECTOR {formatLevel(nextSector)}</Text>
          <Animated.Text key={`intermission-count-${countdown}`} style={styles.intermissionCountdown}>
            T-{String(countdown).padStart(2, "0")}
          </Animated.Text>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

// TechnicalRail component
function TechnicalRail({ color, label, align = "left" }: { color: string; label: string; align?: "left" | "right" }) {
  const { tokens } = useGameTheme();
  const colorValue = color === "system" ? tokens.semantic.system : color === "warning" ? tokens.semantic.warning : color === "success" ? tokens.semantic.success : color;

  return (
    <View style={[
      styles.technicalRail,
      align === "right" && styles.technicalRailRight,
    ]}>
      <Text style={[styles.technicalRailLabel, { color: colorValue }]}>{label}</Text>
      <View style={styles.technicalRailTicks}>
        {Array.from({ length: 7 }).map((_, index) => (
          <View
            key={`${label}-${index}`}
            style={[
              styles.technicalRailTick,
              { backgroundColor: colorValue, opacity: index % 3 === 0 ? 0.9 : 0.32 },
            ]}
          />
        ))}
      </View>
    </View>
  );
}

// TechnicalCorners component
function TechnicalCorners({ color, compact }: { color: string; compact?: boolean }) {
  const { tokens } = useGameTheme();
  const colorValue = color === "system" ? tokens.semantic.system : color === "warning" ? tokens.semantic.warning : color === "success" ? tokens.semantic.success : color;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={[styles.cornerMark, styles.cornerTopLeft, compact && styles.cornerMarkCompact, { borderColor: colorValue }]} />
      <View style={[styles.cornerMark, styles.cornerTopRight, compact && styles.cornerMarkCompact, { borderColor: colorValue }]} />
      <View style={[styles.cornerMark, styles.cornerBottomLeft, compact && styles.cornerMarkCompact, { borderColor: colorValue }]} />
      <View style={[styles.cornerMark, styles.cornerBottomRight, compact && styles.cornerMarkCompact, { borderColor: colorValue }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  centerOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 6, 6, 0.56)",
  },
  cinematicLetterboxTop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: "8%",
    backgroundColor: "rgba(0, 5, 5, 0.72)",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(243, 247, 246, 0.08)",
  },
  cinematicLetterboxBottom: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: "8%",
    backgroundColor: "rgba(0, 5, 5, 0.72)",
    borderTopWidth: 1,
    borderTopColor: "rgba(243, 247, 246, 0.08)",
  },
  technicalRail: {
    position: "absolute",
    left: 18,
    top: "27%",
    bottom: "27%",
    width: 18,
    alignItems: "center",
    justifyContent: "space-between",
  },
  technicalRailRight: {
    left: undefined,
    right: 18,
  },
  technicalRailLabel: {
    fontFamily: "monospace",
    fontSize: 7,
    fontWeight: "900",
    letterSpacing: 1.2,
    transform: [{ rotate: "-90deg" }],
    width: 110,
    textAlign: "center",
  },
  technicalRailTicks: {
    flex: 1,
    width: 12,
    marginTop: 20,
    marginBottom: 4,
    justifyContent: "space-around",
    alignItems: "center",
  },
  technicalRailTick: {
    width: 7,
    height: 1,
  },
  intermissionFrame: {
    width: "82%",
    maxWidth: 660,
    minHeight: 300,
    paddingHorizontal: 30,
    paddingVertical: 26,
    backgroundColor: "rgba(10, 14, 39, 0.92)",
    borderWidth: 1,
    borderColor: "rgba(103, 247, 167, 0.3)",
    overflow: "hidden",
  },
  intermissionTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  intermissionSystemLabel: {
    color: "#CCCCCC",
    fontFamily: "monospace",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.4,
  },
  intermissionStatus: {
    color: "#67F7A7",
    fontFamily: "monospace",
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 1.2,
  },
  intermissionSuccessRule: {
    width: "100%",
    height: 1,
    backgroundColor: "rgba(103, 247, 167, 0.32)",
    marginTop: 13,
    marginBottom: 20,
  },
  intermissionKicker: {
    color: "#67F7A7",
    fontFamily: "sans-serif-condensed",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 2,
    textAlign: "center",
    marginBottom: 7,
  },
  intermissionTitle: {
    color: "#67F7A7",
    fontFamily: "sans-serif-condensed",
    fontSize: 42,
    fontWeight: "900",
    letterSpacing: 3.4,
    textAlign: "center",
  },
  intermissionSub: {
    color: "#CCCCCC",
    fontFamily: "monospace",
    fontSize: 12,
    letterSpacing: 1.4,
    marginTop: 12,
    textAlign: "center",
  },
  intermissionRouteRow: {
    width: "72%",
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    marginTop: 26,
  },
  routeNodeActive: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#67F7A7",
  },
  routeNodePending: {
    width: 7,
    height: 7,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: "#00E8D2",
    backgroundColor: "rgba(0, 232, 210, 0.08)",
  },
  routeLine: {
    flex: 1,
    height: 1,
    backgroundColor: "rgba(103, 247, 167, 0.5)",
  },
  routeLineMuted: {
    flex: 1,
    height: 1,
    backgroundColor: "rgba(0, 232, 210, 0.18)",
  },
  intermissionFooterRow: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginTop: 22,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(243, 247, 246, 0.08)",
  },
  intermissionFooterText: {
    color: "#CCCCCC",
    fontFamily: "monospace",
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 1.3,
  },
  intermissionCountdown: {
    color: "#00E8D2",
    fontFamily: "monospace",
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 1.6,
  },
  cornerMark: {
    position: "absolute",
    width: 14,
    height: 14,
    opacity: 0.68,
  },
  cornerMarkCompact: {
    width: 8,
    height: 8,
    opacity: 0.5,
  },
  cornerTopLeft: {
    top: 5,
    left: 5,
    borderTopWidth: 1,
    borderLeftWidth: 1,
  },
  cornerTopRight: {
    top: 5,
    right: 5,
    borderTopWidth: 1,
    borderRightWidth: 1,
  },
  cornerBottomLeft: {
    bottom: 5,
    left: 5,
    borderBottomWidth: 1,
    borderLeftWidth: 1,
  },
  cornerBottomRight: {
    right: 5,
    bottom: 5,
    borderRightWidth: 1,
    borderBottomWidth: 1,
  },
});

export default IntermissionOverlay;