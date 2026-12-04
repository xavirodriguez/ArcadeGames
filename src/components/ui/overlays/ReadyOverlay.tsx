import React, { useEffect } from "react";
import { View, Text, StyleSheet, Animated } from "react-native";
import { useTranslation } from "@/hooks/useTranslation";
import { useGameTheme, useReduceMotion } from "@/hooks";
import { formatLevel } from "../hud/GameHudTop";
import { withSpring, withSequence } from "react-native-reanimated";

interface ReadyOverlayProps {
  remaining: number;
  level: number;
  message?: string;
}

export const ReadyOverlay: React.FC<ReadyOverlayProps> = ({ remaining, level, message }) => {
  const { t } = useTranslation();
  const { reduceMotion: themeReduceMotion } = useGameTheme();
  const reduceMotion = useReduceMotion() || themeReduceMotion;

  const countdown = Math.max(0, Math.ceil(remaining));
  const ringScale = React.useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (reduceMotion) return;
    ringScale.setValue(1);
    Animated.sequence([
      Animated.timing(ringScale, { toValue: 1.18, duration: 150, useNativeDriver: true }),
      Animated.timing(ringScale, { toValue: 1, duration: 150, useNativeDriver: true }),
    ]).start();
  }, [countdown, ringScale, reduceMotion]);

  const animatedRingStyle = {
    transform: [{ scale: ringScale }],
  };

  return (
    <Animated.View style={styles.centerOverlay} pointerEvents="none" accessibilityLiveRegion="polite" accessibilityLabel={`Sector ${formatLevel(level)} ${message ?? "HOSTILES INBOUND"}. Ready in ${countdown} seconds`}>
      <View style={styles.cinematicLetterboxTop} />
      <View style={styles.cinematicLetterboxBottom} />
      <TechnicalRail color="system" label="COMBAT BUS A" />
      <TechnicalRail color="warning" label="THREAT LOCK" align="right" />

      <View style={styles.readyFrame}>
        <TechnicalCorners color="system" />

        <View style={styles.readyTopLine}>
          <Text style={styles.systemEyebrow}>ODISEA-7 // COMBAT SYSTEM</Text>
          <Text style={styles.systemCode}>HX-791-{formatLevel(level)}</Text>
        </View>

        <View style={styles.systemDivider} />

        <View style={styles.readyMissionRow}>
          <Text style={styles.readySector}>SECTOR {formatLevel(level)}</Text>
          <Text style={styles.readyAlert}>WARNING // CONTACT</Text>
        </View>

        <Text style={styles.readyTitle}>{message ?? "HOSTILES INBOUND"}</Text>

        <View style={styles.countdownStage}>
          <View style={styles.countdownHairline} />
          <Animated.View style={[styles.readyPulseRing, animatedRingStyle]}>
            <Animated.Text key={`ready-count-${countdown}`} style={styles.readyTimer}>
              {String(countdown).padStart(2, "0")}
            </Animated.Text>
          </Animated.View>
          <View style={styles.countdownHairline} />
        </View>

        <View style={styles.readyStatusRow}>
          <Text style={styles.readyFooter}>TARGETING ARRAY</Text>
          <View style={styles.readyStatusBars}>
            <View style={styles.statusBarOn} />
            <View style={styles.statusBarOn} />
            <View style={styles.statusBarOn} />
            <View style={styles.statusBarOn} />
            <View style={styles.statusBarOff} />
          </View>
          <Text style={styles.readyFooter}>SYNC 84%</Text>
        </View>

        <View style={styles.readySweepLine} />
      </View>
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
  systemEyebrow: {
    color: "#CCCCCC",
    fontFamily: "monospace",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.6,
  },
  systemCode: {
    color: "#F6C85F",
    fontFamily: "monospace",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  systemDivider: {
    width: "100%",
    height: 1,
    backgroundColor: "rgba(0, 232, 210, 0.32)",
    marginVertical: 14,
  },
  readyFrame: {
    width: "82%",
    maxWidth: 650,
    minHeight: 310,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(1, 12, 12, 0.8)",
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "rgba(0, 232, 210, 0.32)",
    paddingHorizontal: 28,
    paddingVertical: 24,
  },
  readyTopLine: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  readyMissionRow: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  readySector: {
    color: "#F6C85F",
    fontFamily: "monospace",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 3,
  },
  readyAlert: {
    color: "#F6C85F",
    fontFamily: "monospace",
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 1.1,
  },
  readyTitle: {
    color: "#FFFFFF",
    fontFamily: "sans-serif-condensed",
    fontSize: 37,
    fontWeight: "900",
    letterSpacing: 3.5,
    textAlign: "center",
  },
  countdownStage: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 8,
  },
  countdownHairline: {
    flex: 1,
    height: 1,
    backgroundColor: "rgba(0, 232, 210, 0.22)",
  },
  readyTimer: {
    color: "#00E8D2",
    fontFamily: "monospace",
    fontSize: 82,
    fontWeight: "900",
    letterSpacing: -2,
    marginHorizontal: 22,
  },
  readyStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 4,
  },
  readyFooter: {
    color: "#CCCCCC",
    fontFamily: "monospace",
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 1.2,
  },
  readyStatusBars: {
    flexDirection: "row",
    marginHorizontal: 9,
  },
  statusBarOn: {
    width: 16,
    height: 3,
    backgroundColor: "#00E8D2",
    marginHorizontal: 1,
  },
  statusBarOff: {
    width: 16,
    height: 3,
    backgroundColor: "rgba(0, 232, 210, 0.08)",
    marginHorizontal: 1,
  },
  readySweepLine: {
    position: "absolute",
    left: 28,
    right: 28,
    bottom: 14,
    height: 1,
    backgroundColor: "rgba(0, 232, 210, 0.16)",
  },
  readyPulseRing: {
    paddingHorizontal: 16,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(0, 232, 210, 0.4)",
    backgroundColor: "rgba(0, 232, 210, 0.06)",
    alignItems: "center",
    justifyContent: "center",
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

export default ReadyOverlay;