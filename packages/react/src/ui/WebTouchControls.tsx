import React from "react";
import type { TouchInputState } from "@arcadekernel/core";
import { DEFAULT_WEB_ARCADE_THEME } from "../theme/defaultWebUiTheme";

/** Button descriptor for {@link WebTouchControls}. @public */
export interface WebTouchButtonSpec {
  readonly action: string;
  readonly label: string;
}

/** Props for {@link WebTouchControls}. @public */
export interface WebTouchControlsProps {
  readonly touchState: TouchInputState;
  readonly buttons: readonly WebTouchButtonSpec[];
  readonly dpadRadiusPx?: number;
}

/**
 * Pure Web DOM virtual D-pad and action buttons writing directly into {@link TouchInputState}
 * without triggering React `setState` re-renders during touch interaction.
 * @public
 */
export function WebTouchControls({
  touchState,
  buttons,
  dpadRadiusPx = 48,
}: WebTouchControlsProps): React.ReactElement {
  const updatePad = (clientX: number, clientY: number, rect: { left: number; top: number; width: number; height: number }) => {
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const nx = Math.max(-1, Math.min(1, (clientX - cx) / Math.max(1, dpadRadiusPx)));
    const ny = Math.max(-1, Math.min(1, (clientY - cy) / Math.max(1, dpadRadiusPx)));
    touchState.setMoveAxis(Math.abs(nx) < 0.15 ? 0 : nx, Math.abs(ny) < 0.15 ? 0 : ny);
  };

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "space-between",
        padding: 16,
      }}
    >
      <div
        role="group"
        aria-label="Virtual D-Pad"
        style={{
          width: dpadRadiusPx * 2,
          height: dpadRadiusPx * 2,
          borderRadius: "50%",
          background: DEFAULT_WEB_ARCADE_THEME.dpadBg,
          pointerEvents: "auto",
          touchAction: "none",
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture?.(e.pointerId);
          updatePad(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
        }}
        onPointerMove={(e) => {
          if (e.buttons > 0 || e.pressure > 0) {
            updatePad(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
          }
        }}
        onPointerUp={() => touchState.setMoveAxis(0, 0)}
        onPointerCancel={() => touchState.setMoveAxis(0, 0)}
      />

      <div style={{ display: "flex", gap: 10, pointerEvents: "auto" }}>
        {buttons.map((btn) => (
          <button
            key={btn.action}
            type="button"
            style={{
              minWidth: 52,
              minHeight: 52,
              borderRadius: "50%",
              touchAction: "none",
            }}
            onPointerDown={() => touchState.setButton(btn.action, true)}
            onPointerUp={() => touchState.setButton(btn.action, false)}
            onPointerCancel={() => touchState.setButton(btn.action, false)}
            onPointerLeave={() => touchState.setButton(btn.action, false)}
          >
            {btn.label}
          </button>
        ))}
      </div>
    </div>
  );
}
