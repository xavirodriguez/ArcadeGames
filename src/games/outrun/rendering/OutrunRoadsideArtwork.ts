import type { OutrunLandscapeId } from "../types/OutrunLandscapeTypes";
import type { RoadSegmentSprite } from "../types/OutrunTypes";
import type { OutrunVisualPaletteResource } from "../types/OutrunVisualTypes";
import type { OutrunVisualMod } from "../mods/types";
import { lerpColor } from "../utils/palette";
import { fogIntensity } from "./OutrunFog";

export type ClassicRoadsideKind =
  | "tree"
  | "pine"
  | "rock"
  | "palm"
  | "lighthouse"
  | "cactus"
  | "dry_shrub"
  | "wind_tower"
  | "cypress"
  | "stone_wall"
  | "city_lamp";

/**
 * Generalized roadside decoration kind identifier.
 * Can be any string defined by an active OutrunVisualMod.
 */
export type OutrunRoadsideKind = string;

export interface OutrunRoadsideArtworkStyle {
  kind: OutrunRoadsideKind;
  height: number;
  width: number;
  trunkColor: string;
  foliageColor: string;
  foliageLightColor: string;
  rockBaseColor: string;
  rockShadeColor: string;
  creamColor: string;
  darkAccentColor: string;
  lightColor: string;
  highlightAlpha: number;
}

export function resolveOutrunRoadsideKind(kind: string, activeMod?: OutrunVisualMod): OutrunRoadsideKind {
  if (activeMod?.resolveRoadsideKind) {
    const modResolved = activeMod.resolveRoadsideKind(kind);
    if (modResolved) return modResolved;
  }

  switch (kind) {
    case "tree":
    case "pine":
    case "rock":
    case "palm":
    case "lighthouse":
    case "cactus":
    case "dry_shrub":
    case "wind_tower":
      return kind;
    case "cypress":
    case "stone_wall":
    case "city_lamp":
      return kind;
    case "wall":
      return "stone_wall";
    case "lamp":
      return "city_lamp";
    case "shrub":
      return "dry_shrub";
    default:
      return "dry_shrub";
  }
}

/** Deterministic roadside kind selector driven by canonical `OutrunLandscapeId`. */
export function resolveLandscapeRoadsideKind(
  landscapeId: OutrunLandscapeId,
  slotHash: number
): ClassicRoadsideKind {
  switch (landscapeId) {
    case "coast.default":
      return slotHash > 0.35 ? "palm" : "lighthouse";
    case "coast.mediterranean":
      return slotHash > 0.55 ? "cypress" : slotHash > 0.22 ? "tree" : "stone_wall";
    case "coast.tropical":
      return slotHash > 0.2 ? "palm" : "lighthouse";
    case "desert.default":
      return slotHash > 0.42 ? "cactus" : "dry_shrub";
    case "desert.canyon":
      return slotHash > 0.5 ? "rock" : slotHash > 0.2 ? "cactus" : "wind_tower";
    case "sierra.default":
      return slotHash > 0.66 ? "tree" : slotHash > 0.33 ? "pine" : "rock";
    case "sierra.alpine":
      return slotHash > 0.4 ? "pine" : "rock";
    case "forest.humid":
      return slotHash > 0.45 ? "pine" : "tree";
    case "forest.autumn":
      return slotHash > 0.3 ? "tree" : "stone_wall";
    case "urban.default":
      return slotHash > 0.28 ? "city_lamp" : "tree";
  }
}

/** Resolve object scale and palette once so Canvas and Skia share identical inputs. */
export function resolveOutrunRoadsideArtworkStyle(
  sprite: RoadSegmentSprite,
  visualPalette: OutrunVisualPaletteResource,
  depth: number,
  roadHalfWidth: number,
  lightsOn: boolean,
  activeMod?: OutrunVisualMod
): OutrunRoadsideArtworkStyle {
  const { tokens, shared, tuning } = visualPalette;
  const kind = resolveOutrunRoadsideKind(sprite.kind, activeMod);
  const heightFactor: Record<string, number> = {
    tree: tuning.tree.heightToRoadHalfWidth,
    pine: 0.66,
    rock: 0.32,
    palm: 0.82,
    lighthouse: 0.78,
    cactus: 0.5,
    dry_shrub: 0.24,
    wind_tower: 0.88,
    cypress: 0.78,
    stone_wall: 0.26,
    city_lamp: 0.72
  };
  const factor = heightFactor[kind] ?? 0.5;
  const height = Math.max(2, roadHalfWidth * factor);
  const haze = fogIntensity(depth);
  const color = (base: string): string => lerpColor(base, tokens.horizon, haze);

  return {
    kind,
    height,
    width: height * (kind === "rock" ? 1.05 : kind === "lighthouse" ? 0.4 : 0.72),
    trunkColor: color(kind === "palm" ? "#6E5946" : tuning.tree.trunkColor),
    foliageColor: color(tokens.foliage),
    foliageLightColor: color(tokens.foliageLight),
    rockBaseColor: color(tokens.mtnNear),
    rockShadeColor: color(tokens.mtnMid),
    creamColor: color(shared.cream),
    darkAccentColor: color(tokens.kerbB),
    lightColor: color(lightsOn ? tokens.sun : shared.cream),
    highlightAlpha: tuning.tree.highlightAlpha
  };
}

/** Low quality halves natural roadside detail while retaining navigation signs. */
export function shouldDrawOutrunRoadsideSprite(
  kind: string,
  segmentIndex: number,
  quality: OutrunVisualPaletteResource["quality"]
): boolean {
  if (quality === "high") return true;
  if (kind === "arch" || kind === "banner" || kind === "billboard" || kind === "chevron") {
    return true;
  }
  const objectGroupIndex = Math.max(0, Math.floor(segmentIndex / 4) - 1);
  return objectGroupIndex % 2 === 0;
}
