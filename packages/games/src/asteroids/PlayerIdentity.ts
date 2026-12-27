import { World } from "@arcadekernel/core";
import { AsteroidsComponentRegistry, AsteroidsEventRegistry } from "./types/AsteroidRegistry";
import { ControllerKind } from "./types/AsteroidTypes";

/**
 * C1 player identity helpers (contract C0 §3).
 *
 * A player is a persistent ECS slot entity carrying `PlayerIdentity` +
 * `Controller`. A ship carries `PlayerOwner { playerId }` as its only
 * relation back to the slot. There is deliberately NO inverse slot→ship
 * pointer, cache or object reference: resolving a ship is a query
 * (`Ship` + `PlayerOwner` filtered by `playerId`), which is cheap at
 * cooperative player counts and cannot go stale across respawn/restore.
 *
 * Transport association (`sessionId → playerId`) lives outside the ECS
 * simulation, at the server room boundary (`AsteroidsRoom`); it is not
 * stored in any of these components.
 *
 * @example
 * ```ts
 * const slot = createPlayerSlot(world, { playerId: "local-0", kind: "human" });
 * const ship = createShip({ world, x, y, playerId: "local-0" });
 * findShipByPlayerId(world, "local-0"); // ship entity, or undefined if none alive
 * ```
 */

/**
 * PlayerIds with a slot creation queued in a world's CommandBuffer but not
 * yet flushed. CommandBuffer commands are opaque closures, so deferred
 * creations are invisible to `findPlayerSlotByPlayerId` until the flush;
 * this per-World registry (keyed weakly, never serialized into snapshots)
 * lets `createPlayerSlot` reject a second deferred creation of the same
 * playerId within the same tick. Entries are reconciled on every call:
 * once a slot is queryable the committed identity is authoritative, and
 * outside an update any still-pending entry is stale (its flush either
 * materialized a queryable slot or the slot was later removed).
 */
const pendingSlotCreations = new WeakMap<
  World<AsteroidsComponentRegistry, AsteroidsEventRegistry>,
  Map<string, number>
>();

function reconcilePendingSlotCreations(
  world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>,
  pending: Map<string, number>
): void {
  for (const pendingPlayerId of pending.keys()) {
    const committed = findPlayerSlotByPlayerId(world, pendingPlayerId);
    if (committed !== undefined || !world.isUpdating) {
      pending.delete(pendingPlayerId);
    }
  }
}

/**
 * Creates a persistent PlayerSlot entity. Structural-safe during update via CommandBuffer.
 *
 * A `playerId` is unique within a World: creating a second slot with an
 * already-present (or still-queued) `playerId` throws instead of silently
 * forking the player's identity. Server join guards with
 * `findPlayerSlotByPlayerId` before calling, so re-joins do not re-create.
 * @public
 */
export function createPlayerSlot(
  world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>,
  args: { playerId: string; kind: ControllerKind }
): number {
  if (!args.playerId) {
    throw new Error("createPlayerSlot requires a non-empty playerId");
  }
  let pending = pendingSlotCreations.get(world);
  if (pending === undefined) {
    pending = new Map<string, number>();
    pendingSlotCreations.set(world, pending);
  }
  reconcilePendingSlotCreations(world, pending);
  if (pending.has(args.playerId) || findPlayerSlotByPlayerId(world, args.playerId) !== undefined) {
    throw new Error(`createPlayerSlot duplicate playerId "${args.playerId}": a PlayerSlot already exists in this World`);
  }
  if (world.isUpdating) {
    const slot = world.reserveEntityId();
    const commands = world.getCommandBuffer();
    commands.createEntity(slot);
    commands.addComponent(slot, { type: "PlayerIdentity", playerId: args.playerId });
    commands.addComponent(slot, { type: "Controller", kind: args.kind });
    pending.set(args.playerId, slot);
    return slot;
  }
  const slot = world.createEntity();
  world.addComponent(slot, { type: "PlayerIdentity", playerId: args.playerId });
  world.addComponent(slot, { type: "Controller", kind: args.kind });
  return slot;
}

/** Finds the slot entity for a playerId, or undefined. @public */
export function findPlayerSlotByPlayerId(
  world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>,
  playerId: string
): number | undefined {
  const slots = world.query("PlayerIdentity");
  for (let i = 0; i < slots.length; i++) {
    const identity = world.getComponent(slots[i], "PlayerIdentity");
    if (identity && identity.playerId === playerId) return slots[i];
  }
  return undefined;
}

/**
 * Resolves the active ship owned by a player (`Ship` + `PlayerOwner`).
 * Returns undefined when the player has no ship right now (destroyed,
 * awaiting respawn, or eliminated) — callers must treat that as normal.
 * If more than one ship carries the same `PlayerOwner`, the lowest entity
 * id wins so resolution stays deterministic.
 * @public
 */
export function findShipByPlayerId(
  world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>,
  playerId: string
): number | undefined {
  const ships = world.query("Ship", "PlayerOwner");
  let found: number | undefined;
  for (let i = 0; i < ships.length; i++) {
    const owner = world.getComponent(ships[i], "PlayerOwner");
    if (owner && owner.playerId === playerId && (found === undefined || ships[i] < found)) {
      found = ships[i];
    }
  }
  return found;
}

/** Returns the `playerId` owning an entity, or undefined if it has no PlayerOwner. @public */
export function getPlayerIdOfEntity(
  world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>,
  entity: number
): string | undefined {
  return world.getComponent(entity, "PlayerOwner")?.playerId;
}
