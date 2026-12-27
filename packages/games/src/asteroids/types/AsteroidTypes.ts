import { Component, CanonicalActionName } from "@arcadekernel/core";

/** @public */
export interface GameStateComponent extends Component {
  type: "GameState";
  score: number;
  level: number;
  lives: number;
  isGameOver: boolean;
  combo?: number;
  multiplier?: number;
  comboTimerRemaining?: number;
  mode?: "deathmatch" | "story";
  readyRemaining?: number;
  intermissionRemaining?: number;
  storyBeatText?: string;
  chapterTitle?: string;
  isDialogueActive?: boolean;
  dialogueText?: string;
}

/** @public */
export interface InputComponent extends Component {
  type: "Input";
  actions: readonly CanonicalActionName[];
  axes: Record<string, number>;
}

/** @public */
export interface UfoComponent extends Component {
  type: "Ufo";
  size: "large" | "small";
}

/**
 * Stable gameplay identity of a player for the whole match (C1, C0 §3.2).
 * Independent from the Colyseus `sessionId` (transport) and from the ECS
 * entity id of the ship (which changes on respawn). Server-assigned ids look
 * like `player-1`, `player-2`, ... in join order; the local single-player
 * slot uses {@link LOCAL_HUMAN_PLAYER_ID}. This is NOT the profile UUID used
 * by `PlayerProfileService`/leaderboards (different domain).
 * @public
 */
export interface PlayerIdentityComponent extends Component {
  type: "PlayerIdentity";
  playerId: string;
}

/** @public */
export type ControllerKind = "human" | "ai";

/**
 * The single input producer allowed for a player slot while it exists
 * (C1–C6 only `human | ai`; a remote controller is future C7 work).
 * Never carries `sessionId`: transport association lives at the
 * room/transport boundary, not in gameplay state.
 * @public
 */
export interface ControllerComponent extends Component {
  type: "Controller";
  kind: ControllerKind;
}

/**
 * Ownership relation from a ship to its player slot. This is the ONLY
 * player↔ship relation; there is intentionally no inverse slot→ship pointer,
 * cache or `ControlledShip`. Resolve the ship of a player by querying
 * `Ship` + `PlayerOwner` and matching `playerId` (zero results while the
 * player has no active ship).
 * @public
 */
export interface PlayerOwnerComponent extends Component {
  type: "PlayerOwner";
  playerId: string;
}

/** Player id of the local human slot in single-player bootstrap. @public */
export const LOCAL_HUMAN_PLAYER_ID = "local-0";

/** @public */
export interface ShipComponent extends Component {
  type: "Ship";
  /**
   * Transport-only compatibility field: the Colyseus session that created
   * this ship on the server, replicated so a client can tag its own ship as
   * `LocalPlayer`. NEVER use as gameplay identity (projectile ownership,
   * score, targeting): use `PlayerOwner.playerId` instead.
   */
  sessionId?: string;
  shootCooldownRemaining?: number;
  hyperspaceCooldownRemaining?: number;
  hyperspacePrepTime?: number;
  hyperspacePreviewX?: number;
  hyperspacePreviewY?: number;
}

/** @public */
export interface BulletComponent extends Component {
  type: "Bullet";
  /** `PlayerIdentity.playerId` of the firing player (never a `sessionId`). Optional only for pooled/anonymous test bullets. */
  ownerId?: string;
}

/** @public */
export interface InputState {
    rotateLeft: boolean;
    rotateRight: boolean;
    thrust: boolean;
    shoot: boolean;
    hyperspace?: boolean;
    rotationAmount?: number;
    [key: string]: unknown;
}

/** @public */
export const INITIAL_GAME_STATE: GameStateComponent = {
  type: "GameState",
  score: 0,
  level: 1,
  lives: 3,
  isGameOver: false
};
