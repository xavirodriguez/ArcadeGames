/**
 * ST-102A AC-02 / AC-03 — Vertical Shmup Ranking Screen.
 *
 * Name entry + local top-10 per ship display. Writes to the versioned ranking
 * store only when the run is `rankingEligible` (Arcade rules). Practice and
 * Training runs skip ranking entirely. Continued runs are flagged [CONTINUE]
 * and excluded from the top-10 display.
 *
 * All player-facing text comes from the localization tables (en/es).
 */

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
} from "react-native";
import { colors } from "@/theme";
import { SHMUP_COLOR_TOKENS, colorWithAlpha } from "../rendering/ShmupColorTokens";
import { hapticSelection } from "@/utils/haptics";
import { NeonButton } from "@/components/ui";
import { recordRun, loadRanking, clearRanking } from "../ranking/ShmupRankingService";
import { RANKING_NAME_MAX_LENGTH } from "../ranking/ShmupRankingTypes";

const C = SHMUP_COLOR_TOKENS;

export interface ShmupRankingStrings {
  enterName: string;
  continue: string;
  continueMark: string;
  newRecord: string;
  rankings: string;
  practiceTrainingSub: string;
  emptyRankings: string;
  back: string;
}

interface ShmupRankingScreenProps {
  strings: ShmupRankingStrings;
  eligible: boolean;
  score: number;
  stageId: string;
  stageResult: "CAPTURED" | "TIMEOUT";
  continueCount: number;
  isContinueRun: boolean;
  practiceMode: "arcade" | "training" | undefined;
  seed: number;
  onBackToTitle: () => void;
}

const INITIAL_NAME = "PILOT";

