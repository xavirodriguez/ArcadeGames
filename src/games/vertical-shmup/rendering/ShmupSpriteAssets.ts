import type { SpriteAnimatorComponent } from "../../shared/sprites";

/** All sprite sheet IDs built for Vertical Shmup Stage 1 via `assets/sprites/sources/shmup/`. */
export const SHMUP_SPRITE_IDS = [
  "shmup_player_ships",
  "shmup_enemies_common",
  "shmup_midbosses",
  "shmup_boss_cloud_serpent",
  "shmup_bullets_pickups",
  "shmup_vfx_explosions",
  "shmup_bg_stage1_parallax",
  "shmup_ui_hud",
] as const;

export type ShmupSpriteId = (typeof SHMUP_SPRITE_IDS)[number];

/** Canonical asset entries matching `VerticalShmupDefinition.assets.sprites` (`{ id, path }[]`). */
export const SHMUP_SPRITE_ASSET_ENTRIES: Array<{ id: string; path: string }> =
  SHMUP_SPRITE_IDS.map((id) => ({
    id,
    path: `assets/sprites/generated/shmup/${id}.atlas.png`,
  }));

/** Sprite sheet id used to render the Type-A player fighter (default frame: center). */
export const SHMUP_PLAYER_SHEET = "shmup_player_ships";
/** Sprite sheet id used to render the two orbiting Type-A options. */
export const SHMUP_OPTION_SHEET = "shmup_player_ships";
/** Sprite sheet id used to render common enemies (archetype selects the frame). */
export const SHMUP_ENEMY_SHEET = "shmup_enemies_common";
/** Sprite sheet id used to render Stage 1 mid-bosses. */
export const SHMUP_MIDBOSS_SHEET = "shmup_midbosses";
/** Sprite sheet id used to render the Cloud Serpent boss. */
export const SHMUP_BOSS_SHEET = "shmup_boss_cloud_serpent";
/** Sprite sheet id used to render bullets, pickups and the graze ring. */
export const SHMUP_BULLET_PICKUP_SHEET = "shmup_bullets_pickups";
/** Sprite sheet id used to render explosion / bomb-flash VFX. */
export const SHMUP_VFX_SHEET = "shmup_vfx_explosions";
/** Sprite sheet id used for the Stage 1 parallax background layers. */
export const SHMUP_BG_SHEET = "shmup_bg_stage1_parallax";

/** Map an enemy archetype to the authored sprite-sheet animation clip. */
export function shmupEnemySpriteClip(archetype: string): { sheet: string; clip: string } {
  if (archetype === "boss") return { sheet: SHMUP_BOSS_SHEET, clip: "idle" };
  switch (archetype) {
    case "scout": return { sheet: SHMUP_ENEMY_SHEET, clip: "drone" };
    case "interceptor": return { sheet: SHMUP_ENEMY_SHEET, clip: "interceptor" };
    case "armored": return { sheet: SHMUP_ENEMY_SHEET, clip: "turret" };
    case "support": return { sheet: SHMUP_ENEMY_SHEET, clip: "escort" };
    default: return { sheet: SHMUP_ENEMY_SHEET, clip: "drone" };
  }
}

/** Create a static (single-frame) SpriteAnimatorComponent targeting a shmup sheet. */
export function createShmupStaticAnimator(
  sheetId: ShmupSpriteId,
  currentAnim = "idle",
  scale = 1
): SpriteAnimatorComponent {
  return {
    type: "SpriteAnimator",
    sheetId,
    currentAnim,
    frameIndex: 0,
    timer: 0,
    finished: false,
    flipX: false,
    scale,
  };
}
