import type { CoreComponentRegistry, Theme, World } from "@arcadekernel/core";
import { THEME_RESOURCE_KEY } from "@arcadekernel/core";
import { colors } from "../../../theme/colors";
import { SUMI_E_SEMANTIC_TOKENS } from "../../../theme/sumi-e";
import type { DrawBlendMode } from "./DrawAdapter";
import type {
  MutablePixelFxPalette,
  PixelFxPalette,
  SharedVFXPrimitiveName
} from "./VFXPrimitives";

/** Gameplay meaning carried to presentation without transferring gameplay authority. */
export type VFXFamily = "combat" | "traversal" | "interaction" | "temporal";
export type VFXVisualProfileId = "arcade-neon" | "sumi-e";

export interface CombatVFXContext {
  readonly direction?: number;
  readonly intensity?: number;
  readonly impactX?: number;
  readonly impactY?: number;
  readonly material?: "metal" | "stone" | "wood" | "energy" | "organic";
  readonly sourceEntity?: number;
  readonly targetEntity?: number;
}

export interface TraversalVFXContext {
  readonly velocityX: number;
  readonly velocityY: number;
  readonly surface?: "ground" | "ice" | "water" | "wall" | "air";
  readonly phase?: "takeoff" | "landing" | "dash" | "slide" | "contact" | "teleport" | "mechanical";
}

export interface InteractionVFXContext {
  readonly sourceEntity?: number;
  readonly targetEntity?: number;
  readonly distance?: number;
  readonly medium?: "pickup" | "switch" | "magnetism" | "contact" | "interface";
}

export interface TemporalVFXContext {
  readonly phase: "enter" | "hold" | "exit";
  readonly focalX?: number;
  readonly focalY?: number;
  readonly presentationFactor?: number;
}

export interface VFXPresentationPlacement {
  readonly x?: number;
  readonly y?: number;
  readonly rotation?: number;
  readonly scale?: number;
  /** Seconds; forwarded to the existing ECS TTL component. */
  readonly ttl?: number;
}

interface VFXEffectDescriptorBase {
  readonly id: string;
  readonly primitive: SharedVFXPrimitiveName;
  readonly profile: VFXVisualProfileId;
  readonly presentation?: VFXPresentationPlacement;
}

export type VFXEffectDescriptor =
  | (VFXEffectDescriptorBase & { readonly family: "combat"; readonly context: CombatVFXContext })
  | (VFXEffectDescriptorBase & { readonly family: "traversal"; readonly context: TraversalVFXContext })
  | (VFXEffectDescriptorBase & { readonly family: "interaction"; readonly context: InteractionVFXContext })
  | (VFXEffectDescriptorBase & { readonly family: "temporal"; readonly context: TemporalVFXContext });

export interface VFXSemanticTokens {
  readonly primary: string;
  readonly secondary: string;
  readonly accent: string;
  readonly neutral: string;
  readonly warning: string;
  readonly energy: string;
  readonly reward: string;
}

export interface VFXVisualProfile {
  readonly id: VFXVisualProfileId;
  /** Blend mode reserved for incandescent/hot inner cores (`source-over` on light surfaces). */
  readonly hotBlendMode: DrawBlendMode;
  readonly tokens: VFXSemanticTokens;
  readonly paletteByFamily: Readonly<Record<VFXFamily, PixelFxPalette>>;
}

const ARCADE_NEON_PALETTES: Readonly<Record<VFXFamily, PixelFxPalette>> = Object.freeze({
  combat: Object.freeze({
    core: colors.white,
    highlight: colors.yellow,
    body: colors.danger,
    accent: colors.orange
  }),
  traversal: Object.freeze({
    core: colors.white,
    highlight: colors.cyan,
    body: colors.green,
    accent: colors.blueLight
  }),
  interaction: Object.freeze({
    core: colors.white,
    highlight: colors.gold,
    body: colors.gold,
    accent: colors.cyan
  }),
  temporal: Object.freeze({
    core: colors.white,
    highlight: colors.violet,
    body: colors.pink,
    accent: colors.magenta
  })
});

const SUMI_E_PALETTES: Readonly<Record<VFXFamily, PixelFxPalette>> = Object.freeze({
  combat: Object.freeze({
    core: SUMI_E_SEMANTIC_TOKENS.surface.paperLight,
    highlight: SUMI_E_SEMANTIC_TOKENS.ui.seal,
    body: SUMI_E_SEMANTIC_TOKENS.threat.glow,
    accent: SUMI_E_SEMANTIC_TOKENS.text.primary
  }),
  traversal: Object.freeze({
    core: SUMI_E_SEMANTIC_TOKENS.surface.paperLight,
    highlight: SUMI_E_SEMANTIC_TOKENS.player.projectileGlow,
    body: SUMI_E_SEMANTIC_TOKENS.player.trail,
    accent: SUMI_E_SEMANTIC_TOKENS.landscape.ink
  }),
  interaction: Object.freeze({
    core: SUMI_E_SEMANTIC_TOKENS.surface.paperLight,
    highlight: SUMI_E_SEMANTIC_TOKENS.reward.primary,
    body: SUMI_E_SEMANTIC_TOKENS.reward.primary,
    accent: SUMI_E_SEMANTIC_TOKENS.ui.seal
  }),
  temporal: Object.freeze({
    core: SUMI_E_SEMANTIC_TOKENS.surface.paperLight,
    highlight: SUMI_E_SEMANTIC_TOKENS.player.shield,
    body: SUMI_E_SEMANTIC_TOKENS.ui.seal,
    accent: SUMI_E_SEMANTIC_TOKENS.landscape.ink
  })
});

