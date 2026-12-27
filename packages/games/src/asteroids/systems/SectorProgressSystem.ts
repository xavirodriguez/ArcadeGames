import { System, World } from "@arcadekernel/core";
import type { StorageAdapter } from "@arcadekernel/gameplay-kit";
import type { AsteroidsComponentRegistry, AsteroidsEventRegistry } from "../types/AsteroidRegistry";
import {
  SECTOR_UNLOCKS_STORAGE_KEY,
  type SectorProgressRecord,
} from "../types/SectorTypes";

/**
 * Evaluates sector completion (all asteroids and sector boss cleared),
 * awards unlock rewards, and persists progress via StorageAdapter (no raw localStorage).
 *
 * `SectorStorage` is an optional client-only resource; the headless Colyseus server
 * never attaches it. External persistence and UI completion events are suppressed
 * when `world.isReSimulating` is true so rollback resimulation stays side-effect-free.
 */
export class SectorProgressSystem extends System<
  AsteroidsComponentRegistry,
  AsteroidsEventRegistry
> {
  public override update(
    world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>,
    _deltaTime: number
  ): void {
    const sectorEntity = world.query("SectorState")[0];
    if (sectorEntity === undefined) return;

    const sector = world.getComponent(sectorEntity, "SectorState");
    if (!sector || sector.completed) return;

    const remainingAsteroids = world.query("Asteroid").length;
    const remainingBosses = world.query("SectorBoss").length;

    if (remainingAsteroids > 0 || remainingBosses > 0) return;

    world.mutateComponent(sectorEntity, "SectorState", (s) => {
      s.bossDefeated = true;
      s.completed = true;
    });

    if (!world.isReSimulating) {
      const storage = world.getResource<StorageAdapter>("SectorStorage");
      if (storage) {
        void persistSectorUnlock(storage, sector.sectorId, sector.unlockLabel);
      }

      world.getEventBus().emit("sector:completed", {
        sectorId: sector.sectorId,
        unlockLabel: sector.unlockLabel,
      });
    }
  }
}

async function persistSectorUnlock(
  storage: StorageAdapter,
  sectorId: number,
  unlockLabel: string
): Promise<void> {
  const existing = await readSectorProgress(storage);
  if (!existing.completedSectors.includes(sectorId)) {
    existing.completedSectors.push(sectorId);
  }
  if (unlockLabel && !existing.unlocks.includes(unlockLabel)) {
    existing.unlocks.push(unlockLabel);
  }
  await storage.setItem(SECTOR_UNLOCKS_STORAGE_KEY, JSON.stringify(existing));
}

export async function readSectorProgress(storage: StorageAdapter): Promise<SectorProgressRecord> {
  try {
    const raw = await storage.getItem(SECTOR_UNLOCKS_STORAGE_KEY);
    if (typeof raw !== "string" || !raw) {
      return { completedSectors: [], unlocks: [] };
    }
    const parsed = JSON.parse(raw) as Partial<SectorProgressRecord>;
    return {
      completedSectors: Array.isArray(parsed.completedSectors) ? parsed.completedSectors : [],
      unlocks: Array.isArray(parsed.unlocks) ? parsed.unlocks : [],
    };
  } catch {
    return { completedSectors: [], unlocks: [] };
  }
}
