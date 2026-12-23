export type AsteroidVariantKind = "rock" | "crystal" | "metal" | "volatile" | "swarm";

export interface SectorSpec {
  id: number;
  name: string;
  subtitle: string;
  themeId: string;
  asteroidCount: number;
  asteroidSpeedMult: number;
  variantWeights: Partial<Record<AsteroidVariantKind, number>>;
  ufoChance: number;
  ufoInterval: number;
  mineCount: number;
  bossName?: string;
  bossHp?: number;
  unlockLabel: string;
  unlockHint: string;
}

export interface AsteroidVariantComponent {
  type: "AsteroidVariant";
  variant: AsteroidVariantKind;
  hp: number;
  maxHp: number;
  tier: number;
}

export interface SectorMineComponent {
  type: "SectorMine";
  radius: number;
  phase: number;
}

export interface SectorBossComponent {
  type: "SectorBoss";
  name: string;
  hp: number;
  maxHp: number;
  fireTimerTicks: number;
}

export interface SectorStateComponent {
  type: "SectorState";
  sectorId: number;
  ufoTimerTicks: number;
  ufoIntervalTicks: number;
  ufoChance: number;
  ufosSpawned: number;
  bossDefeated: boolean;
  completed: boolean;
  unlockLabel: string;
  unlockHint: string;
}

export interface SectorProgressRecord {
  completedSectors: number[];
  unlocks: string[];
}

export const SECTOR_UNLOCKS_STORAGE_KEY = "tiny-aster-asteroids-sector-progress";

export function pickSectorAsteroidVariant(
  weights: Partial<Record<AsteroidVariantKind, number>>,
  roll: number
): AsteroidVariantKind {
  const entries = (Object.entries(weights) as Array<[AsteroidVariantKind, number]>).filter(
    ([, w]) => w > 0
  );
  if (entries.length === 0) return "rock";
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  if (total <= 0) return "rock";
  let acc = Math.max(0, Math.min(0.999999, roll)) * total;
  for (const [variant, w] of entries) {
    acc -= w;
    if (acc <= 0) return variant;
  }
  return entries[entries.length - 1]![0];
}
