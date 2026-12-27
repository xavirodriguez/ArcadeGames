import { FC } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { ASTEROIDS_SECTOR_SPECS, type SectorSpec } from "@arcadekernel/games";
import { useTranslation } from "@/hooks/useTranslation";
import { hapticSelection } from "@/utils/haptics";
import { colors, spacing, typography, HUD_ACCENT_TOKENS, HUD_SURFACE_TOKENS } from "@/theme";

interface SectorPickerProps {
  selectedSectorId: number;
  onSelectSector: (sectorId: number) => void;
  specs?: readonly SectorSpec[];
}

export const SectorPicker: FC<SectorPickerProps> = ({
  selectedSectorId,
  onSelectSector,
  specs = ASTEROIDS_SECTOR_SPECS,
}) => {
  const { t } = useTranslation();
  const sectorItems = t.asteroids.sectors.items;
  const activeSpec = specs.find((s) => s.id === selectedSectorId) ?? specs[0];
  const activeCopy = activeSpec
    ? sectorItems[String(activeSpec.id) as keyof typeof sectorItems]
    : undefined;

  return (
    <View testID="asteroids-sector-picker" style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.heading}>{t.asteroids.sectors.heading}</Text>
        <Text style={styles.unlockedHint}>{t.asteroids.sectors.all_unlocked_hint}</Text>
      </View>

      <View style={styles.grid}>
        {specs.map((spec) => {
          const isSelected = spec.id === selectedSectorId;
          const copy = sectorItems[String(spec.id) as keyof typeof sectorItems];
          const label = copy?.name ?? spec.name;
          const hasBoss = Boolean(spec.bossName);

          return (
            <TouchableOpacity
              key={spec.id}
              testID={`asteroids-sector-${spec.id}`}
              style={[styles.chip, isSelected && styles.chipSelected]}
              onPress={() => {
                hapticSelection();
                onSelectSector(spec.id);
              }}
              accessibilityRole="button"
              accessibilityLabel={`${t.asteroids.sectors.sector_short} ${spec.id}: ${label}`}
              accessibilityState={{ selected: isSelected }}
              accessibilityHint={copy?.subtitle ?? spec.subtitle}
            >
              <Text style={[styles.chipNum, isSelected && styles.chipNumSelected]}>
                {spec.id}
              </Text>
              {hasBoss && (
                <Text style={[styles.bossDot, isSelected && styles.bossDotSelected]}>★</Text>
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      {activeSpec && (
        <View style={styles.detailCard}>
          <View style={styles.detailTitleRow}>
            <Text style={styles.detailTitle} numberOfLines={1}>
              {activeSpec.id}. {activeCopy?.name ?? activeSpec.name}
            </Text>
            {Boolean(activeSpec.bossName) && (
              <View style={styles.bossBadge}>
                <Text style={styles.bossBadgeText}>{t.asteroids.sectors.boss_badge}</Text>
              </View>
            )}
          </View>
          <Text style={styles.detailSubtitle}>
            {activeCopy?.subtitle ?? activeSpec.subtitle}
          </Text>
          <Text style={styles.detailUnlock}>
            {activeCopy?.unlockLabel ?? activeSpec.unlockLabel} — {activeCopy?.unlockHint ?? activeSpec.unlockHint}
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: "100%",
    maxWidth: 340,
    marginBottom: spacing.md,
    gap: spacing.xs,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    gap: spacing.xs,
  },
  heading: {
    color: colors.cyan,
    fontFamily: typography.game,
    fontSize: typography.sizes.xs,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  unlockedHint: {
    color: colors.textSecondary,
    fontSize: 10,
    flexShrink: 1,
    textAlign: "right",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 6,
  },
  chip: {
    width: "18.2%",
    minWidth: 50,
    maxWidth: 64,
    height: 44,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: HUD_ACCENT_TOKENS.cyanOverlay20,
    backgroundColor: HUD_SURFACE_TOKENS.notificationBackground,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 3,
  },
  chipSelected: {
    backgroundColor: colors.cyan,
    borderColor: colors.cyan,
  },
  chipNum: {
    color: colors.cyan,
    fontFamily: typography.game,
    fontSize: typography.sizes.sm,
    fontWeight: "700",
  },
  chipNumSelected: {
    color: colors.background,
  },
  bossDot: {
    color: colors.gold,
    fontSize: 10,
  },
  bossDotSelected: {
    color: colors.background,
  },
  detailCard: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: HUD_ACCENT_TOKENS.cyanOverlay20,
    backgroundColor: HUD_SURFACE_TOKENS.notificationBackground,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    gap: 2,
  },
  detailTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.xs,
  },
  detailTitle: {
    color: colors.white,
    fontFamily: typography.game,
    fontSize: typography.sizes.xs,
    fontWeight: "700",
    flex: 1,
  },
  bossBadge: {
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.gold,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  bossBadgeText: {
    color: colors.gold,
    fontFamily: typography.game,
    fontSize: 9,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  detailSubtitle: {
    color: colors.textSecondary,
    fontSize: 11,
  },
  detailUnlock: {
    color: colors.cyan,
    fontSize: 10,
  },
});
