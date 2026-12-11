import React, { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  findNodeHandle
} from "react-native";
import type { PlatformerOnboardingHudTokens } from "../../games/platformer/mods/types";
import type { OnboardingHintKind } from "../../games/platformer/systems/OnboardingSegmentSystem";
import { spacing, typography } from "../../theme";
import { useOptionalGameLayoutShell } from "../ui/GameLayoutShell";
import {
  formatOnboardingControlsItems,
  formatOnboardingControlsSummary,
  formatOnboardingProgressLabel,
  OnboardingControlLabels,
  OnboardingInputMethod
} from "./OnboardingHudLogic";

function focusControlNode(node: unknown): void {
  if (!node) return;
  if (Platform.OS === "web") {
    const webNode = node as { focus?: () => void };
    if (typeof webNode.focus === "function") {
      webNode.focus();
    }
    return;
  }
  const handle = findNodeHandle(node as Parameters<typeof findNodeHandle>[0]);
  if (handle !== null) {
    AccessibilityInfo.setAccessibilityFocus?.(handle);
  }
}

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
  const shell = useOptionalGameLayoutShell();
  const isCompact = shell?.isCompact ?? false;
  const baseLabel = formatOnboardingProgressLabel(template, segmentIndex, totalSegments, undefined);
  const fullLabel = formatOnboardingProgressLabel(template, segmentIndex, totalSegments, mechanicLabel);
  const cleanMechanic = mechanicLabel?.trim();
  const pct = Math.min(
    100,
    Math.max(0, Math.round(((segmentIndex + progress) / Math.max(1, totalSegments)) * 100))
  );

  return (
    <View
      style={[
        styles.progressBadge,
        isCompact && styles.progressBadgeCompact,
        {
          backgroundColor: tokens.panelBackground,
          borderColor: tokens.panelBorder
        }
      ]}
      accessible={true}
      accessibilityRole="progressbar"
      accessibilityLabel={fullLabel}
      accessibilityValue={{ min: 0, max: 100, now: pct }}
    >
      <Text
        style={[
          styles.progressText,
          isCompact && styles.progressTextCompact,
          { color: tokens.panelText }
        ]}
        numberOfLines={1}
      >
        {baseLabel}
        {cleanMechanic ? (
          <Text style={{ color: tokens.panelMutedText }}>{` · ${cleanMechanic}`}</Text>
        ) : null}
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
  isDesktop?: boolean;
  onPress: () => void;
}

export function OnboardingSkipButton({
  label,
  accessibilityLabel,
  tokens,
  isDesktop = false,
  onPress
}: OnboardingSkipButtonProps) {
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);

  const isHovered = hovered && Platform.OS === "web";

  return (
    <TouchableOpacity
        style={[
          styles.skipButton,
          {
            backgroundColor: pressed
              ? tokens.accentDanger
              : isHovered
                ? tokens.panelBackground
                : tokens.skipBackground,
            borderColor: pressed
              ? tokens.accentDanger
              : focused
                ? tokens.accentPrimary
                : isHovered
                  ? tokens.accentDanger
                  : tokens.skipBorder,
            borderWidth: focused ? 2.5 : 1.5,
            opacity: pressed
              ? 1
              : isDesktop && !focused && !hovered
                ? 0.8
                : 1
          }
        ]}
        onPress={onPress}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ selected: focused }}
        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
      >
        <Text
          style={[
            styles.skipButtonText,
            { color: pressed ? tokens.skipBackground : tokens.skipText }
          ]}
          numberOfLines={1}
        >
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
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);

  const isHovered = hovered && Platform.OS === "web";

  return (
    <TouchableOpacity
        style={[
          styles.menuButton,
          {
            backgroundColor: pressed
              ? tokens.accentDanger
              : isHovered
                ? tokens.panelBackground
                : tokens.skipBackground,
            borderColor: pressed
              ? tokens.accentDanger
              : focused
                ? tokens.accentPrimary
                : isHovered
                  ? tokens.accentDanger
                  : tokens.skipBorder,
            borderWidth: focused ? 2.5 : 1.5,
            opacity: pressed ? 1 : 1
          }
        ]}
        onPress={onPress}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ selected: focused }}
        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
      >
        <Text
          style={[
            styles.menuButtonText,
            { color: pressed ? tokens.skipBackground : tokens.skipText }
          ]}
          numberOfLines={1}
        >
          {label}
        </Text>
      </TouchableOpacity>
  );
}

