import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { useTranslation } from "@/hooks/useTranslation";
import { useGameTheme } from "@/hooks";
import { colors, semanticColors, HUD_SURFACE_TOKENS, OVERLAY_TOKENS } from "@/theme";
import { formatScore, formatLevel } from "../hud/GameHudTop";

interface GameOverOverlayProps {
  score: number;
  highScore: number;
  onRestart?: () => void;
  mode?: "deathmatch" | "story";
  level?: number;
}

export const GameOverOverlay: React.FC<GameOverOverlayProps> = ({ score, highScore, onRestart, mode, level }) => {
  const { t } = useTranslation();
  const { tokens, accentColors } = useGameTheme();

  const isNewRecord = score >= highScore;
  let endingText = isNewRecord ? "MISSION RECORD OVERRIDDEN." : `ARCHIVE RECORD: ${formatScore(highScore)}`;

  if (mode === "story" && level !== undefined) {
    if (level < 5) {
      endingText = "Tu señal se apagó en el cinturón Kepler-791. Helios Extractive borró todo registro de la ODISEA-7: el secreto murió contigo.";
    } else if (level <= 10) {
      endingText = "La caja negra fue transmitida, pero los drones de Helios interceptaron tu escape a un paso de la Tierra.";
    } else if (isNewRecord) {
      endingText = "La señal llegó a la Tierra. La verdad sobre Helios Extractive quedó expuesta. El archivo te identifica como el Fantasma de Kepler.";
    } else {
      endingText = "Te fusionaste con el enjambre. Tu eco seguirá orbitando Kepler-791, oculto entre las señales que Helios intenta borrar.";
    }
  }

  const handleRestart = () => {
    if (onRestart) onRestart();
  };

  return (
    <View style={styles.gameOverOverlay} accessibilityLiveRegion="assertive">
      <View style={styles.gameOverNoiseLine} />
      <View style={styles.gameOverTerminal}>
        <View style={styles.gameOverHeaderRow}>
          <Text style={styles.gameOverSystemLabel}>ODISEA-7 // TERMINAL</Text>
          <Text style={styles.gameOverErrorCode}>ERR.SIG-07</Text>
        </View>
        <View style={styles.gameOverDivider} />
        <Text style={styles.signalLostTitle}>SIGNAL LOST</Text>
        <Text style={styles.gameOverSubhead}>CONNECTION TERMINATED // KEPLER-791</Text>
        <View style={styles.gameOverDivider} />
        <Text style={styles.gameOverEndingText}>{endingText}</Text>
        <View style={styles.gameOverDivider} />
        <View style={styles.gameOverScoreRow}>
          <Text style={styles.gameOverScoreLabel}>FINAL SCORE</Text>
          <Text style={[styles.gameOverScoreValue, { color: accentColors.primary }]}>{formatScore(score)}</Text>
        </View>
        <View style={styles.gameOverScoreRow}>
          <Text style={styles.gameOverScoreLabel}>ARCHIVE RECORD</Text>
          <Text style={styles.gameOverScoreValue}>{formatScore(highScore)}</Text>
        </View>
        {isNewRecord && (
          <View style={styles.newRecordBanner}>
            <Text style={styles.newRecordText}>★ NEW ARCHIVE RECORD ★</Text>
          </View>
        )}
        {onRestart && (
          <TouchableOpacity
            style={styles.restartButton}
            onPress={handleRestart}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel={t.accessibility?.restart_game_label ?? "Restart"}
            accessibilityHint={t.accessibility?.restart_game_hint ?? "Restart the game"}
          >
            <Text style={styles.restartButtonText}>{t.common?.retry ?? "RETRY"}</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  gameOverOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: OVERLAY_TOKENS.scrim70,
    pointerEvents: "auto",
    paddingHorizontal: 20,
  },
  gameOverNoiseLine: {
    position: "absolute",
    top: "48%",
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: OVERLAY_TOKENS.dangerBorder34,
  },
  gameOverTerminal: {
    width: "100%",
    maxWidth: 700,
    backgroundColor: OVERLAY_TOKENS.panelStrong95,
    borderWidth: 1,
    borderColor: OVERLAY_TOKENS.dangerBorder34,
    paddingHorizontal: 28,
    paddingVertical: 24,
  },
  gameOverHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  gameOverSystemLabel: {
    color: HUD_SURFACE_TOKENS.textSecondary,
    fontFamily: "monospace",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.5,
  },
  gameOverErrorCode: {
    color: semanticColors.danger,
    fontFamily: "monospace",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.3,
  },
  gameOverDivider: {
    height: 1,
    backgroundColor: OVERLAY_TOKENS.dangerSurface30,
    marginVertical: 14,
  },
  signalLostTitle: {
    color: semanticColors.danger,
    fontFamily: "sans-serif-condensed",
    fontSize: 58,
    fontWeight: "900",
    letterSpacing: 5,
    textAlign: "center",
  },
  gameOverSubhead: {
    color: HUD_SURFACE_TOKENS.textSecondary,
    fontFamily: "monospace",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.6,
    textAlign: "center",
    marginTop: 3,
  },
  gameOverEndingText: {
    color: colors.white,
    fontFamily: "monospace",
    fontSize: 13,
    letterSpacing: 0.5,
    marginVertical: 10,
    textAlign: "center",
    lineHeight: 20,
  },
  gameOverScoreRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginVertical: 8,
  },
  gameOverScoreLabel: {
    color: HUD_SURFACE_TOKENS.textSecondary,
    fontFamily: "monospace",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
  },
  gameOverScoreValue: {
    color: semanticColors.system,
    fontFamily: "monospace",
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: 2,
  },
  newRecordBanner: {
    backgroundColor: OVERLAY_TOKENS.goldSurface15,
    borderWidth: 1,
    borderColor: semanticColors.boss,
    borderRadius: 4,
    padding: 12,
    marginVertical: 16,
    alignItems: "center",
  },
  newRecordText: {
    color: semanticColors.boss,
    fontFamily: "monospace",
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 2,
  },
  restartButton: {
    backgroundColor: semanticColors.danger,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 6,
    marginTop: 20,
    alignSelf: "center",
  },
  restartButtonText: {
    color: colors.white,
    fontWeight: "bold",
    fontFamily: "monospace",
    fontSize: 16,
  },
});

export default GameOverOverlay;