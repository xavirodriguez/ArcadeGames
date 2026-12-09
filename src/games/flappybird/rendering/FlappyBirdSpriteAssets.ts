import type { SpriteAnimatorComponent } from "../../shared/sprites";

/** All sprite sheet IDs built for Flappy Bird via `assets/sprites/sources/flappybird/`. */
export const FLAPPY_SPRITE_IDS = [
  "flappybird_bird",
  "flappybird_pipe_standard",
  "flappybird_pipe_damaged",
  "flappybird_pipe_rusted",
  "flappybird_ground",
  "flappybird_vfx_flap_burst",
  "flappybird_vfx_glide_trail",
  "flappybird_vfx_near_miss_sparks",
  "flappybird_vfx_pipe_clearance",
  "flappybird_vfx_death",
  "flappybird_ui_announcement",
  "flappybird_ui_mission_hud",
  "flappybird_bg_nebula_set",
  "flappybird_bg_megastructure_set",
] as const;

export type FlappySpriteId = (typeof FLAPPY_SPRITE_IDS)[number];

/** Canonical asset entries matching `GameDefinition.assets.sprites` (`{ id, path }[]`). */
export const FLAPPY_SPRITE_ASSET_ENTRIES: Array<{ id: string; path: string }> =
  FLAPPY_SPRITE_IDS.map((id) => ({
    id,
    path: `assets/sprites/generated/flappybird/${id}.atlas.png`,
  }));

const PIPE_VARIANT_TO_SHEET: Record<string, FlappySpriteId> = {
  standard: "flappybird_pipe_standard",
  damaged: "flappybird_pipe_damaged",
  rusted: "flappybird_pipe_rusted",
};

/** Resolve the canonical pipe sprite sheet ID for a Flappy Bird pipe variant. */
export function resolvePipeSpriteSheetId(variant: string): FlappySpriteId {
  return PIPE_VARIANT_TO_SHEET[variant] ?? "flappybird_pipe_standard";
}

/** Create a lightweight presentation-only animator targeting a Flappy Bird sprite sheet. */
export function createFlappyStaticAnimator(
  sheetId: FlappySpriteId,
  scale = 1
): SpriteAnimatorComponent {
  return {
    type: "SpriteAnimator",
    sheetId,
    currentAnim: "default",
    frameIndex: 0,
    timer: 0,
    flipX: false,
    scale,
  };
}