export interface OnboardingControlsReminderProps {
  allowedInputs?: readonly string[];
  inputMethod: OnboardingInputMethod;
  labels: OnboardingControlLabels;
  summaryPrefix?: string;
  activeHint?: { readonly type: OnboardingHintKind; readonly segmentId: string } | null;
  tokens: PlatformerOnboardingHudTokens;
  reducedMotion?: boolean;
}

export function OnboardingControlsReminder({
  allowedInputs,
  inputMethod,
  labels,
  summaryPrefix = "",
  activeHint,
  tokens,
  reducedMotion = false
}: OnboardingControlsReminderProps) {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const items = formatOnboardingControlsItems(allowedInputs, inputMethod, labels, activeHint);
  const hasPulsingItem = items.some((item) => item.isPulsing);
  const summaryLabel = formatOnboardingControlsSummary(summaryPrefix, items);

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
      accessible={true}
      accessibilityRole="text"
      accessibilityLabel={summaryLabel}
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
  /** World-space X of the hint target (from OnboardingActiveHint.worldX) */
  worldX: number;
  /** World-space Y of the hint target (from OnboardingActiveHint.worldY) */
  worldY: number;
  /** Camera viewport center X (from Camera2DComponent.x) */
  cameraX: number;
  /** Camera viewport center Y (from Camera2DComponent.y) */
  cameraY: number;
  /** Camera zoom magnification (from Camera2DComponent.zoom) */
  cameraZoom: number;
  /** Viewport width (fieldRect.width) */
  viewportWidth: number;
  /** Viewport height (fieldRect.height) */
  viewportHeight: number;
}

export function OnboardingHintOverlay({
  hint,
  inputMethod,
  tokens,
  reducedMotion = false,
  worldX,
  worldY,
  cameraX,
  cameraY,
  cameraZoom,
  viewportWidth,
  viewportHeight
}: OnboardingHintOverlayProps) {
  const hintText = inputMethod === "touch" ? hint.touchText : hint.keyboardText;
  const bobAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;

  // World-to-screen projection: position hint relative to the fieldRect origin
  const screenX = (worldX - cameraX) * cameraZoom + viewportWidth / 2;
  const screenY = (worldY - cameraY) * cameraZoom + viewportHeight / 2;

  useEffect(() => {
    if (reducedMotion) {
      fadeAnim.setValue(1);
      bobAnim.setValue(0);
      return;
    }

    fadeAnim.setValue(0);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 150,
      useNativeDriver: true
    }).start();

    if (hint.type !== "arrow") {
      bobAnim.setValue(0);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bobAnim, {
          toValue: 4,
          duration: 400,
          useNativeDriver: true
        }),
        Animated.timing(bobAnim, {
          toValue: 0,
          duration: 400,
          useNativeDriver: true
        })
      ])
    );
    loop.start();
    return () => {
      loop.stop();
      bobAnim.setValue(0);
    };
  }, [hint.type, hintText, reducedMotion, bobAnim, fadeAnim]);

  return (
    <Animated.View
      style={[
        styles.hintCard,
        {
          backgroundColor: tokens.panelBackground,
          borderColor: tokens.panelBorder,
          opacity: fadeAnim,
          position: "absolute",
          left: screenX,
          top: screenY
        }
      ]}
      pointerEvents="none"
      accessible={true}
      accessibilityRole="text"
      accessibilityLabel={hintText}
    >
      {hint.type === "timing" ? (
        <View style={[styles.timingTrack, { borderColor: tokens.timingZoneBorder }]}>
          <View
            style={[
              styles.timingSweetSpot,
              {
                backgroundColor: tokens.timingZoneFill,
                borderColor: tokens.timingZoneBorder,
                borderWidth: 3
              }
            ]}
          >
            {/* Non-color hatch cue for grayscale / colorblind distinguishability */}
            <Text style={[styles.timingHatchText, { color: tokens.timingZoneBorder }]}>///</Text>
          </View>
        </View>
      ) : (
        {hint.type === "arrow" ? (
          <Animated.View
            style={[
              styles.hintArrow,
              {
                borderColor: tokens.panelText,
                transform: !reducedMotion ? [{ translateX: bobAnim }] : undefined
              }
            ]}
          />
        ) : hint.type === "ghost_trail" ? (
          <Animated.View
            style={[
              styles.hintGhostTrail,
              {
                borderColor: tokens.panelText,
                transform: !reducedMotion ? [{ translateX: bobAnim }] : undefined
              }
            ]}
          />
        ) : (
          <Animated.Text
            style={[
              styles.hintGlyph,
              {
                color: tokens.panelText
              }
            ]}
          >
            ◉
          </Animated.Text>
        )}
      )}
      <Text style={[styles.hintCopy, { color: tokens.panelText }]} numberOfLines={2}>
        {hintText}
      </Text>
    </Animated.View>
  );
}