export const VFX_VISUAL_PROFILES = {
  "arcade-neon": {
    id: "arcade-neon",
    hotBlendMode: "lighter",
    tokens: {
      primary: colors.cyan,
      secondary: colors.magenta,
      accent: colors.pink,
      neutral: colors.white,
      warning: colors.danger,
      energy: colors.green,
      reward: colors.gold
    },
    paletteByFamily: ARCADE_NEON_PALETTES
  },
  "sumi-e": {
    id: "sumi-e",
    hotBlendMode: "source-over",
    tokens: {
      primary: SUMI_E_SEMANTIC_TOKENS.text.primary,
      secondary: SUMI_E_SEMANTIC_TOKENS.landscape.ink,
      accent: SUMI_E_SEMANTIC_TOKENS.ui.seal,
      neutral: SUMI_E_SEMANTIC_TOKENS.surface.paper,
      warning: SUMI_E_SEMANTIC_TOKENS.threat.glow,
      energy: SUMI_E_SEMANTIC_TOKENS.player.trail,
      reward: SUMI_E_SEMANTIC_TOKENS.reward.primary
    },
    paletteByFamily: SUMI_E_PALETTES
  }
} as const satisfies Record<VFXVisualProfileId, VFXVisualProfile>;

function assertNever(value: never): never {
  throw new Error(`Unsupported VFX family: ${String(value)}`);
}

/** Resolve only presentation placement; family context never changes gameplay state. */
export function resolveVFXPlacement(
  descriptor: VFXEffectDescriptor
): VFXPresentationPlacement {
  switch (descriptor.family) {
    case "combat":
      return {
        x: descriptor.context.impactX,
        y: descriptor.context.impactY,
        rotation: descriptor.context.direction,
        ...descriptor.presentation
      };
    case "traversal":
      return {
        rotation:
          descriptor.context.velocityX === 0 && descriptor.context.velocityY === 0
            ? undefined
            : Math.atan2(descriptor.context.velocityY, descriptor.context.velocityX),
        ...descriptor.presentation
      };
    case "interaction":
      return { ...descriptor.presentation };
    case "temporal":
      return {
        x: descriptor.context.focalX,
        y: descriptor.context.focalY,
        ...descriptor.presentation
      };
    default:
      return assertNever(descriptor);
  }
}

/** Resolve semantic family meaning to a palette token, independent of primitive identity. */
export function resolveVFXSemanticColor(
  profile: VFXVisualProfile,
  family: VFXFamily
): string {
  switch (family) {
    case "combat":
      return profile.tokens.warning;
    case "traversal":
      return profile.tokens.energy;
    case "interaction":
      return profile.tokens.reward;
    case "temporal":
      return profile.tokens.accent;
  }
}

/**
 * Resolves the multi-role `PixelFxPalette` for a visual profile and family.
 * Returns a pre-allocated frozen object when no distinct body override is given.
 */
export function resolveVFXPalette(
  profileId: VFXVisualProfileId,
  family: VFXFamily,
  overrideBodyColor?: string
): PixelFxPalette {
  const base = (VFX_VISUAL_PROFILES[profileId] ?? VFX_VISUAL_PROFILES["arcade-neon"]).paletteByFamily[family];
  if (!overrideBodyColor || overrideBodyColor === base.body) {
    return base;
  }
  return {
    core: base.core,
    highlight: base.highlight,
    body: overrideBodyColor,
    accent: base.accent
  };
}

/**
 * Zero-allocation palette resolution into a caller-owned mutable palette buffer.
 */
export function resolveVFXPaletteInto(
  out: MutablePixelFxPalette,
  profileId: VFXVisualProfileId,
  family: VFXFamily,
  overrideBodyColor?: string
): MutablePixelFxPalette {
  const base = (VFX_VISUAL_PROFILES[profileId] ?? VFX_VISUAL_PROFILES["arcade-neon"]).paletteByFamily[family];
  out.core = base.core;
  out.highlight = base.highlight;
  out.body = overrideBodyColor || base.body;
  out.accent = base.accent;
  return out;
}

/**
 * Returns the hot-layer blend mode governed by the active visual profile.
 */
export function resolveVFXHotBlendMode(profileId: VFXVisualProfileId): DrawBlendMode {
  return (VFX_VISUAL_PROFILES[profileId] ?? VFX_VISUAL_PROFILES["arcade-neon"]).hotBlendMode;
}

/**
 * Resolves the active `VFXVisualProfileId` from world theme resources, defaulting to `"arcade-neon"`.
 */
export function resolveActiveVFXProfileId<TComponents extends CoreComponentRegistry = CoreComponentRegistry>(
  world: World<TComponents> | undefined
): VFXVisualProfileId {
  if (!world || typeof world.getResource !== "function") {
    return "arcade-neon";
  }
  const theme = world.getResource<Theme>(THEME_RESOURCE_KEY);
  const rawThemeId =
    theme && typeof theme === "object" && "id" in theme && typeof theme.id === "string"
      ? theme.id
      : theme?.conceptPack?.id;
  const themeId = typeof rawThemeId === "string" ? rawThemeId.toLowerCase() : "";
  if (themeId.includes("sumi")) {
    return "sumi-e";
  }
  const explicitThemeId = world.getResource<string>("ActiveThemeId");
  if (typeof explicitThemeId === "string" && explicitThemeId.toLowerCase().includes("sumi")) {
    return "sumi-e";
  }
  return "arcade-neon";
}
