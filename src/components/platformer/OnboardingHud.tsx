import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import type { PlatformerOnboardingHudTokens } from "../../games/platformer/mods/types";
import type { OnboardingHintKind } from "../../games/platformer/systems/OnboardingSegmentSystem";
import { spacing, typography } from "../../theme";
import {
  formatOnboardingControlsItems,
  formatOnboardingProgressLabel,
  OnboardingControlLabels,
  OnboardingInputMethod
} from "./OnboardingHudLogic";

export interface OnboardingProgressBadgeProps {
  template: string;
  segmentIndex: number;
  totalSegments: number;
  mechanicLabel?: string;
  progress: number;
  tokens: PlatformerOnboardingHudTokens;
}

export function OnboardingProgressBadge({
  template,
  segmentIndex,
  totalSegments,
  mechanicLabel,
  progress,
  tokens
}: OnboardingProgressBadgeProps) {
  const label = formatOnboardingProgressLabel(template, segmentIndex, totalSegments, mechanicLabel);
  const pct = Math.min(
    100,
    Math.max(0, Math.round(((segmentIndex + progress) / Math.max(1, totalSegments)) * 100))
  );

  return (
    <View
      style={[
        styles.progressBadge,
        {
          backgroundColor: tokens.panelBackground,
          borderColor: tokens.panelBorder
        }
      ]}
      accessibilityRole="text"
      accessibilityLabel={label}
      accessibilityLiveRegion="polite"
    >
      <Text style={[styles.progressText, { color: tokens.panelText }]} numberOfLines={1}>
        {label}
      </Text>
      <View style={[styles.progressTrack, { backgroundColor: tokens.progressTrack }]}>
        <View
          style={[
            styles.progressFill,
            { backgroundColor: tokens.progressFill, width: `${pct}%` }
          ]}
        />
      </View>
    </View>
  );
}

export interface OnboardingSkipButtonProps {
  label: string;
  accessibilityLabel: string;
  tokens: PlatformerOnboardingHudTokens;
  onPress: () => void;
}

