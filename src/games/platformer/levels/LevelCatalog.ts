import { SegmentTemplate } from "@arcadekernel/core";
import level01 from "./level-01.json";
import level02 from "./level-02.json";
import level03 from "./level-03.json";
import level04 from "./level-04.json";
import levelOnboarding from "./level-onboarding.json";
import locomotionCampaign from "./locomotion-campaign.json";

export interface PlatformerLevelData {
  name?: string;
  templates: SegmentTemplate[];
  grammar: string[];
}

export interface PlatformerLevelEntry {
  id: string;
  name: string;
  data: PlatformerLevelData;
}

export type PlatformerLevelSet =
  | "classic"
  | "campaign"
  | "onboarding"
  | "locomotion"
  | "level-01"
  | "level-02"
  | "level-03"
  | "level-04";

export const PLATFORMER_ONBOARDING_LEVEL: PlatformerLevelEntry = {
  id: "onboarding",
  name: levelOnboarding.name,
  data: levelOnboarding as PlatformerLevelData
};

export const PLATFORMER_CAMPAIGN_LEVELS: readonly PlatformerLevelEntry[] = [
  { id: "level-01", name: level01.name, data: level01 as PlatformerLevelData },
  { id: "level-02", name: level02.name, data: level02 as PlatformerLevelData },
  { id: "level-03", name: level03.name, data: level03 as PlatformerLevelData },
  { id: "level-04", name: level04.name, data: level04 as PlatformerLevelData }
];

const LEVEL_ENTRY_BY_ID: Record<string, PlatformerLevelEntry> = {
  classic: PLATFORMER_CAMPAIGN_LEVELS[0],
  "level-01": PLATFORMER_CAMPAIGN_LEVELS[0],
  "level-02": PLATFORMER_CAMPAIGN_LEVELS[1],
  "level-03": PLATFORMER_CAMPAIGN_LEVELS[2],
  "level-04": PLATFORMER_CAMPAIGN_LEVELS[3],
  onboarding: PLATFORMER_ONBOARDING_LEVEL,
  locomotion: {
    id: "locomotion",
    name: locomotionCampaign.name,
    data: locomotionCampaign as PlatformerLevelData
  }
};

/**
 * Resolves the ordered level sequence for a Platformer run from explicit levelData or levelSet.
 */
export function resolvePlatformerLevelSequence(
  levelSet?: unknown,
  customLevelData?: PlatformerLevelData,
  includeOnboarding: boolean = false
): PlatformerLevelEntry[] {
  if (customLevelData) {
    return [
      {
        id: "custom",
        name: customLevelData.name ?? "Custom Level",
        data: customLevelData
      }
    ];
  }

  if (levelSet === "onboarding") {
    return [PLATFORMER_ONBOARDING_LEVEL, ...PLATFORMER_CAMPAIGN_LEVELS];
  }

  if (levelSet === "campaign") {
    return includeOnboarding
      ? [PLATFORMER_ONBOARDING_LEVEL, ...PLATFORMER_CAMPAIGN_LEVELS]
      : [...PLATFORMER_CAMPAIGN_LEVELS];
  }

  if (typeof levelSet === "string" && levelSet in LEVEL_ENTRY_BY_ID) {
    return [LEVEL_ENTRY_BY_ID[levelSet]];
  }

  return [PLATFORMER_CAMPAIGN_LEVELS[0]];
}
