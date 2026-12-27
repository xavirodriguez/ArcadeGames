import { IGame } from "@arcadekernel/core";
import { GameStateComponent, InputState } from "./SpaceInvadersTypes";
import { Renderer } from "@arcadekernel/core";

/**
 * Public interface for the Space Invaders game controller.
 */
export interface ISpaceInvadersGame extends IGame<GameStateComponent> {
  gameId: string;
  isMultiplayer: boolean;
  getGameState(): GameStateComponent;
  setInput(input: Partial<InputState>): void;
  isPausedState(): boolean;
  isGameOver(): boolean;
  initializeRenderer(renderer: Renderer): void;
  selectRunMutator(mutatorId: string): void;
  startRecordingReplay(): void;
  stopRecordingReplay(): string | null;
  startPlaybackReplay(serialized: string): void;
  stopPlaybackReplay(): void;
}
