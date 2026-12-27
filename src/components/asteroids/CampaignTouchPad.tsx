import { FC } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import type { TouchInputState } from "@arcadekernel/core";
import {
  TouchActionButton,
  TouchHoldButton,
  TouchVirtualJoystick,
} from "@/components/controls";
import { useTranslation } from "@/hooks/useTranslation";
import { colors, HUD_ACCENT_TOKENS, HUD_SURFACE_TOKENS, spacing, typography } from "@/theme";
import { hapticSelection } from "@/utils/haptics";

interface CampaignTouchPadProps {
  touchState: TouchInputState;
  isLandscape: boolean;
  showTouchControls: boolean;
  level: number;
  maxLevels: number;
  solarPhase: "calm" | "warn" | "flare";
  onPrevScenario: () => void;
  onNextScenario: () => void;
  onRestartScenario: () => void;
  onOpenSelector: () => void;
}

/**
 * Ergonomic small-screen Android control deck + QA quick-jump bar for `campaign20`.
 *
 * - Portrait: sits inside the dedicated bottom strip reserved via `controlsReservedHeight`
 *   so the 800x540 logical arena above has zero finger occlusion.
 * - Landscape: anchors joystick and thumb-arc buttons in lateral margins outside the
 *   centered arena.
 * - Zero React `setState`: all button/joystick inputs write directly to `TouchInputState`.
 */
