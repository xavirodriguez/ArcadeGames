import type { Renderer, World } from "@arcadekernel/core";
import type { GeometryWarsComponentRegistry, GeometryWarsEventRegistry } from "./GeometryWarsRegistry";

/** Registra systems de presentación (p. ej. KineticFlow) desde la app. */
export type GWRegisterPresentationSystems = (
  world: World<GeometryWarsComponentRegistry, GeometryWarsEventRegistry>
) => void;

/** Hook de registro de drawers/efectos sobre un Renderer (lo registra la app). */
export const GEOMETRY_WARS_RENDERER_HOOK_RESOURCE = "GeometryWarsRendererHook";
export type GeometryWarsRendererHook = (
  renderer: Renderer<GeometryWarsComponentRegistry>,
  world: World<GeometryWarsComponentRegistry, GeometryWarsEventRegistry>
) => void;