export function OnboardingSkipButton({
  label,
  accessibilityLabel,
  tokens,
  onPress
}: OnboardingSkipButtonProps) {
  return (
    <TouchableOpacity
      style={[
        styles.skipButton,
        {
          backgroundColor: tokens.skipBackground,
          borderColor: tokens.skipBorder
        }
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
    >
      <Text style={[styles.skipButtonText, { color: tokens.skipText }]} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

export interface OnboardingMenuButtonProps {
  label: string;
  accessibilityLabel: string;
  accessibilityHint: string;
  tokens: PlatformerOnboardingHudTokens;
  onPress: () => void;
}

export function OnboardingMenuButton({
  label,
  accessibilityLabel,
  accessibilityHint,
  tokens,
  onPress
}: OnboardingMenuButtonProps) {
  return (
    <TouchableOpacity
      style={[
        styles.menuButton,
        {
          backgroundColor: tokens.skipBackground,
          borderColor: tokens.skipBorder
        }
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
    >
      <Text style={[styles.menuButtonText, { color: tokens.skipText }]} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

export interface OnboardingControlsReminderProps {
  allowedInputs?: readonly string[];
  inputMethod: OnboardingInputMethod;
  labels: OnboardingControlLabels;
  activeHint?: { readonly type: OnboardingHintKind; readonly segmentId: string } | null;
  tokens: PlatformerOnboardingHudTokens;
  reducedMotion?: boolean;
}

export function OnboardingControlsReminder({
  allowedInputs,
  inputMethod,
  labels,
  activeHint,
  tokens,
  reducedMotion = false
}: OnboardingControlsReminderProps) {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const items = formatOnboardingControlsItems(allowedInputs, inputMethod, labels, activeHint);
  const hasPulsingItem = items.some((item) => item.isPulsing);

  useEffect(() => {
    if (!hasPulsingItem || reducedMotion) {
      pulseAnim.setValue(1);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.15,
          duration: 500,
          useNativeDriver: true
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true
        })
      ])
    );
    loop.start();
    return () => {
      loop.stop();
      pulseAnim.setValue(1);
    };
  }, [hasPulsingItem, reducedMotion, pulseAnim]);

  return (
    <View
      style={[
        styles.controlsPanel,
        {
          backgroundColor: tokens.panelBackground,
          borderColor: tokens.panelBorder
        }
      ]}
      pointerEvents="none"
    >
      {items.map((item, idx) => (
        <View key={item.id} style={styles.controlsItemRow}>
          {idx > 0 ? (
            <Text style={[styles.controlsSeparator, { color: tokens.panelMutedText }]}>|</Text>
          ) : null}
          <Animated.View
            style={[
              styles.keycapBadge,
              {
                borderColor: item.isPulsing ? tokens.accentPrimary : tokens.panelBorder,
                borderWidth: item.isPulsing ? 2 : 1,
                transform: item.isPulsing && !reducedMotion ? [{ scale: pulseAnim }] : undefined
              }
            ]}
          >
            <Text style={[styles.keycapText, { color: tokens.panelText }]}>{item.glyph}</Text>
          </Animated.View>
          <Text style={[styles.controlsLabel, { color: tokens.panelText }]}>{item.label}</Text>
        </View>
      ))}
    </View>
  );
}

export interface OnboardingHintOverlayProps {
  hint: {
    readonly type: OnboardingHintKind;
    readonly keyboardText: string;
    readonly touchText: string;
  };
  inputMethod: OnboardingInputMethod;
  tokens: PlatformerOnboardingHudTokens;
  reducedMotion?: boolean;
}

export function OnboardingHintOverlay({
  hint,
  inputMethod,
  tokens,
  reducedMotion = false
}: OnboardingHintOverlayProps) {
  const hintText = inputMethod === "touch" ? hint.touchText : hint.keyboardText;

  return (
    <View
      style={[
        styles.hintCard,
        {
          backgroundColor: tokens.panelBackground,
          borderColor: tokens.panelBorder
        }
      ]}
      pointerEvents="none"
      accessibilityLiveRegion="polite"
    >
      {hint.type === "timing" ? (
        <View style={[styles.timingTrack, { borderColor: tokens.timingZoneBorder }]}>
          <View
            style={[
              styles.timingSweetSpot,
              {
                backgroundColor: tokens.timingZoneFill,
                borderColor: tokens.timingZoneBorder
              }
            ]}
          >
            {/* Non-color hatch cue for grayscale / colorblind distinguishability */}
            <Text style={[styles.timingHatchText, { color: tokens.timingZoneBorder }]}>///</Text>
          </View>
        </View>
      ) : (
        <Text style={[styles.hintGlyph, { color: tokens.accentPrimary }]}>
          {hint.type === "arrow" ? "➜" : hint.type === "ghost_trail" ? "◠" : "◉"}
        </Text>
      )}
      <Text style={[styles.hintCopy, { color: tokens.panelText }]} numberOfLines={2}>
        {hintText}
      </Text>
      {reducedMotion ? null : null}
    </View>
  );
}

export interface OnboardingPauseModalProps {
  title: string;
  resumeLabel: string;
  restartLabel: string;
  exitLabel: string;
  tokens: PlatformerOnboardingHudTokens;
  onResume: () => void;
  onRestart: () => void;
  onExitMenu: () => void;
}

export function OnboardingPauseModal({
  title,
  resumeLabel,
  restartLabel,
  exitLabel,
  tokens,
  onResume,
  onRestart,
  onExitMenu
}: OnboardingPauseModalProps) {
  return (
    <View style={[styles.modalScrim, { backgroundColor: tokens.modalScrim }]} accessibilityViewIsModal>
      <View
        style={[
          styles.modalCard,
          {
            backgroundColor: tokens.modalSurface,
            borderColor: tokens.modalBorder
          }
        ]}
      >
        <Text style={[styles.modalTitle, { color: tokens.panelText }]}>{title}</Text>
        <View style={styles.modalActions}>
          <TouchableOpacity
            style={[
              styles.modalButton,
              styles.modalButtonPrimary,
              {
                backgroundColor: tokens.panelBackground,
                borderColor: tokens.accentPrimary
              }
            ]}
            onPress={onResume}
            accessibilityRole="button"
            accessibilityLabel={resumeLabel}
          >
            <Text style={[styles.modalButtonText, { color: tokens.panelText }]}>{resumeLabel}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.modalButton,
              {
                backgroundColor: tokens.panelBackground,
                borderColor: tokens.modalBorder
              }
            ]}
            onPress={onRestart}
            accessibilityRole="button"
            accessibilityLabel={restartLabel}
          >
            <Text style={[styles.modalButtonText, { color: tokens.panelText }]}>{restartLabel}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.modalButton,
              {
                backgroundColor: tokens.panelBackground,
                borderColor: tokens.accentDanger
              }
            ]}
            onPress={onExitMenu}
            accessibilityRole="button"
            accessibilityLabel={exitLabel}
          >
            <Text style={[styles.modalButtonText, { color: tokens.dangerText }]}>{exitLabel}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

export interface OnboardingSkipModalProps {
  title: string;
  body: string;
  replayNote: string;
  cancelLabel: string;
  cancelAccessibilityLabel: string;
  confirmLabel: string;
  confirmAccessibilityLabel: string;
  tokens: PlatformerOnboardingHudTokens;
  onCancel: () => void;
  onConfirmSkip: () => void;
}

export function OnboardingSkipModal({
  title,
  body,
  replayNote,
  cancelLabel,
  cancelAccessibilityLabel,
  confirmLabel,
  confirmAccessibilityLabel,
  tokens,
  onCancel,
  onConfirmSkip
}: OnboardingSkipModalProps) {
  return (
    <View style={[styles.modalScrim, { backgroundColor: tokens.modalScrim }]} accessibilityViewIsModal>
      <View
        style={[
          styles.modalCard,
          {
            backgroundColor: tokens.modalSurface,
            borderColor: tokens.modalBorder
          }
        ]}
      >
        <Text style={[styles.modalTitle, { color: tokens.panelText }]}>{title}</Text>
        <Text style={[styles.modalBody, { color: tokens.panelText }]}>{body}</Text>
        <View style={styles.modalActions}>
          <TouchableOpacity
            style={[
              styles.modalButton,
              styles.modalButtonPrimary,
              {
                backgroundColor: tokens.panelBackground,
                borderColor: tokens.modalBorder
              }
            ]}
            onPress={onCancel}
            accessibilityRole="button"
            accessibilityLabel={cancelAccessibilityLabel}
          >
            <Text style={[styles.modalButtonText, { color: tokens.panelText }]}>{cancelLabel}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.modalButton,
              {
                backgroundColor: tokens.panelBackground,
                borderColor: tokens.accentDanger
              }
            ]}
            onPress={onConfirmSkip}
            accessibilityRole="button"
            accessibilityLabel={confirmAccessibilityLabel}
          >
            <Text style={[styles.modalButtonText, { color: tokens.dangerText }]}>
              {confirmLabel}
            </Text>
          </TouchableOpacity>
        </View>
        <Text style={[styles.modalFooterNote, { color: tokens.panelMutedText }]}>{replayNote}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  progressBadge: {
    borderWidth: 1.5,
    borderRadius: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    maxWidth: 320
  },
  progressText: {
    fontFamily: typography.game,
    fontSize: 11,
    fontWeight: typography.weights.bold
  },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    marginTop: 4,
    overflow: "hidden"
  },
  progressFill: {
    height: "100%",
    borderRadius: 2
  },
  skipButton: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1.5,
    borderRadius: 6,
    paddingHorizontal: spacing.md
  },
  skipButtonText: {
    fontFamily: typography.game,
    fontSize: 11,
    fontWeight: typography.weights.bold
  },
  menuButton: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1.5,
    borderRadius: 6,
    paddingHorizontal: spacing.md,
    marginRight: spacing.xs
  },
  menuButtonText: {
    fontFamily: typography.game,
    fontSize: 10,
    fontWeight: typography.weights.bold
  },
  controlsPanel: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderRadius: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    gap: spacing.xs
  },
  controlsItemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs
  },
  controlsSeparator: {
    fontFamily: typography.game,
    fontSize: 11,
    marginHorizontal: 2
  },
  keycapBadge: {
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2
  },
  keycapText: {
    fontFamily: typography.game,
    fontSize: 10,
    fontWeight: typography.weights.bold
  },
  controlsLabel: {
    fontFamily: typography.game,
    fontSize: 11
  },
  hintCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderWidth: 1.5,
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    maxWidth: 420
  },
  hintGlyph: {
    fontFamily: typography.game,
    fontSize: 14,
    fontWeight: typography.weights.bold
  },
  hintCopy: {
    fontFamily: typography.game,
    fontSize: 11,
    flexShrink: 1
  },
  timingTrack: {
    width: 64,
    height: 16,
    borderWidth: 1.5,
    borderRadius: 3,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden"
  },
  timingSweetSpot: {
    width: 24,
    height: "100%",
    borderLeftWidth: 2,
    borderRightWidth: 2,
    justifyContent: "center",
    alignItems: "center"
  },
  timingHatchText: {
    fontFamily: typography.game,
    fontSize: 9,
    fontWeight: typography.weights.bold
  },
  modalScrim: {
    ...StyleSheet.absoluteFill,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.xl,
    zIndex: 30
  },
  modalCard: {
    width: "100%",
    maxWidth: 380,
    borderWidth: 2,
    borderRadius: 10,
    padding: spacing.xl,
    alignItems: "center"
  },
  modalTitle: {
    fontFamily: typography.game,
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.bold,
    marginBottom: spacing.sm,
    textAlign: "center"
  },
  modalBody: {
    fontFamily: typography.game,
    fontSize: typography.sizes.sm,
    marginBottom: spacing.lg,
    textAlign: "center"
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "center",
    gap: spacing.md,
    marginTop: spacing.sm
  },
  modalButton: {
    minWidth: 120,
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1.5,
    borderRadius: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm
  },
  modalButtonPrimary: {
    borderWidth: 2
  },
  modalButtonText: {
    fontFamily: typography.game,
    fontSize: 12,
    fontWeight: typography.weights.bold
  },
  modalFooterNote: {
    fontFamily: typography.game,
    fontSize: 10,
    marginTop: spacing.md,
    textAlign: "center"
  }
});