export const CampaignTouchPad: FC<CampaignTouchPadProps> = ({
  touchState,
  isLandscape,
  showTouchControls,
  level,
  maxLevels,
  solarPhase,
  onPrevScenario,
  onNextScenario,
  onRestartScenario,
  onOpenSelector,
}) => {
  const { t } = useTranslation();
  const campaignCopy = t.asteroids.campaign;
  const badge = campaignCopy.hud.scenario_badge
    .replace("{level}", String(level))
    .replace("{max}", String(maxLevels));

  const showSolarAlert = !isLandscape && (solarPhase === "warn" || solarPhase === "flare");

  return (
    <View
      testID="campaign-control-deck"
      style={[styles.deck, isLandscape ? styles.deckLandscape : styles.deckPortrait]}
      pointerEvents="box-none"
    >
      {!isLandscape && (
        <View style={styles.portraitTopStrips}>
          {showSolarAlert ? (
            <View testID="campaign-solar-strip" style={styles.solarStrip}>
              <Text style={styles.solarStripText} numberOfLines={1}>
                {solarPhase === "flare"
                  ? campaignCopy.hud.solar_flare
                  : campaignCopy.hud.solar_warn}
              </Text>
            </View>
          ) : (
            <View style={styles.solarStripSpacer} />
          )}

          <View testID="campaign-qa-strip" style={styles.qaStrip}>
            <TouchableOpacity
              testID="campaign-qa-prev"
              style={styles.qaBtn}
              onPress={() => {
                hapticSelection();
                onPrevScenario();
              }}
              disabled={level <= 1}
              accessibilityRole="button"
              accessibilityLabel={campaignCopy.hud.qa_prev_a11y}
            >
              <Text style={[styles.qaBtnText, level <= 1 && styles.qaBtnDisabled]}>◀</Text>
            </TouchableOpacity>

            <TouchableOpacity
              testID="campaign-qa-badge"
              style={styles.qaCenterPill}
              onPress={() => {
                hapticSelection();
                onOpenSelector();
              }}
              accessibilityRole="button"
              accessibilityLabel={campaignCopy.hud.scenarios_a11y}
            >
              <Text style={styles.qaCenterText}>{badge}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              testID="campaign-qa-restart"
              style={styles.qaBtn}
              onPress={() => {
                hapticSelection();
                onRestartScenario();
              }}
              accessibilityRole="button"
              accessibilityLabel={campaignCopy.hud.restart_a11y}
            >
              <Text style={styles.qaBtnText}>↻</Text>
            </TouchableOpacity>

            <TouchableOpacity
              testID="campaign-qa-next"
              style={styles.qaBtn}
              onPress={() => {
                hapticSelection();
                onNextScenario();
              }}
              disabled={level >= maxLevels}
              accessibilityRole="button"
              accessibilityLabel={campaignCopy.hud.qa_next_a11y}
            >
              <Text style={[styles.qaBtnText, level >= maxLevels && styles.qaBtnDisabled]}>▶</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {showTouchControls && (
        <View
          testID="campaign-thumb-row"
          style={[styles.thumbRow, isLandscape && styles.thumbRowLandscape]}
          pointerEvents="box-none"
        >
          <View style={styles.joystickWrap}>
            <TouchVirtualJoystick
              touchState={touchState}
              floating={false}
              size={isLandscape ? 58 : 62}
              knobSize={24}
              deadZone={0.12}
              opacity={0.75}
              color={colors.cyan}
              activeColor={colors.gold}
            />
          </View>

          <View testID="campaign-thumb-arc" style={styles.arcCluster}>
            <View style={styles.arcUpperRow}>
              <TouchActionButton
                touchState={touchState}
                buttonName="hyperspace"
                label={campaignCopy.controls.hyperspace}
                size={48}
                borderColor={colors.pink}
                color={HUD_SURFACE_TOKENS.notificationBackground}
                pressedColor={HUD_ACCENT_TOKENS.cyanOverlay20}
                accessibilityLabel={campaignCopy.controls.hyperspace_a11y}
                labelStyle={styles.smallBtnLabel}
              />
              <TouchHoldButton
                touchState={touchState}
                buttonName="brake"
                label={campaignCopy.controls.brake}
                size={48}
                borderColor={colors.cyan}
                color={HUD_SURFACE_TOKENS.notificationBackground}
                pressedColor={HUD_ACCENT_TOKENS.cyanOverlay20}
                accessibilityLabel={campaignCopy.controls.brake_a11y}
                labelStyle={styles.smallBtnLabel}
              />
            </View>

            <View style={styles.arcLowerRow}>
              <TouchHoldButton
                touchState={touchState}
                buttonName="shield"
                label={campaignCopy.controls.shield}
                size={52}
                borderColor={colors.cyan}
                color={HUD_SURFACE_TOKENS.notificationBackground}
                pressedColor={HUD_ACCENT_TOKENS.cyanOverlay20}
                accessibilityLabel={campaignCopy.controls.shield_a11y}
                labelStyle={styles.mediumBtnLabel}
              />
              <TouchHoldButton
                touchState={touchState}
                buttonName="fire"
                label={campaignCopy.controls.fire}
                size={isLandscape ? 64 : 70}
                borderColor={colors.gold}
                color={HUD_SURFACE_TOKENS.notificationBackground}
                pressedColor={HUD_ACCENT_TOKENS.cyanOverlay20}
                textColor={colors.gold}
                accessibilityLabel={campaignCopy.controls.fire_a11y}
                labelStyle={styles.fireBtnLabel}
              />
            </View>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  deck: {
    width: "100%",
    justifyContent: "flex-end",
  },
  deckPortrait: {
    height: "100%",
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.xs,
    gap: 6,
  },
  deckLandscape: {
    height: "100%",
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  portraitTopStrips: {
    gap: 4,
  },
  solarStrip: {
    height: 24,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.warning,
    backgroundColor: HUD_SURFACE_TOKENS.notificationBackground,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.sm,
  },
  solarStripSpacer: {
    height: 24,
  },
  solarStripText: {
    color: colors.warning,
    fontFamily: typography.game,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  qaStrip: {
    height: 36,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  qaBtn: {
    minWidth: 44,
    height: 34,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: HUD_ACCENT_TOKENS.cyanOverlay20,
    backgroundColor: HUD_SURFACE_TOKENS.notificationBackground,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  qaBtnText: {
    color: colors.cyan,
    fontFamily: typography.game,
    fontSize: 13,
    fontWeight: "800",
  },
  qaBtnDisabled: {
    color: colors.textSecondary,
  },
  qaCenterPill: {
    height: 34,
    minWidth: 88,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.gold,
    backgroundColor: HUD_SURFACE_TOKENS.notificationBackground,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  qaCenterText: {
    color: colors.gold,
    fontFamily: typography.game,
    fontSize: 12,
    fontWeight: "800",
  },
  thumbRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    width: "100%",
    paddingHorizontal: 8,
  },
  thumbRowLandscape: {
    paddingHorizontal: 12,
  },
  joystickWrap: {
    paddingLeft: 4,
    paddingBottom: 4,
  },
  arcCluster: {
    alignItems: "flex-end",
    gap: 8,
  },
  arcUpperRow: {
    flexDirection: "row",
    gap: 10,
    paddingRight: 8,
  },
  arcLowerRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
  },
  smallBtnLabel: {
    fontSize: 9,
    fontWeight: "800",
  },
  mediumBtnLabel: {
    fontSize: 10,
    fontWeight: "800",
  },
  fireBtnLabel: {
    fontSize: 12,
    fontWeight: "900",
  },
});
