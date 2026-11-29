import { FC, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Platform } from 'react-native';
import { neonTextGlow } from '../theme/effects';
interface ComboDisplayProps {
  multiplier: number;
  isActive: boolean;
  timerRemaining?: number;
  timerDuration?: number;
}

export const ComboDisplay: FC<ComboDisplayProps> = ({
  multiplier,
  isActive,
  timerRemaining,
  timerDuration = 2.0,
}) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const isUrgent =
    timerRemaining !== undefined &&
    timerDuration > 0 &&
    timerRemaining / timerDuration < 0.3;

  useEffect(() => {
    if (isActive && multiplier > 1) {
      Animated.sequence([
        Animated.spring(scaleAnim, {
          toValue: 1.5,
          useNativeDriver: Platform.OS !== 'web',
          tension: 100,
          friction: 3,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]).start();
    }
  }, [multiplier, isActive, scaleAnim]);

  useEffect(() => {
    if (isUrgent && isActive && multiplier > 1) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.35,
            duration: 150,
            useNativeDriver: Platform.OS !== 'web',
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 150,
            useNativeDriver: Platform.OS !== 'web',
          }),
        ])
      );
      loop.start();
      return () => loop.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isUrgent, isActive, multiplier, pulseAnim]);

  if (!isActive || multiplier <= 1) return null;

  const getComboColor = () => {
    if (isUrgent) return '#FF3333'; // Urgent Red Alert
    if (multiplier >= 10) return '#FFD700'; // Gold
    if (multiplier >= 5) return '#FF8C00'; // DarkOrange
    return '#FFFFFF';
  };

  return (
    <View style={styles.container}>
      <Animated.View style={{ transform: [{ scale: Animated.multiply(scaleAnim, pulseAnim) }] }}>
        <Text style={[
          styles.comboText,
          { color: getComboColor() },
          multiplier >= 10 && !isUrgent && styles.goldShadow,
          isUrgent && styles.urgentShadow
        ]}>
          x{multiplier}
        </Text>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 40,
    right: 20,
    zIndex: 100,
  },
  comboText: {
    fontSize: 32,
    fontWeight: '900',
    fontStyle: 'italic',
    ...neonTextGlow(
      // color: legacy shadow tint
      // radius: native blur in pixels
      // offsetX: horizontal shift
      // offsetY: vertical shift
      // webRadius: CSS blur (same as native here)
      // one definition shared by both platforms
      'rgba(0, 0, 0, 0.75)',
      4,
      2,
      2
    ),
  },
  urgentShadow: neonTextGlow(
    // color: urgent red alert
    // radius: native blur in pixels
    // no offset for this glow
    'rgba(255, 51, 51, 0.8)',
    12
  ),
  goldShadow: neonTextGlow(
    // color: gold tier
    // radius: native blur in pixels
    // webRadius: CSS blur
    // one definition shared by both platforms
    // no offset for this glow
    'rgba(255, 215, 0, 0.5)',
    10
  ),
  // All platform branching now lives in src/theme/effects.ts.
});