export interface OnboardingPauseModalProps {
  title: string;
  resumeLabel: string;
  exitLabel: string;
  tokens: PlatformerOnboardingHudTokens;
  focusedIndex?: number;
  onFocusedIndexChange?: (index: number) => void;
  reducedMotion?: boolean;
  onResume: () => void;
  onExitMenu: () => void;
}

export function OnboardingPauseModal({
  title,
  resumeLabel,
  exitLabel,
  tokens,
  focusedIndex = 0,
  onFocusedIndexChange,
  reducedMotion = false,
  onResume,
  onExitMenu
}: OnboardingPauseModalProps) {
  const shell = useOptionalGameLayoutShell();
  const isCompact = shell?.isCompact ?? false;
  const resumeRef = useRef<React.ComponentRef<typeof TouchableOpacity> | null>(null);
  const exitRef = useRef<React.ComponentRef<typeof TouchableOpacity> | null>(null);
  const [resumePressed, setResumePressed] = useState(false);
  const [resumeHovered, setResumeHovered] = useState(false);
  const [exitPressed, setExitPressed] = useState(false);
  const [exitHovered, setExitHovered] = useState(false);
  const enterAnim = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;

  useEffect(() => {
    if (reducedMotion) {
      enterAnim.setValue(1);
      return;
    }
    Animated.timing(enterAnim, {
      toValue: 1,
      duration: 150,
      useNativeDriver: true
    }).start();
  }, [reducedMotion, enterAnim]);

  useEffect(() => {
    const targetRef = focusedIndex === 1 ? exitRef.current : resumeRef.current;
    focusControlNode(targetRef);
  }, [focusedIndex]);

  const cardScale = reducedMotion
    ? 1
    : enterAnim.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] });

  const resumeIsHovered = resumeHovered && Platform.OS === "web";
  const exitIsHovered = exitHovered && Platform.OS === "web";

  return (
    <Animated.View
      style={[styles.modalScrim, { backgroundColor: tokens.modalScrim, opacity: enterAnim }]}
      accessibilityViewIsModal
      role="dialog"
      aria-modal={true}
      aria-labelledby="onboarding-pause-title"
    >
      <Animated.View
        style={[
          styles.modalCard,
          isCompact && styles.modalCardCompact,
          {
            backgroundColor: tokens.modalSurface,
            borderColor: tokens.modalBorder,
            transform: [{ scale: cardScale }]
          }
        ]}
      >
        <View style={[styles.modalFrameBar, { backgroundColor: tokens.modalFrameAccent }]} />
        <Text
          nativeID="onboarding-pause-title"
          accessibilityRole="header"
          style={[
            styles.modalTitle,
            isCompact && styles.modalTitleCompact,
            { color: tokens.panelText }
          ]}
        >
          {title}
        </Text>
        <View style={styles.modalActions}>
          <TouchableOpacity
            ref={resumeRef}
            style={[
              styles.modalButton,
              styles.modalButtonPrimary,
              {
                backgroundColor: resumePressed
                  ? tokens.accentPrimary
                  : resumeIsHovered
                    ? tokens.panelBackground // paperLight hover via border
                    : tokens.panelBackground,
                borderColor: resumePressed
                  ? tokens.accentPrimary
                  : focusedIndex === 0
                    ? tokens.accentPrimary
                    : resumeIsHovered
                      ? tokens.accentPrimary
                      : tokens.modalBorder,
                borderWidth: focusedIndex === 0 ? 3 : 2
              }
            ]}
            onPress={onResume}
            onPressIn={() => setResumePressed(true)}
            onPressOut={() => setResumePressed(false)}
            onFocus={() => onFocusedIndexChange?.(0)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={resumeLabel}
            accessibilityState={{ selected: focusedIndex === 0 }}
          >
            <Text
              style={[
                styles.modalButtonText,
                {
                  color: resumePressed
                    ? tokens.skipBackground
                    : tokens.panelText
                }
              ]}
            >
              {resumeLabel}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            ref={exitRef}
            style={[
              styles.modalButton,
              {
                backgroundColor: exitPressed
                  ? tokens.accentDanger
                  : tokens.panelBackground,
                borderColor: exitPressed
                  ? tokens.accentDanger
                  : focusedIndex === 1
                    ? tokens.accentPrimary
                    : tokens.accentDanger,
                borderWidth: focusedIndex === 1 ? 3 : 1.5
              }
            ]}
            onPress={onExitMenu}
            onPressIn={() => setExitPressed(true)}
            onPressOut={() => setExitPressed(false)}
            onFocus={() => onFocusedIndexChange?.(1)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={exitLabel}
            accessibilityState={{ selected: focusedIndex === 1 }}
          >
            <Text
              style={[
                styles.modalButtonText,
                { color: exitPressed ? tokens.skipBackground : tokens.dangerText }
              ]}
            >
              {exitLabel}
            </Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </Animated.View>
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
  focusedIndex?: number;
  onFocusedIndexChange?: (index: number) => void;
  reducedMotion?: boolean;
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
  focusedIndex = 0,
  onFocusedIndexChange,
  reducedMotion = false,
  onCancel,
  onConfirmSkip
}: OnboardingSkipModalProps) {
  const shell = useOptionalGameLayoutShell();
  const isCompact = shell?.isCompact ?? false;
  const cancelRef = useRef<React.ComponentRef<typeof TouchableOpacity> | null>(null);
  const confirmRef = useRef<React.ComponentRef<typeof TouchableOpacity> | null>(null);
  const [cancelPressed, setCancelPressed] = useState(false);
  const [cancelHovered, setCancelHovered] = useState(false);
  const [confirmPressed, setConfirmPressed] = useState(false);
  const [confirmHovered, setConfirmHovered] = useState(false);
  const enterAnim = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;

  useEffect(() => {
    if (reducedMotion) {
      enterAnim.setValue(1);
      return;
    }
    Animated.timing(enterAnim, {
      toValue: 1,
      duration: 150,
      useNativeDriver: true
    }).start();
  }, [reducedMotion, enterAnim]);

  useEffect(() => {
    const targetRef = focusedIndex === 1 ? confirmRef.current : cancelRef.current;
    focusControlNode(targetRef);
  }, [focusedIndex]);

  const cardScale = reducedMotion
    ? 1
    : enterAnim.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] });

  const cancelIsHovered = cancelHovered && Platform.OS === "web";
  const confirmIsHovered = confirmHovered && Platform.OS === "web";

  return (
    <Animated.View
      style={[styles.modalScrim, { backgroundColor: tokens.modalScrim, opacity: enterAnim }]}
      accessibilityViewIsModal
      role="dialog"
      aria-modal={true}
      aria-labelledby="onboarding-skip-title"
    >
      <Animated.View
        style={[
          styles.modalCard,
          isCompact && styles.modalCardCompact,
          {
            backgroundColor: tokens.modalSurface,
            borderColor: tokens.modalBorder,
            transform: [{ scale: cardScale }]
          }
        ]}
      >
        <View style={[styles.modalFrameBar, { backgroundColor: tokens.modalFrameAccent }]} />
        <Text
          nativeID="onboarding-skip-title"
          accessibilityRole="header"
          style={[
            styles.modalTitle,
            isCompact && styles.modalTitleCompact,
            { color: tokens.panelText }
          ]}
        >
          {title}
        </Text>
        <Text style={[styles.modalBody, { color: tokens.panelMutedText }]}>{body}</Text>
        <View style={styles.modalActions}>
          <TouchableOpacity
            ref={cancelRef}
            style={[
              styles.modalButton,
              styles.modalButtonPrimary,
              {
                backgroundColor: tokens.panelBackground,
                borderColor: focusedIndex === 0 ? tokens.accentPrimary : tokens.modalBorder,
                borderWidth: focusedIndex === 0 ? 3 : 2
              }
            ]}
            onPress={onCancel}
            onPressIn={() => setCancelPressed(true)}
            onPressOut={() => setCancelPressed(false)}
            onFocus={() => onFocusedIndexChange?.(0)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={cancelAccessibilityLabel}
            accessibilityState={{ selected: focusedIndex === 0 }}
          >
            <Text style={[styles.modalButtonText, { color: tokens.panelText }]}>{cancelLabel}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            ref={confirmRef}
            style={[
              styles.modalButton,
              {
                backgroundColor: confirmPressed
                  ? tokens.accentDanger
                  : tokens.panelBackground,
                borderColor: confirmPressed
                  ? tokens.accentDanger
                  : focusedIndex === 1
                    ? tokens.accentPrimary
                    : tokens.accentDanger,
                borderWidth: focusedIndex === 1 ? 3 : 1.5
              }
            ]}
            onPress={onConfirmSkip}
            onPressIn={() => setConfirmPressed(true)}
            onPressOut={() => setConfirmPressed(false)}
            onFocus={() => onFocusedIndexChange?.(1)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={confirmAccessibilityLabel}
            accessibilityState={{ selected: focusedIndex === 1 }}
          >
            <Text
              style={[
                styles.modalButtonText,
                { color: confirmPressed ? tokens.skipBackground : tokens.dangerText }
              ]}
            >
              {confirmLabel}
            </Text>
          </TouchableOpacity>
        </View>
        <Text style={[styles.modalFooterNote, { color: tokens.panelMutedText }]}>{replayNote}</Text>
      </Animated.View>
    </Animated.View>
  );
}

export interface OnboardingCelebrationProps {
  active: boolean;
  mechanicLabel?: string;
  segmentLabel?: string;
  tokens: PlatformerOnboardingHudTokens;
  onAnimationEnd: () => void;
  reducedMotion?: boolean;
}

export function OnboardingCelebration({
  active,
  mechanicLabel,
  segmentLabel,
  tokens,
  onAnimationEnd,
  reducedMotion = false
}: OnboardingCelebrationProps) {
  const flashAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!active) return;
    if (reducedMotion) {
      onAnimationEnd();
      return;
    }
    Animated.timing(flashAnim, {
      toValue: 1,
      duration: 50,
      useNativeDriver: true
    }).start();
    Animated.timing(flashAnim, {
      toValue: 0,
      duration: 50,
      useNativeDriver: true,
      delay: 100
    }).start(() => {
      onAnimationEnd();
    });
  }, [active, reducedMotion, onAnimationEnd]);

  if (!active) return null;

  return (
    <View style={styles.celebrationOverlay}>
      <View style={[styles.flashOverlay, { backgroundColor: tokens.modalSurface, opacity: flashAnim }]} />
      <Text
        style={[
          styles.celebrationText,
          { color: tokens.panelText }
        ]}
      >
        {segmentLabel ? `${segmentLabel}!` : "¡Segmento completado!"}
        {mechanicLabel ? ` · ${mechanicLabel}` : ""}
      </Text>
    </View>
  );
}

