import React, { useEffect } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Animated } from "react-native";
import { useTranslation } from "@/hooks/useTranslation";
import { useGameTheme, useReduceMotion } from "@/hooks";

interface ContinueOverlayProps {
  continueCountdownRemaining: number;
  continuesRemaining: number;
  onContinue?: () => void;
  onRestart?: () => void;
}

export const ContinueOverlay: React.FC<ContinueOverlayProps> = ({
  continueCountdownRemaining,
  continuesRemaining,
  onContinue,
  onRestart,
}) => {
  const { t } = useTranslation();
  const { reduceMotion: themeReduceMotion } = useGameTheme();
  const reduceMotion = useReduceMotion() || themeReduceMotion;

  const countdown = Math.max(0, Math.ceil(continueCountdownRemaining));
  const countdownScale = React.useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (reduceMotion) return;
    countdownScale.setValue(1);
    Animated.sequence([
      Animated.timing(countdownScale, { toValue: 1.18, duration: 150, useNativeDriver: true }),
      Animated.timing(countdownScale, { toValue: 1, duration: 150, useNativeDriver: true }),
    ]).start();
  }, [countdown, countdownScale, reduceMotion]);

  const animatedCountdownStyle = {
    transform: [{ scale: countdownScale }],
  };

  const handleContinue = () => {
    if (onContinue) onContinue();
  };

  const handleRestart = () => {
    if (onRestart) onRestart();
  };

  return (
    <Animated.View style={styles.continueOverlay} pointerEvents="auto">
      <Text style={styles.systemEyebrow}>EMERGENCY RECOVERY // ODISEA-7</Text>
      <Text style={styles.continueText}>RESTORE PILOT LINK?</Text>
      <Animated.Text key={`continue-count-${countdown}`} style={[styles.continueCountdown, animatedCountdownStyle]}>
        {String(countdown).padStart(2, "0")}
      </Animated.Text>
      <View style={styles.continueButtonRow}>
        <TouchableOpacity
          style={styles.reconnectButton}
          onPress={handleContinue}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel={`Reconnect pilot (${continuesRemaining} credits)`}
          accessibilityHint="Use a continue credit to restore pilot link"
        >
          <View style={styles.reconnectBadgePill}>
            <Text style={styles.reconnectBadgeText}>▶</Text>
          </View>
          <Text style={styles.reconnectButtonText}>RECONNECT [{continuesRemaining}]</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.abortButton}
          onPress={handleRestart}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Abort mission"
          accessibilityHint="Return to main menu"
        >
          <View style={styles.abortOctagonIcon}>
            <Text style={styles.abortIconText}>✕</Text>
          </View>
          <Text style={styles.abortButtonText}>ABORT MISSION</Text>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  continueOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 5, 5, 0.9)",
    pointerEvents: "auto",
  },
  systemEyebrow: {
    color: "#CCCCCC",
    fontFamily: "monospace",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.6,
    marginBottom: 16,
  },
  continueText: {
    color: "#FFFFFF",
    fontFamily: "sans-serif-condensed",
    fontSize: 38,
    fontWeight: "900",
    letterSpacing: 2.6,
    marginTop: 16,
  },
  continueCountdown: {
    color: "#FF315B",
    fontFamily: "monospace",
    fontSize: 74,
    fontWeight: "900",
    marginVertical: 22,
  },
  continueButtonRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  reconnectButton: {
    backgroundColor: "#00E8D2",
    borderWidth: 2,
    borderColor: "#00E8D2",
    borderRadius: 20,
    paddingHorizontal: 22,
    paddingVertical: 12,
    minHeight: 52,
    marginHorizontal: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  reconnectBadgePill: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#0A0E27",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },
  reconnectBadgeText: {
    color: "#00E8D2",
    fontSize: 10,
    fontWeight: "900",
  },
  reconnectButtonText: {
    color: "#0A0E27",
    fontFamily: "monospace",
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 1.2,
  },
  abortButton: {
    backgroundColor: "rgba(255, 49, 91, 0.06)",
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: "#FF315B",
    borderRadius: 4,
    paddingHorizontal: 20,
    paddingVertical: 12,
    minHeight: 52,
    marginHorizontal: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  abortOctagonIcon: {
    width: 22,
    height: 22,
    borderWidth: 1,
    borderColor: "#FF315B",
    backgroundColor: "rgba(255, 49, 91, 0.2)",
    transform: [{ rotate: "45deg" }],
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  abortIconText: {
    color: "#FF315B",
    fontSize: 10,
    fontWeight: "900",
    transform: [{ rotate: "-45deg" }],
  },
  abortButtonText: {
    color: "#FF315B",
    fontFamily: "monospace",
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
});

export default ContinueOverlay;