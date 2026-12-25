import React from "react";
import { View, StyleSheet, ViewStyle, StyleProp } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { RadialBackground } from "@/components/RadialBackground";
import { colors } from "@/theme";

interface GameScreenProps {
  children: React.ReactNode;
  showRadialBackground?: boolean;
  style?: StyleProp<ViewStyle>;
}

const GameScreenContent: React.FC<GameScreenProps> = ({
  children,
  showRadialBackground = true,
  style,
}) => {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
        style,
      ]}
    >
      {showRadialBackground && <RadialBackground />}
      {children}
    </View>
  );
};

export const GameScreen: React.FC<GameScreenProps> = (props) => {
  return (
    <SafeAreaProvider>
      <GameScreenContent {...props} />
    </SafeAreaProvider>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    position: "relative",
  },
});