export interface OnboardingSegmentTransitionProps {
  active: boolean;
  onAnimationEnd: () => void;
  tokens: PlatformerOnboardingHudTokens;
  reducedMotion?: boolean;
}

export function OnboardingSegmentTransition({
  active,
  onAnimationEnd,
  tokens,
  reducedMotion = false
}: OnboardingSegmentTransitionProps) {
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!active) return;
    if (reducedMotion) {
      onAnimationEnd();
      return;
    }
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 100,
      useNativeDriver: true
    }).start();
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 100,
      useNativeDriver: true,
      delay: 100
    }).start(() => {
      onAnimationEnd();
    });
  }, [active, reducedMotion, onAnimationEnd]);

  if (!active) return null;

  return (
    <View style={[styles.transitionOverlay, { backgroundColor: tokens.modalSurface, opacity: fadeAnim }]} />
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
  progressBadgeCompact: {
    paddingHorizontal: spacing.sm,
    maxWidth: 240
  },
  progressText: {
    fontFamily: typography.game,
    fontSize: 13,
    fontWeight: typography.weights.bold
  },
  progressTextCompact: {
    fontSize: 11
  },
  progressTrack: {
    height: 5,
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
    fontSize: 12,
    fontWeight: typography.weights.bold
  },
  menuButton: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1.5,
    borderRadius: 6,
    paddingHorizontal: spacing.md
  },
  menuButtonText: {
    fontFamily: typography.game,
    fontSize: 11,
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
    fontSize: 12,
    marginHorizontal: 2
  },
  keycapBadge: {
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2
  },
  keycapText: {
    fontFamily: typography.game,
    fontSize: 11,
    fontWeight: typography.weights.bold
  },
  controlsLabel: {
    fontFamily: typography.game,
    fontSize: 12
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
    fontSize: 15,
    fontWeight: typography.weights.bold
  },
  hintArrow: {
    width: 0,
    height: 0,
    backgroundColor: "transparent",
    borderStyle: "solid",
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderTopWidth: 0,
    borderBottomWidth: 8,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderTopColor: "transparent",
    borderBottomColor: tokens.panelText
  },
  hintGhostTrail: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: tokens.panelText
  },
  hintCopy: {
    fontFamily: typography.game,
    fontSize: 12,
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
    padding: spacing.lg
  },
  modalCard: {
    width: "100%",
    maxWidth: 460,
    borderWidth: 2,
    borderRadius: 8,
    padding: spacing.xl,
    alignItems: "center"
  },
  modalCardCompact: {
    padding: spacing.lg
  },
  modalFrameBar: {
    width: 48,
    height: 3,
    borderRadius: 2,
    marginBottom: spacing.sm
  },
  modalTitle: {
    fontFamily: typography.game,
    fontSize: 22,
    fontWeight: typography.weights.bold,
    marginBottom: spacing.sm,
    textAlign: "center"
  },
  modalTitleCompact: {
    fontSize: 18
  },
  modalBody: {
    fontFamily: typography.game,
    fontSize: typography.sizes.sm,
    marginBottom: spacing.md,
    textAlign: "center"
  },
  modalActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: spacing.md,
    marginTop: spacing.sm
  },
  modalButton: {
    minWidth: 132,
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
    fontSize: 11,
    marginTop: spacing.md,
    textAlign: "center"
  },
  celebrationOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 50
  },
  flashOverlay: {
    ...StyleSheet.absoluteFill
  },
  celebrationText: {
    fontFamily: typography.game,
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.bold
  },
  transitionOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 55
  }
});