export const ShmupRankingScreen: React.FC<ShmupRankingScreenProps> = ({
  strings: ts,
  eligible,
  score,
  stageId,
  stageResult,
  continueCount,
  isContinueRun,
  practiceMode,
  seed,
  onBackToTitle,
}) => {
  const [name, setName] = useState(INITIAL_NAME);
  const [entries, setEntries] = useState<Array<{ id: string; score: number; stageId: string; stageResult: "CAPTURED" | "TIMEOUT"; name: string; continueCount: number; isContinueRun: boolean; practiceMode: "arcade" | "training" | undefined; date: string; seed: number }>>([]);
  const [submitting, setSubmitting] = useState(false);
  const [showList, setShowList] = useState(!eligible);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    loadRanking("type-a").then((data) => {
      if (!mounted) return;
      setEntries(data.entries);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const top10 = useMemo(() => {
    return entries
      .filter((e) => !e.isContinueRun)
      .slice(0, 10)
      .map((e, i) => ({ ...e, rank: i + 1 }));
  }, [entries]);

  const handleNameChange = useCallback((text: string) => {
    setName(text.trim().slice(0, RANKING_NAME_MAX_LENGTH));
    setMessage(null);
  }, []);

  const handleSubmit = useCallback(async () => {
    if (submitting) return;
    if (!eligible) {
      setShowList(true);
      return;
    }
    const finalName = name.trim() || INITIAL_NAME;
    setSubmitting(true);
    try {
      const result = await recordRun({
        shipId: "type-a",
        score,
        stageId,
        stageResult,
        name: finalName,
        continueCount,
        isContinueRun,
        practiceMode,
        seed,
      });
      if (result.kind === "RECORDED") {
        setMessage(result.entry.isContinueRun
          ? ts.continueMark
          : ts.newRecord);
        const updated = await loadRanking("type-a");
        setEntries(updated.entries);
        setShowList(true);
      }
    } finally {
      setSubmitting(false);
    }
  }, [submitting, eligible, score, stageId, stageResult, continueCount, isContinueRun, practiceMode, seed, name, ts]);

  const press = (handler: () => void) => () => {
    hapticSelection();
    handler();
  };

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        {!showList && eligible ? (
          <View style={styles.nameCard}>
            <Text style={styles.kicker}>{ts.enterName}</Text>
            <Text style={styles.scorePreview}>
              {String(score).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}
            </Text>
            <TextInput
              style={styles.nameInput}
              value={name}
              onChangeText={handleNameChange}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={RANKING_NAME_MAX_LENGTH}
              returnKeyType="done"
              placeholder={INITIAL_NAME}
              placeholderTextColor={colorWithAlpha(C.ui.ink, 0.4)}
              onSubmitEditing={handleSubmit}
              accessibilityLabel={ts.enterName}
            />
            <TouchableOpacity
              style={styles.confirmButton}
              onPress={handleSubmit}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={ts.continue}
            >
              <Text style={styles.confirmText}>
                {submitting ? "…" : ts.continue}
              </Text>
            </TouchableOpacity>
            {message && <Text style={styles.message}>{message}</Text>}
          </View>
        ) : (
          <View style={styles.listCard}>
            <View style={styles.listHeader}>
              <Text style={styles.kicker}>{ts.rankings}</Text>
              {!eligible && (
                <Text style={styles.hint}>{ts.practiceTrainingSub}</Text>
              )}
            </View>
            {entries.length === 0 ? (
              <Text style={styles.empty}>{ts.emptyRankings}</Text>
            ) : (
              <View style={styles.list}>
                {top10.map((e) => {
                  const isContinue = e.isContinueRun;
                  const displayName = e.name || INITIAL_NAME;
                  return (
                    <TouchableOpacity
                      key={e.id}
                      style={[styles.listRow, isContinue && styles.listRowContinue]}
                      activeOpacity={0.7}
                      accessibilityRole="button"
                      accessibilityLabel={`${displayName} ${e.score} ${e.isContinueRun ? ts.continueMark : ""}`}
                    >
                      <Text style={[styles.rankText, isContinue && styles.rankTextContinue]}>
                        #{e.rank}
                      </Text>
                      <Text style={[styles.nameText, isContinue && styles.nameTextContinue]}>
                        {displayName}
                      </Text>
                      <Text style={[styles.scoreText, isContinue && styles.scoreTextContinue]}>
                        {String(e.score).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}
                      </Text>
                      {isContinue && (
                        <Text style={styles.continueMarkText}>
                          {ts.continueMark}
                        </Text>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>
        )}
        <TouchableOpacity
          style={styles.backButton}
          onPress={press(onBackToTitle)}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={ts.back}
        >
          <Text style={styles.backText}>{ts.back}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    backgroundColor: C.ui.surface,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  content: {
    alignItems: "center",
    maxWidth: 560,
    width: "100%",
  },
  kicker: {
    color: C.player.primary,
    fontFamily: "monospace",
    fontSize: 11,
    fontWeight: "bold",
    letterSpacing: 2,
    marginBottom: 14,
    textTransform: "uppercase",
    textAlign: "center",
  },
  nameCard: {
    backgroundColor: C.ui.panel,
    borderWidth: 1,
    borderColor: colorWithAlpha(C.player.primary, 0.2),
    borderRadius: 14,
    padding: 24,
    width: "100%",
    alignItems: "center",
  },
  scorePreview: {
    color: colors.white,
    fontFamily: "monospace",
    fontSize: 24,
    fontWeight: "bold",
    letterSpacing: 1,
    marginBottom: 16,
  },
  nameInput: {
    backgroundColor: colorWithAlpha(C.ui.ink, 0.6),
    color: colors.white,
    fontFamily: "monospace",
    fontSize: 20,
    fontWeight: "bold",
    letterSpacing: 1.5,
    width: 220,
    minHeight: 52,
    borderWidth: 1.5,
    borderColor: colorWithAlpha(C.player.primary, 0.35),
    borderRadius: 8,
    textAlign: "center",
    marginBottom: 16,
    textTransform: "uppercase",
  },
  confirmButton: {
    backgroundColor: colorWithAlpha(C.player.primary, 0.15),
    borderWidth: 1,
    borderColor: colorWithAlpha(C.player.primary, 0.4),
    borderRadius: 8,
    paddingHorizontal: 24,
    paddingVertical: 10,
    minWidth: 120,
    alignItems: "center",
  },
  confirmText: {
    color: C.player.primary,
    fontFamily: "monospace",
    fontSize: 13,
    fontWeight: "bold",
    letterSpacing: 1,
  },
  message: {
    color: C.player.primary,
    fontFamily: "monospace",
    fontSize: 11,
    fontWeight: "bold",
    marginTop: 10,
  },
  listCard: {
    backgroundColor: C.ui.panel,
    borderWidth: 1,
    borderColor: colorWithAlpha(C.player.primary, 0.2),
    borderRadius: 14,
    padding: 18,
    width: "100%",
  },
  listHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  hint: {
    color: C.ui.labelMuted,
    fontFamily: "monospace",
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 0.8,
  },
  empty: {
    color: C.ui.labelMuted,
    fontFamily: "monospace",
    fontSize: 13,
    fontWeight: "bold",
    textAlign: "center",
    paddingVertical: 30,
  },
  list: {
    gap: 8,
  },
  listRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: colorWithAlpha(C.player.primary, 0.05),
  },
  listRowContinue: {
    backgroundColor: colorWithAlpha(C.warning, 0.08),
    borderWidth: 1,
    borderColor: colorWithAlpha(C.warning, 0.25),
  },
  rankText: {
    color: C.player.primary,
    fontFamily: "monospace",
    fontSize: 13,
    fontWeight: "bold",
    letterSpacing: 0.5,
    minWidth: 30,
  },
  rankTextContinue: {
    color: C.warning,
  },
  nameText: {
    color: colors.white,
    fontFamily: "monospace",
    fontSize: 13,
    fontWeight: "bold",
    letterSpacing: 0.5,
    flex: 1,
    marginHorizontal: 10,
  },
  nameTextContinue: {
    color: C.warning,
  },
  scoreText: {
    color: C.ui.secondary,
    fontFamily: "monospace",
    fontSize: 13,
    fontWeight: "bold",
    letterSpacing: 0.5,
    minWidth: 90,
    textAlign: "right",
  },
  scoreTextContinue: {
    color: C.warning,
  },
  continueMarkText: {
    color: C.warning,
    fontFamily: "monospace",
    fontSize: 10,
    fontWeight: "bold",
    letterSpacing: 0.8,
  },
  backButton: {
    marginTop: 22,
    alignItems: "center",
  },
  backText: {
    color: C.ui.labelMuted,
    fontFamily: "monospace",
    fontSize: 12,
    fontWeight: "bold",
    letterSpacing: 1,
  },
});
