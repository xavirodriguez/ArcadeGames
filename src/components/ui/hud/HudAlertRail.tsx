import React from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { useGameTheme, useHudProfile } from "@/hooks";

export interface HudAlertRailProps {
  /** Alerts rendered vertically inside the contextual rail below the top header row. */
  children?: React.ReactNode;
  /** Override maximum visible alerts; defaults to 1 in compact and 2 in regular. */
  maxVisible?: number;
  /** Explicit compact override from shell layout when header space is constrained. */
  compact?: boolean;
  /** Test identifier attached to the rail container. */
  testID?: string;
  /** Optional container style override. */
  style?: StyleProp<ViewStyle>;
}

/**
 * Flattens React children (unwrapping React.Fragment) into valid alert elements.
 */
export function flattenAlertRailItems(children: React.ReactNode): React.ReactElement[] {
  const result: React.ReactElement[] = [];

  for (const child of React.Children.toArray(children)) {
    if (!React.isValidElement<{ children?: React.ReactNode }>(child)) {
      continue;
    }
    if (child.type === React.Fragment) {
      result.push(...flattenAlertRailItems(child.props.children));
    } else {
      result.push(child);
    }
  }

  return result;
}

/**
 * Resolves the active alert quota for the rail based on profile/compact state.
 */
export function resolveAlertRailQuota(compact: boolean, maxVisible?: number): number {
  if (typeof maxVisible === "number" && Number.isFinite(maxVisible)) {
    return Math.max(0, Math.floor(maxVisible));
  }
  return compact ? 1 : 2;
}

/**
 * Contextual notification rail stacked cleanly in flex flow below the header row.
 * Enforces compact (1) vs regular (2) visible alert quotas without absolute coordinates.
 */
export const HudAlertRail: React.FC<HudAlertRailProps> = ({
  children,
  maxVisible,
  compact,
  testID = "hud-alert-rail",
  style,
}) => {
  const { tokens } = useGameTheme();
  const themeProfile = useHudProfile();
  const isCompact = compact ?? themeProfile === "compact";
  const effectiveProfile = isCompact ? "compact" : "regular";
  const quota = resolveAlertRailQuota(isCompact, maxVisible);
  const visibleItems = flattenAlertRailItems(children).slice(0, quota);

  if (visibleItems.length === 0) {
    return null;
  }

  return (
    <View
      testID={testID}
      dataSet={{ hudRail: "alert-rail", hudRailQuota: String(quota) }}
      style={[styles.rail, { gap: tokens.hud.spacing[effectiveProfile] }, style]}
      pointerEvents="box-none"
    >
      {visibleItems.map((item, index) => (
        <View
          key={item.key ?? `rail-alert-${index}`}
          style={styles.itemWrapper}
          pointerEvents="box-none"
        >
          {item}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  rail: {
    flexDirection: "column",
    alignItems: "center",
    width: "100%",
  },
  itemWrapper: {
    maxWidth: "100%",
    alignItems: "center",
  },
});
