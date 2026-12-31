import React from "react";
import type { ManifestAudioController } from "@arcadekernel/core";
import type { RenderLayerToggleRegistry } from "@arcadekernel/renderer-2d";
import { DEFAULT_WEB_ARCADE_THEME } from "../theme/defaultWebUiTheme";

/** Localized copy injected by the app root (ADR-026). @public */
export interface ArcadePauseOverlayLabels {
  readonly title: string;
  readonly resume: string;
  readonly restart: string;
  readonly sfxVolume: string;
  readonly bgmVolume: string;
  readonly layersHeading?: string;
}

/** Props for {@link ArcadePauseOverlay}. @public */
export interface ArcadePauseOverlayProps {
  readonly open: boolean;
  readonly labels: ArcadePauseOverlayLabels;
  readonly sfxVolume: number;
  readonly bgmVolume: number;
  readonly onSfxVolumeChange: (value: number) => void;
  readonly onBgmVolumeChange: (value: number) => void;
  readonly onResume: () => void;
  readonly onRestart: () => void;
  readonly audioController?: ManifestAudioController;
  readonly layerRegistry?: RenderLayerToggleRegistry;
  readonly layerStates?: Readonly<Record<string, boolean>>;
  readonly onToggleLayer?: (layerId: string, enabled: boolean) => void;
}

/**
 * Reusable Web pause/settings overlay with audio volume sliders and visual layer toggles.
 * @public
 */
export function ArcadePauseOverlay({
  open,
  labels,
  sfxVolume,
  bgmVolume,
  onSfxVolumeChange,
  onBgmVolumeChange,
  onResume,
  onRestart,
  audioController,
  layerRegistry,
  layerStates,
  onToggleLayer,
}: ArcadePauseOverlayProps): React.ReactElement | null {
  if (!open) return null;

  const layers = layerRegistry ? layerRegistry.getAll() : [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={labels.title}
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: DEFAULT_WEB_ARCADE_THEME.overlayBackdrop,
        color: DEFAULT_WEB_ARCADE_THEME.overlayText,
      }}
    >
      <div
        style={{
          width: "min(360px, 90%)",
          padding: 20,
          borderRadius: 12,
          background: DEFAULT_WEB_ARCADE_THEME.overlayPanelBg,
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        <h2 style={{ margin: 0, fontSize: 18 }}>{labels.title}</h2>

        <label style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 13 }}>
          <span>{labels.sfxVolume}</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={sfxVolume}
            onChange={(e) => {
              const v = Number(e.target.value);
              audioController?.setVolumes({ sfx: v });
              onSfxVolumeChange(v);
            }}
          />
        </label>

        <label style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 13 }}>
          <span>{labels.bgmVolume}</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={bgmVolume}
            onChange={(e) => {
              const v = Number(e.target.value);
              audioController?.setVolumes({ bgm: v });
              onBgmVolumeChange(v);
            }}
          />
        </label>

        {layers.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {labels.layersHeading && (
              <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.8 }}>{labels.layersHeading}</div>
            )}
            {layers.map((layer) => {
              const checked = layerStates?.[layer.id] ?? layer.enabled;
              return (
                <label
                  key={layer.id}
                  style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      const next = e.target.checked;
                      layerRegistry?.setEnabled(layer.id, next);
                      onToggleLayer?.(layer.id, next);
                    }}
                  />
                  <span>{layer.label ?? layer.id}</span>
                </label>
              );
            })}
          </div>
        )}

        <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
          <button type="button" onClick={onResume}>
            {labels.resume}
          </button>
          <button type="button" onClick={onRestart}>
            {labels.restart}
          </button>
        </div>
      </div>
    </div>
  );
}
