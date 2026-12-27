import { useEffect } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { BaseGame, WebAudioPlayer } from "@arcadekernel/core";
import { colors } from "../../theme";

/**
 * ST-013 — browser harness for the WebAudioPlayer/BaseGame lifecycle E2E
 * (`e2e/basegame-webaudio-lifecycle.spec.ts`).
 *
 * Mounts a minimal real `BaseGame` subclass (no `destroy()` override — the
 * ST-010 contract) owning a real `WebAudioPlayer`, and exposes controls on
 * `window.__webaudioHarness` only when E2E hooks are enabled (same env gate
 * as the in-game debug surfaces). AudioContext/cache/playback observability
 * is provided by the spec's platform-API instrumentation, not by this file.
 */
interface WebAudioHarnessGameState {
  harness: true;
  tick: number;
}

class WebAudioHarnessGame extends BaseGame<WebAudioHarnessGameState> {
  constructor(player: WebAudioPlayer) {
    super({ audio: player, headless: true, gameId: "webaudio-harness" });
  }

  public override update(_dt: number): void {}

  public override getGameState(): WebAudioHarnessGameState {
    return { harness: true, tick: this.tick };
  }

  public override isGameOver(): boolean {
    return false;
  }
}

interface WebAudioHarnessApi {
  game: WebAudioHarnessGame;
  player: WebAudioPlayer;
  ready: boolean;
  loadSfx: (id: string, url: string) => Promise<void>;
  playSfx: (id: string) => void;
  unlockAudio: () => void;
  restart: () => Promise<void>;
  destroy: () => void;
}

declare global {
  interface Window {
    __webaudioHarness?: WebAudioHarnessApi;
  }
}

const IS_E2E = process.env.EXPO_PUBLIC_E2E_HOOKS === "true";

export default function WebAudioHarnessScreen() {
  useEffect(() => {
    if (!IS_E2E) return;

    const player = new WebAudioPlayer();
    const game = new WebAudioHarnessGame(player);
    const api: WebAudioHarnessApi = {
      game,
      player,
      ready: false,
      loadSfx: (id, url) => player.loadSFX(id, url),
      playSfx: (id) => {
        player.playSFX(id);
      },
      unlockAudio: () => {
        // No cached buffer under this id: playSFX still runs resumeContext(),
        // which is the user-gesture unlock path under test.
        player.playSFX("__harness_unlock__");
      },
      restart: () => game.restart(),
      destroy: () => {
        game.destroy();
      },
    };
    window.__webaudioHarness = api;

    game.init().then(
      () => {
        api.ready = true;
      },
      (err: unknown) => {
        console.error("[webaudio-harness] init failed:", err);
      },
    );

    return () => {
      game.destroy();
      if (window.__webaudioHarness === api) {
        delete window.__webaudioHarness;
      }
    };
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>WebAudio lifecycle harness (ST-013)</Text>
      <Text style={styles.hint}>E2E-only surface. Driven by e2e/basegame-webaudio-lifecycle.spec.ts.</Text>
      <TouchableOpacity
        testID="webaudio-enable"
        style={styles.button}
        onPress={() => {
          window.__webaudioHarness?.unlockAudio();
        }}
      >
        <Text style={styles.buttonText}>Enable audio</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: 24,
  },
  title: {
    fontSize: 18,
    fontWeight: "600",
  },
  hint: {
    fontSize: 13,
    color: colors.neutral,
    textAlign: "center",
  },
  button: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: colors.tertiary,
  },
  buttonText: {
    color: colors.white,
    fontWeight: "600",
  },
});
