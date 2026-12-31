export {
  DEFAULT_WEB_KEY_BINDINGS,
  WebInputController,
  type WebInputControllerOptions,
  type WebInputFrameSnapshot,
} from "./WebInputController";

export {
  mountArcadeCanvasGame,
  useArcadeGame,
  type ArcadeGameConstructor,
  type MountedArcadeCanvasGame,
  type UseArcadeGameOptions,
  type UseArcadeGameResult,
} from "./useArcadeGame";

export {
  ArcadeBossBar,
  ArcadeComboBadge,
  ArcadeGoIndicator,
  ArcadeHealthBar,
  type ArcadeBossBarProps,
  type ArcadeComboBadgeProps,
  type ArcadeGoIndicatorProps,
  type ArcadeHealthBarProps,
} from "./ui/ArcadeHudBars";

export {
  ArcadePauseOverlay,
  type ArcadePauseOverlayLabels,
  type ArcadePauseOverlayProps,
} from "./ui/ArcadePauseOverlay";

export {
  WebTouchControls,
  type WebTouchButtonSpec,
  type WebTouchControlsProps,
} from "./ui/WebTouchControls";

export { DEFAULT_WEB_ARCADE_THEME } from "./theme/defaultWebUiTheme";
