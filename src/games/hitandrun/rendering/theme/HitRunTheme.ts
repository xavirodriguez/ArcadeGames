/**
 * Interface contract for Hit & Run visual themes.
 * Fully decoupled from gameplay simulation logic.
 *
 * Backdrop is dual-backend by contract: every theme must implement both
 * Canvas and Skia painters so native clients never fall back to a blank fill.
 */

import type { SkCanvas } from "@shopify/react-native-skia";
import type { BeltWalkableDepth } from "../../belt/BeltWalkableDepth";
import type {
  EntityRenderSnapshot,
  HudRenderSnapshot,
  BannerRenderSnapshot,
  FeedbackEventSnapshot
} from "./HitRunThemeTypes";

export interface HitRunThemePaletteTokens {
  readonly primary: string;
  readonly secondary: string;
  readonly accent: string;
  readonly background: string;
  readonly paperOrFloor: string;
  readonly inkOrOutline: string;
  readonly vermilionOrRed: string;
  readonly goldOrYellow: string;
  readonly darkOniOrElite: string;
  readonly redOniOrCharger: string;
}

export interface HitRunTheme {
  readonly id: string;
  readonly name: string;
  readonly palette: HitRunThemePaletteTokens;

  /**
   * Render the screen-space atmosphere layer (Canvas 2D): sky, parallax, framing.
   * Runs BEFORE the camera transform; must NOT draw world-anchored geometry here.
   * The walkable floor belongs to {@link renderWalkableFloor} (world-space pass).
   */
  renderBackdrop(
    ctx: CanvasRenderingContext2D,
    viewportWidth: number,
    viewportHeight: number,
    cameraX: number,
    cameraY: number,
    elapsed: number
  ): void;

  /**
   * Native backdrop path for renderers that own a Skia canvas.
   * Required for Canvas/Skia parity — HitRunBackdropSkia calls this first.
   * Screen-space atmosphere only; the floor is {@link renderWalkableFloorSkia}.
   */
  renderBackdropSkia(
    canvas: SkCanvas,
    viewportWidth: number,
    viewportHeight: number,
    cameraX: number,
    cameraY: number,
    elapsed: number
  ): void;

  /**
   * Render the walkable floor band in WORLD space (Canvas 2D).
   * Invoked from the renderer's world-effect pass, which already applies the
   * exact camera transform (position, zoom, VisualOffset) used for entities.
   * Draw with world coordinates: horizontal span [worldLeft, worldRight],
   * vertical band [depth.min, depth.max] on Transform.y.
   */
  renderWalkableFloor(
    ctx: CanvasRenderingContext2D,
    worldLeft: number,
    worldRight: number,
    depth: BeltWalkableDepth
  ): void;

  /** Native Skia counterpart of {@link renderWalkableFloor}; same world-space contract. */
  renderWalkableFloorSkia(
    canvas: SkCanvas,
    worldLeft: number,
    worldRight: number,
    depth: BeltWalkableDepth
  ): void;

  /** Render ground shadow at entity feet position (Transform.y). */
  renderGroundShadow(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    elevation: number,
    rxRatio?: number,
    ryRatio?: number
  ): void;

  /** Render character entity (player, enemies, bosses) translated by elevation. */
  renderEntity(
    ctx: CanvasRenderingContext2D,
    snapshot: EntityRenderSnapshot,
    elapsed: number
  ): void;

  /** Render projectile entity (bullets, rockets, arrows, ofuda). */
  renderProjectile(
    ctx: CanvasRenderingContext2D,
    snapshot: EntityRenderSnapshot,
    elapsed: number
  ): void;

  /** Process and render feedback event effects (decals, particles, kanji, slashes). */
  renderFeedback(
    ctx: CanvasRenderingContext2D,
    event: FeedbackEventSnapshot,
    cameraX: number,
    cameraY: number,
    elapsed: number
  ): void;

  /** Render UI / HUD overlay elements. */
  renderHud(
    ctx: CanvasRenderingContext2D,
    snapshot: HudRenderSnapshot,
    elapsed: number
  ): void;

  /** Render section / wave transition banners (CLEAR, WAVE, etc.). */
  renderSectionBanner(
    ctx: CanvasRenderingContext2D,
    snapshot: BannerRenderSnapshot,
    viewportWidth: number,
    viewportHeight: number,
    elapsed: number
  ): void;

  /** Called when viewport resizes to invalidate/rebuild offscreen caches. */
  onResize(viewportWidth: number, viewportHeight: number): void;

  /** Clean up resources, cached canvases, and event listeners. */
  dispose(): void;
}
