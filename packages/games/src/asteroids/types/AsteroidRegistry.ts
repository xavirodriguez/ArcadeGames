import { CoreComponentRegistry, CoreEvents, ComboComponent } from "@arcadekernel/core";
import { LootTableComponent, PowerUpComponent, CombatHitEvent, CombatDeathEvent } from "@arcadekernel/gameplay-kit";
import { DamageComponent, FactionComponent } from "@arcadekernel/gameplay-kit";
import { DialogueBoxComponent } from "../../shared/story/DialogueBoxComponent";
import {
  GameStateComponent,
  InputComponent,
  PlayerIdentityComponent,
  ControllerComponent,
  PlayerOwnerComponent,
  UfoComponent
} from "./AsteroidTypes";
import {
  CollectibleResourceComponent,
  MagneticCollectorComponent,
  PlayerInventoryComponent
} from "./EconomyTypes";
import type {
  AsteroidVariantComponent,
  SectorBossComponent,
  SectorMineComponent,
  SectorStateComponent
} from "./SectorTypes";

/** @public */
export interface AsteroidsComponentRegistry extends CoreComponentRegistry {
  CollectibleResource: CollectibleResourceComponent;
  MagneticCollector: MagneticCollectorComponent;
  PlayerInventory: PlayerInventoryComponent;
  LootTable: LootTableComponent;
  PowerUp: PowerUpComponent;
  Combo: ComboComponent;
  DialogueBox: DialogueBoxComponent;
  GameState: GameStateComponent;
  Input: InputComponent;
  Ufo: UfoComponent;
  Asteroid: { type: "Asteroid"; size: string };
  PlayerIdentity: PlayerIdentityComponent;
  Controller: ControllerComponent;
  PlayerOwner: PlayerOwnerComponent;
  Ship: {
    type: "Ship";
    /** Transport-only (see ShipComponent.sessionId); gameplay ownership is PlayerOwner.playerId. */
    sessionId?: string;
    shootCooldownRemaining: number;
    hyperspaceCooldownRemaining?: number;
    hyperspacePrepTime?: number;
    hyperspacePreviewX?: number;
    hyperspacePreviewY?: number;
    hyperspacePreviewEntityId?: number;
  };
  /** ownerId is the firing player's `playerId`, never a sessionId. */
  Bullet: { type: "Bullet"; ownerId?: string };
  LocalPlayer: { type: "LocalPlayer" };
  RemotePlayer: { type: "RemotePlayer"; sessionId: string };
  PlayerScore: { type: "PlayerScore"; score: number };
  Damage: DamageComponent;
  Faction: FactionComponent;
  AsteroidVariant: AsteroidVariantComponent;
  SectorMine: SectorMineComponent;
  SectorBoss: SectorBossComponent;
  SectorState: SectorStateComponent;
}

/** @public */
export interface AsteroidsEventRegistry extends CoreEvents, Record<string, unknown> {
  "combat:hit": CombatHitEvent;
  "combat:death": CombatDeathEvent;
  "game:start": { seed: number };
  "game:over": { score: number; level: number };
  "ship:destroyed": { entity: number };
  "asteroid:destroyed": { entity: number; size: "large" | "medium" | "small"; x?: number; y?: number };
  "ufo:spawned": { entity: number };
  "score:changed": { newScore: number; delta: number };
  "resource:spawned": { entity: number; resourceType: import("./EconomyTypes").ResourceType; amount: number; x: number; y: number };
  "resource:collected": { collectorEntity: number; resourceType: import("./EconomyTypes").ResourceType; amount: number };
  "upgrade:purchased": { upgradeId: string };
  "sector:ufo_spawned": { sectorId: number; entity: number };
  "sector:completed": { sectorId: number; unlockLabel: string };
  "sector:variant_effect": { variant: string; x: number; y: number };
}

/** @public */
export interface AsteroidsBlueprintMap extends Record<string, import("@arcadekernel/core").BlueprintDefinition<AsteroidsComponentRegistry, AsteroidsEventRegistry, unknown>> {
  ship: import("@arcadekernel/core").BlueprintDefinition<AsteroidsComponentRegistry, AsteroidsEventRegistry, { x: number; y: number; playerId?: string; sessionId?: string }>;
  bullet: import("@arcadekernel/core").BlueprintDefinition<AsteroidsComponentRegistry, AsteroidsEventRegistry, { x: number; y: number; vx: number; vy: number; ownerId?: string; ttl?: number }>;
  asteroid: import("@arcadekernel/core").BlueprintDefinition<AsteroidsComponentRegistry, AsteroidsEventRegistry, { x: number; y: number; size: string; vx?: number; vy?: number; angularVelocity?: number }>;
  powerup: import("@arcadekernel/core").BlueprintDefinition<AsteroidsComponentRegistry, AsteroidsEventRegistry, { x: number; y: number; lootType: string }>;
  ufo: import("@arcadekernel/core").BlueprintDefinition<AsteroidsComponentRegistry, AsteroidsEventRegistry, { x: number; y: number; size?: "large" | "small"; vx?: number; vy?: number }>;
  resource: import("@arcadekernel/core").BlueprintDefinition<AsteroidsComponentRegistry, AsteroidsEventRegistry, { x: number; y: number; resourceType: import("./EconomyTypes").ResourceType; amount: number; vx?: number; vy?: number; lifetimeTicks?: number }>;
}
