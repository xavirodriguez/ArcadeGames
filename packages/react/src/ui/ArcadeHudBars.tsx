import React from "react";
import { DEFAULT_WEB_ARCADE_THEME } from "../theme/defaultWebUiTheme";

/** Props for {@link ArcadeHealthBar}. @public */
export interface ArcadeHealthBarProps {
  readonly label: string;
  readonly current: number;
  readonly max: number;
  readonly color?: string;
  readonly backgroundColor?: string;
}

/** Lightweight horizontal health bar with prop-injected localized label (ADR-026). @public */
export function ArcadeHealthBar({
  label,
  current,
  max,
  color = DEFAULT_WEB_ARCADE_THEME.healthFill,
  backgroundColor = DEFAULT_WEB_ARCADE_THEME.healthBg,
}: ArcadeHealthBarProps): React.ReactElement {
  const safeMax = Math.max(1, max);
  const pct = Math.max(0, Math.min(100, (current / safeMax) * 100));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 180 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 700 }}>
        <span>{label}</span>
        <span>
          {Math.max(0, Math.round(current))}/{Math.round(safeMax)}
        </span>
      </div>
      <div style={{ height: 10, borderRadius: 999, background: backgroundColor, overflow: "hidden" }}>
        <div
          style={{
            width: `${pct}%`,
            height: "100%",
            background: color,
            transition: "width 90ms linear",
          }}
        />
      </div>
    </div>
  );
}

/** Props for {@link ArcadeBossBar}. @public */
export interface ArcadeBossBarProps {
  readonly bossName: string;
  readonly current: number;
  readonly max: number;
  readonly accentColor?: string;
}

/** Boss health bar overlay. @public */
export function ArcadeBossBar({
  bossName,
  current,
  max,
  accentColor = DEFAULT_WEB_ARCADE_THEME.bossFill,
}: ArcadeBossBarProps): React.ReactElement | null {
  if (current <= 0 || max <= 0) return null;
  const pct = Math.max(0, Math.min(100, (current / max) * 100));
  return (
    <div style={{ width: "min(480px, 90%)", margin: "0 auto" }}>
      <div style={{ fontSize: 13, fontWeight: 800, textTransform: "uppercase", marginBottom: 4 }}>
        {bossName}
      </div>
      <div style={{ height: 12, borderRadius: 4, background: DEFAULT_WEB_ARCADE_THEME.bossBg, overflow: "hidden" }}>
        <div style={{ width: `${pct}%`, height: "100%", background: accentColor }} />
      </div>
    </div>
  );
}

/** Props for {@link ArcadeComboBadge}. @public */
export interface ArcadeComboBadgeProps {
  readonly count: number;
  readonly hitLabel: string;
}

/** Combo counter pill shown when `count > 1`. @public */
export function ArcadeComboBadge({
  count,
  hitLabel,
}: ArcadeComboBadgeProps): React.ReactElement | null {
  if (count <= 1) return null;
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "baseline",
        gap: 6,
        padding: "4px 10px",
        borderRadius: 8,
        background: DEFAULT_WEB_ARCADE_THEME.comboBg,
        fontWeight: 800,
      }}
    >
      <span style={{ fontSize: 22 }}>{count}</span>
      <span style={{ fontSize: 12 }}>{hitLabel}</span>
    </div>
  );
}

/** Props for {@link ArcadeGoIndicator}. @public */
export interface ArcadeGoIndicatorProps {
  readonly visible: boolean;
  readonly label: string;
}

/** Belt-scroller "GO ->" progression prompt. @public */
export function ArcadeGoIndicator({
  visible,
  label,
}: ArcadeGoIndicatorProps): React.ReactElement | null {
  if (!visible) return null;
  return (
    <div
      style={{
        padding: "6px 14px",
        borderRadius: 8,
        background: DEFAULT_WEB_ARCADE_THEME.goBg,
        color: DEFAULT_WEB_ARCADE_THEME.goText,
        fontWeight: 900,
        letterSpacing: 1.5,
      }}
    >
      {label}
    </div>
  );
}
