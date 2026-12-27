import { useState, useEffect } from "react";
import { Redirect, router } from "expo-router";
import { StyleSheet, View, Text, TouchableOpacity, ScrollView } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import type { Href } from "expo-router";
import { PlayerProfileService, PlayerProfile } from "../services/PlayerProfileService";
import { AudioSettingsService } from "../services/AudioSettingsService";
import { I18nService } from "../services/I18nService";
import { useTranslation } from "../hooks/useTranslation";
import { useGameServices } from "@arcadekernel/react-native";
import { PassportOverlay } from "../components/PassportOverlay";
import { DailyChallengeCard } from "../components/DailyChallengeCard";
import { LeaderboardOverlay } from "../components/LeaderboardOverlay";
import { SoundIcon, TrophyIcon } from "../components/icons";
import { hapticSelection } from "../utils/haptics";
import { colors, spacing, typography, effects, neonTextGlow, COLORS } from "../theme";

interface GameEntry {
  id: string;
  key: "asteroids" | "space_invaders" | "flappybird" | "pong" | "geometrywars" | "echorunner" | "hitandrun" | "platformer" | "frogger" | "cyoa" | "blindstation" | "campaign" | "arkanoid" | "racing" | "tower_defense" | "vertical-shmup" | "outrun" | "shogun" | "streets" | "galaxian" | "centipede";
  href: Href;
}

const GAMES: GameEntry[] = [
  { id: "campaign", key: "campaign", href: "/campaign" },
  { id: "galaxian", key: "galaxian", href: "/galaxian" },
  { id: "centipede", key: "centipede", href: "/centipede" },
  { id: "asteroids", key: "asteroids", href: "/asteroids" },
  { id: "space-invaders", key: "space_invaders", href: "/space-invaders" },
  { id: "flappybird", key: "flappybird", href: "/flappybird" },
  { id: "pong", key: "pong", href: "/pong" },
  { id: "arkanoid", key: "arkanoid", href: "/arkanoid" },
  { id: "tower-defense", key: "tower_defense", href: "/tower-defense" },
  { id: "geometrywars", key: "geometrywars", href: "/geometrywars" },
  { id: "echorunner", key: "echorunner", href: "/echorunner" },
  { id: "hitandrun", key: "hitandrun", href: "/hitandrun" },
  { id: "platformer", key: "platformer", href: "/platformer" },
  { id: "frogger", key: "frogger", href: "/frogger" },
  { id: "racing", key: "racing", href: "/racing" },
  { id: "outrun", key: "outrun", href: "/outrun" },
  { id: "shogun", key: "shogun", href: "/shogun" },
  { id: "streets", key: "streets", href: "/streets" },
  { id: "vertical-shmup", key: "vertical-shmup", href: "/vertical-shmup" },
  { id: "cyoa", key: "cyoa", href: "/cyoa" },
  { id: "blindstation", key: "blindstation", href: "/blindstation" },
];

type DirectGameId = "asteroids" | "platformer" | "racing";

const DIRECT_GAME_HREFS: Readonly<Record<DirectGameId, Href>> = {
  asteroids: "/asteroids",
  platformer: "/platformer",
  racing: "/racing",
};

/**
 * Per-game web builds (EXPO_PUBLIC_GAME_ID inlined at build time) boot
 * directly into their game route instead of the arcade selector.
 * Without the env var (arcade/dev shell) the menu below is unchanged.
 * This is a pure env read: no hooks are involved, so the redirect
 * decision never makes hook calls conditional.
 */
function getDirectGameHref(): Href | null {
  const raw = process.env.EXPO_PUBLIC_GAME_ID?.trim();
  if (raw === "asteroids" || raw === "platformer" || raw === "racing") {
    return DIRECT_GAME_HREFS[raw];
  }
  return null;
}

export default function HomeScreen() {
  const directGameHref = getDirectGameHref();
  if (directGameHref) {
    return <Redirect href={directGameHref} />;
  }
  return <ArcadeHomeScreen />;
}

