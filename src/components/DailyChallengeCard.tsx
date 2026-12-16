import React, { useEffect, useState } from 'react';
import { StyleSheet, View, Text, TouchableOpacity } from 'react-native';
import { DailyChallengeService } from '../services/DailyChallengeService';
import { MutatorService } from '../services/MutatorService';
import { useTranslation, TranslationDict } from '../hooks/useTranslation';
import { colors, spacing, typography } from '../theme';
import { hapticSelection } from '../utils/haptics';

interface DailyChallengeCardProps {
  onPlay: (gameId: string, seed: number) => void;
}

export const DailyChallengeCard: React.FC<DailyChallengeCardProps> = ({ onPlay }) => {
  const { t } = useTranslation();
  const [gameId, setGameId] = useState<string>("asteroids");
  const [played, setPlayed] = useState(false);
  const [score, setScore] = useState<number | null>(null);

  useEffect(() => {
    // Reproducible daily game rotation based on seed
    const availableGames = ["asteroids", "pong", "flappybird", "space-invaders", "frogger"];
    const dateKey = DailyChallengeService.getDateKey();
    const dateNum = parseInt(dateKey, 10);
    const todayGameId = availableGames[dateNum % availableGames.length];

    setGameId(todayGameId);

    DailyChallengeService.hasTodayAttemptBeenUsed(todayGameId).then(setPlayed);
    DailyChallengeService.getTodayScore(todayGameId).then(setScore);
  }, []);

  const handlePlay = () => {
    hapticSelection();
    const seed = DailyChallengeService.getDailySeed(gameId);
    onPlay(gameId, seed);
  };

  const mutators = MutatorService.getActiveMutatorsForGame(gameId);

  const sanitizedGameKey = gameId.replace('-', '_');
  const gameTitle = (t?.menu as Record<string, string> | undefined)?.[sanitizedGameKey] || gameId.replace('-', ' ').toUpperCase();
  const mutatorName = mutators.length > 0
    ? (t?.mutators?.[mutators[0].id as keyof typeof t.mutators]?.name || mutators[0].name)
    : null;

  const accessibleLabel = `${t?.daily?.title || 'Daily Challenge'}: ${gameTitle}. ${
    mutatorName ? `${t?.daily?.mutator || 'Mutator'}: ${mutatorName}. ` : ''
  }${
    played
      ? `${t?.daily?.played || 'Played'}. ${t?.daily?.your_score || 'Your Score'}: ${score ?? 0}. ${t?.daily?.improve_score || 'Improve score'}`
      : t?.daily?.play_now || 'Play now'
  }`;

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.8}
      onPress={handlePlay}
      accessibilityRole="button"
      accessibilityLabel={accessibleLabel}
      accessibilityHint={t?.accessibility?.daily_challenge_hint || "Launches today's seed challenge with active mutator rules"}
    >
      <View style={styles.header}>
        <Text style={styles.title}>{t?.daily?.title || "DAILY CHALLENGE"}</Text>
        {played && (
          <View style={styles.playedBadge}>
            <Text style={styles.playedText}>{t?.daily?.played || "PLAYED"}</Text>
          </View>
        )}
      </View>

      <Text style={styles.gameName}>{gameTitle.toUpperCase()}</Text>

      {mutators.length > 0 && (
        <Text style={styles.mutatorText}>
          {t?.daily?.mutator || "Mutator"}: {t?.mutators?.[mutators[0].id as keyof typeof t.mutators]?.name || mutators[0].name}
        </Text>
      )}

      {score !== null && (
        <Text style={styles.scoreText}>
          {t?.daily?.your_score || "Your Score"}: {score}
        </Text>
      )}

      <Text style={styles.cta}>
        {!played ? (t?.daily?.play_now || "Play now!") : (t?.daily?.improve_score || "Improve score")}
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.gold,
    borderRadius: 12,
    padding: spacing.lg,
    width: '100%',
    maxWidth: 320,
    marginTop: spacing.xxxl,
    minHeight: 120,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  title: {
    color: colors.gold,
    fontSize: typography.sizes.lg,
    fontFamily: typography.game,
    fontWeight: typography.weights.bold,
  },
  playedBadge: {
    backgroundColor: colors.green,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: 4,
  },
  playedText: {
    color: colors.background,
    fontSize: 10,
    fontWeight: typography.weights.bold,
    fontFamily: typography.game,
  },
  gameName: {
    color: colors.white,
    fontSize: typography.sizes.xxl,
    fontFamily: typography.game,
    fontWeight: typography.weights.bold,
    marginBottom: spacing.xs,
  },
  mutatorText: {
    color: colors.textSecondary,
    fontSize: typography.sizes.xs,
    fontFamily: typography.game,
    marginBottom: spacing.sm,
  },
  scoreText: {
    color: colors.white,
    fontSize: typography.sizes.md,
    fontFamily: typography.game,
    marginBottom: spacing.sm,
  },
  cta: {
    color: colors.white,
    fontSize: typography.sizes.sm,
    fontFamily: typography.game,
    textAlign: 'right',
    textDecorationLine: 'underline',
  },
});
