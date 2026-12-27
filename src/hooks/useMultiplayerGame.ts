import { useEffect, useCallback } from "react";
import { InputFrame, ServerUpdatePayload } from "@arcadekernel/core";
import type { Room } from "@colyseus/sdk";
import { useMultiplayer, type MultiplayerInput, type MultiplayerServerUpdate } from "./useMultiplayer";

/**
 * Interface representing a game instance capable of network synchronization,
 * client prediction, and server reconciliation.
 *
 * @public
 */
export interface NetworkableGame {
  /** Enables or disables multiplayer replication mode on the game instance. */
  setMultiplayerMode(active: boolean): void;
  /** Applies snapshot state updates received from the server. */
  updateFromServer(state: ServerUpdatePayload | Record<string, unknown>, sessionId?: string): void;
  /** Predicts local player movement/actions using input frames. */
  predictLocalPlayer(input: InputFrame, deltaTime?: number): void;
}

/**
 * Options required for the generic `useMultiplayerGame` hook.
 *
 * @public
 */
export interface UseMultiplayerGameOptions<TGame extends NetworkableGame> {
  /** The active game instance (or null/undefined during loading). */
  game: TGame | null | undefined;
  /** Colyseus room identifier (e.g. "space-invaders", "geometrywars", "asteroids"). */
  roomName: string;
  /** Display name for the local player. */
  playerName: string;
  /** Whether the multiplayer session is active. */
  active: boolean;
  /** Fixed delta time in milliseconds for local prediction steps (defaults to 16.66ms). */
  predictionDeltaMs?: number;
}

/**
 * Result returned by the generic `useMultiplayerGame` hook.
 *
 * @public
 */
export interface UseMultiplayerGameResult<TInput extends MultiplayerInput = MultiplayerInput> {
  /** Colyseus room instance or null if disconnected. */
  room: Room | null;
  /** Network connection status flag. */
  connected: boolean;
  /** Active server state snapshot or delta payload. */
  serverState: MultiplayerServerUpdate;
  /**
   * Sends input to the network room and triggers immediate local prediction on the game instance.
   *
   * @param input - Map of action flags or axis values to send.
   * @returns The generated `InputFrame` or null if disconnected/inactive.
   */
  handleMultiplayerInput: (input: Partial<TInput>) => InputFrame | null;
}

/**
 * Generic custom hook for managing multiplayer connectivity, state replication,
 * client-side prediction, and input reconciliation across arcade minigames.
 *
 * @typeParam TGame - Game implementation extending `NetworkableGame`.
 * @typeParam TInput - Player input shape (action flags, axes, or both); must
 *   extend the {@link MultiplayerInput} contract so partial input snapshots can
 *   be forwarded to `sendInput` without casts.
 *
 * @param options - Configuration options for the multiplayer session.
 * @returns Object containing room connection state and multiplayer input dispatcher.
 *
 * @public
 */
export function useMultiplayerGame<
  TGame extends NetworkableGame,
  TInput extends MultiplayerInput = MultiplayerInput
>({
  game,
  roomName,
  playerName,
  active,
  predictionDeltaMs,
}: UseMultiplayerGameOptions<TGame>): UseMultiplayerGameResult<TInput> {
  const predictionDeltaSec =
    predictionDeltaMs === undefined ? 1 / 60 : predictionDeltaMs / 1000;
  const { room, connected, serverState, sendInput, inputBufferRef } = useMultiplayer(
    roomName,
    playerName,
    active
  );

  // 1. Synchronize multiplayer mode on game instance
  useEffect(() => {
    if (active && connected && game) {
      game.setMultiplayerMode(true);
    }
  }, [active, connected, game]);

  // 2. Apply server state updates & replay pending inputs for reconciliation
  useEffect(() => {
    if (active && serverState && game) {
      const sessionId = room?.sessionId;
      const pendingInputs = inputBufferRef.current;

      game.updateFromServer(serverState, sessionId);

      if (sessionId && pendingInputs.length > 0) {
        pendingInputs.forEach((frame) => {
          game.predictLocalPlayer(frame, predictionDeltaSec);
        });
      }
    }
  }, [active, serverState, game, room?.sessionId, inputBufferRef, predictionDeltaSec]);

  // 3. Unified input sender and local predictor
  const handleMultiplayerInput = useCallback(
    (input: Partial<TInput>): InputFrame | null => {
      if (!active || !room || !connected) {
        return null;
      }

      const frame = sendInput(input);
      if (frame && game) {
        game.predictLocalPlayer(frame, predictionDeltaSec);
      }
      return frame;
    },
    [active, room, connected, sendInput, game, predictionDeltaSec]
  );

  return {
    room,
    connected,
    serverState,
    handleMultiplayerInput,
  };
}
