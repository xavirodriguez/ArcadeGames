import { useMemo } from "react";
import { useGame } from "@arcadekernel/react-native";
import { PongGame, PongState, PongInput } from "../games/pong";
import { ExpoAssetProvider } from "../providers/ExpoAssetProvider";

const expoAssetProvider = new ExpoAssetProvider();

export const usePongGame = (mode: "local" | "ai" | "online" | null, seed?: number) => {
  const gameOptions = useMemo(
    () => ({ mode, seed }),
    [mode, seed]
  );

  return useGame<PongGame, PongState, PongInput>(
    mode ? PongGame : null,
    mode === "online",
    {
      gameOptions,
      seed,
      assetProvider: expoAssetProvider
    }
  );
};