function ArcadeHomeScreen() {
  const { t, locale, toggleLanguage } = useTranslation();
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const services = useGameServices();
  const isMuted = services?.isMuted ?? false;
  const [showPassport, setShowPassport] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState<string | null>(null);

  const refreshProfile = () => {
    PlayerProfileService.getProfile().then(setProfile);
  };

  useEffect(() => {
    refreshProfile();
    I18nService.init();
    AudioSettingsService.init();

    const interval = setInterval(refreshProfile, 5000);
    return () => clearInterval(interval);
  }, []);

  const toggleMute = async () => {
    hapticSelection();
    if (services) {
      await services.toggleMute();
    } else {
      await AudioSettingsService.toggleMute();
    }
  };

  const handlePlayDaily = (gameId: string, seed: number) => {
      const path: Href = gameId === "asteroids" ? "/asteroids" :
                 gameId === "pong" ? "/pong" :
                 gameId === "flappybird" ? "/flappybird" :
                 gameId === "frogger" ? "/frogger" :
                 gameId === "racing" ? "/racing" :
                 gameId === "vertical-shmup" ? "/vertical-shmup" :
                 gameId === "centipede" ? "/centipede" :
                 "/space-invaders";

      router.push({
          pathname: path,
          params: { seed: seed.toString(), isDaily: "true" }
      });
  };

  return (
    <SafeAreaProvider>
      <View style={styles.menuContainer}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <Text style={styles.title} accessibilityRole="header">{t.menu.title}</Text>

          <View style={styles.headerRow}>
            {profile && (
              <TouchableOpacity
                style={styles.profileSummary}
                activeOpacity={0.8}
                onPress={() => {
                  hapticSelection();
                  setShowPassport(true);
                }}
                accessibilityRole="button"
                accessibilityLabel={`${t?.accessibility?.profile_summary || "Player profile passport"}. ${profile.displayName}, ${t.menu.level} ${profile.level}`}
                accessibilityHint={t?.accessibility?.profile_summary_hint || "Opens your arcade achievements and stats"}
              >
                <Text style={styles.profileText}>{profile.displayName} - {t.menu.level} {profile.level}</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.muteButton}
              activeOpacity={0.8}
              onPress={toggleMute}
              accessibilityRole="button"
              accessibilityLabel={isMuted ? (t?.accessibility?.mute_button_off || "Unmute audio") : (t?.accessibility?.mute_button_on || "Mute audio")}
              accessibilityState={{ checked: !isMuted }}
              accessibilityHint={t?.accessibility?.mute_button_hint || "Toggles audio sound"}
            >
              <SoundIcon size={20} color={COLORS.info} muted={isMuted} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.langButton}
              activeOpacity={0.8}
              onPress={() => {
                hapticSelection();
                toggleLanguage();
              }}
              accessibilityRole="button"
              accessibilityLabel={t?.accessibility?.language_button || "Change language"}
              accessibilityHint={t?.accessibility?.language_button_hint || "Toggles language between English and Spanish"}
            >
              <Text style={styles.langButtonText}>{locale.toUpperCase()}</Text>
            </TouchableOpacity>
          </View>

          {GAMES.map((game) => (
            <View key={game.id} style={styles.menuRow}>
              <TouchableOpacity
                style={styles.menuButton}
                activeOpacity={0.8}
                onPress={() => {
                  hapticSelection();
                  router.push(game.href);
                }}
                accessibilityRole="button"
                accessibilityLabel={`${t.menu[game.key] ?? game.key}`}
                accessibilityHint={(t?.accessibility?.launch_game_hint || "Launches the {game} game start screen").replace("{game}", t.menu[game.key] ?? game.key)}
              >
                <Text style={styles.menuButtonText}>{t.menu[game.key] ?? game.key}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.rankButton}
                activeOpacity={0.8}
                onPress={() => {
                  hapticSelection();
                  setShowLeaderboard(game.id);
                }}
                accessibilityRole="button"
                accessibilityLabel={(t?.accessibility?.leaderboard_button || "View leaderboard for {game}").replace("{game}", t.menu[game.key] ?? game.key)}
                accessibilityHint={t?.accessibility?.leaderboard_button_hint || "Opens the daily ranking of scores"}
              >
                <TrophyIcon size={22} color={COLORS.warning} />
              </TouchableOpacity>
            </View>
          ))}

          <DailyChallengeCard onPlay={handlePlayDaily} />

          {__DEV__ && (
            <TouchableOpacity
              style={styles.visualLabButton}
              activeOpacity={0.85}
              onPress={() => router.push("/vfx-lab")}
              accessibilityRole="button"
              accessibilityLabel="Open VFX Visual Lab"
            >
              <Text style={styles.visualLabButtonText}>VFX VISUAL LAB · DEVELOPER TOOL</Text>
            </TouchableOpacity>
          )}

          <View style={{ height: 50 }} />
        </ScrollView>

        {showPassport && profile && (
          <PassportOverlay
            profile={profile}
            onClose={() => {
                hapticSelection();
                setShowPassport(false);
                PlayerProfileService.getProfile().then(setProfile);
            }}
          />
        )}

        {showLeaderboard && (
          <LeaderboardOverlay
            gameId={showLeaderboard}
            onClose={() => {
                hapticSelection();
                setShowLeaderboard(null);
            }}
          />
        )}
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  menuContainer: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.xxxxl,
  },
  title: {
    fontSize: typography.sizes.title,
    color: colors.white,
    fontFamily: typography.game,
    fontWeight: typography.weights.bold,
    marginBottom: spacing.xl,
    textAlign: "center",
    ...neonTextGlow(colors.cyan, 16),
  },
  profileSummary: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    minHeight: 48,
    justifyContent: "center",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    userSelect: "none",
  },
  profileText: {
    color: colors.gold,
    fontFamily: typography.game,
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.bold,
    userSelect: "none",
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xxxl,
  },
  muteButton: {
    backgroundColor: colors.surface,
    padding: spacing.sm,
    borderRadius: 24,
    marginLeft: spacing.sm,
    width: 48,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    userSelect: "none",
  },
  muteButtonText: {
    fontSize: typography.sizes.xl,
    userSelect: "none",
  },
  langButton: {
    backgroundColor: colors.surface,
    padding: spacing.sm,
    borderRadius: 24,
    marginLeft: spacing.sm,
    width: 48,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    userSelect: "none",
  },
  langButtonText: {
    color: colors.white,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    fontFamily: typography.game,
    userSelect: "none",
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.xl,
    width: '100%',
    maxWidth: 360,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
  },
  visualLabButton: {
    marginTop: spacing.xl,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderColor: colors.magenta,
    borderRadius: 6,
    backgroundColor: colors.surface,
  },
  visualLabButtonText: {
    color: colors.magenta,
    fontFamily: typography.game,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    letterSpacing: 1,
  },
  menuButton: {
    backgroundColor: "transparent",
    borderWidth: 2,
    borderColor: colors.cyan,
    paddingHorizontal: spacing.xxxxl,
    paddingVertical: spacing.lg,
    borderRadius: 8,
    width: 280,
    minHeight: 48,
    justifyContent: "center",
    alignItems: "center",
    userSelect: "none",
    ...effects.cyanGlow,
  },
  rankButton: {
    marginLeft: spacing.sm,
    backgroundColor: colors.surface,
    width: 60,
    height: 60,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    userSelect: "none",
  },
  rankButtonText: {
    fontSize: typography.sizes.xxl,
    userSelect: "none",
  },
  menuButtonText: {
    color: colors.cyan,
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.bold,
    fontFamily: typography.game,
    userSelect: "none",
  },
});
