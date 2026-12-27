import { Renderer, RendererUtils } from "@arcadekernel/core";
import { ShmupComponentRegistry } from "../types/ShmupTypes";
import {
  drawShmupPlayer,
  drawShmupOption,
  drawShmupEnemy,
  drawShmupStarfield
} from "./ShmupCanvasVisuals";
import {
  drawSkiaShmupPlayer,
  drawSkiaShmupOption,
  drawSkiaShmupEnemy,
  drawSkiaShmupStarfield
} from "./ShmupSkiaVisuals";
import {
  drawThemeCanvasPlayerBullet,
  drawThemeCanvasEnemyBullet,
  drawThemeSkiaPlayerBullet,
  drawThemeSkiaEnemyBullet
} from "./ShmupProjectileThemeRouting";
import { CanvasShmupParticleDrawer } from "./ShmupParticleVisuals";
import { SkiaShmupParticleDrawer } from "./ShmupSkiaParticleVisuals";
import { createShmupBloomPostProcess } from "./ShmupBloomPostProcess";
import { createShmupDamageVignettePostProcess } from "./ShmupDamageVignettePostProcess";
import {
  createSkiaShmupBloomPostProcess,
  createSkiaShmupDamageVignettePostProcess
} from "./ShmupSkiaPostProcess";
import {
  drawShmupWaveAnnouncementCanvas,
  drawShmupWaveAnnouncementSkia
} from "./ShmupWaveAnnouncementForeground";
import {
  FloatingTextScoreEffect,
  SkiaFloatingTextScoreEffect,
  registerSharedVFXAssets
} from "../../shared/rendering/SharedVFX";

export function initializeShmupRenderer(renderer: Renderer<ShmupComponentRegistry, unknown>): void {
  // Shared VFX shapes (floating_text, shockwave, etc.) when available.
  try {
    registerSharedVFXAssets(renderer);
  } catch {
    /* optional on backends without full shared registry */
  }

  RendererUtils.registerAssets(renderer, {
    canvas: (r) => {
      r.registerBackgroundEffect("shmup_starfield", drawShmupStarfield);
      r.registerShape("shmup_player", drawShmupPlayer);
      r.registerShape("shmup_option", drawShmupOption);
      r.registerShape("shmup_enemy", drawShmupEnemy);
      r.registerShape("shmup_player_bullet", drawThemeCanvasPlayerBullet);
      r.registerShape("shmup_enemy_bullet", drawThemeCanvasEnemyBullet);
      r.registerShape("particle", CanvasShmupParticleDrawer);
      r.registerShape("floating_text", FloatingTextScoreEffect);
      r.registerPostProcessEffect?.("shmup_bloom", createShmupBloomPostProcess());
      r.registerPostProcessEffect?.("shmup_damage_vignette", createShmupDamageVignettePostProcess());
      r.registerForegroundEffect?.("shmup_wave_announcement", drawShmupWaveAnnouncementCanvas);
    },
    skia: (r) => {
      r.registerBackgroundEffect("shmup_starfield", drawSkiaShmupStarfield);
      r.registerShape("shmup_player", drawSkiaShmupPlayer);
      r.registerShape("shmup_option", drawSkiaShmupOption);
      r.registerShape("shmup_enemy", drawSkiaShmupEnemy);
      r.registerShape("shmup_player_bullet", drawThemeSkiaPlayerBullet);
      r.registerShape("shmup_enemy_bullet", drawThemeSkiaEnemyBullet);
      r.registerShape("particle", SkiaShmupParticleDrawer);
      r.registerShape("floating_text", SkiaFloatingTextScoreEffect);
      r.registerPostProcessEffect?.("shmup_bloom", createSkiaShmupBloomPostProcess<ShmupComponentRegistry>());
      r.registerPostProcessEffect?.("shmup_damage_vignette", createSkiaShmupDamageVignettePostProcess<ShmupComponentRegistry>());
      r.registerForegroundEffect?.("shmup_wave_announcement", drawShmupWaveAnnouncementSkia);
    }
  });
}
