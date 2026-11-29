# Out Run artwork — implementación y verificación

La fuente visual sigue siendo [`OUTRUN_ARTWORK.md`](./OUTRUN_ARTWORK.md). Este documento
describe cómo se aterrizó esa especificación en incrementos pequeños, sin cambiar la
simulación ni la geometría de `projectRoad()`.

> La tabla de fases y números de PR (hasta la "Fase 9 · PR Actual") se retiró: dejó de
> actualizarse y los PR no son fuente de verdad. Está archivada en
> `docs/HISTORICAL_RECORD.md` §3. El estado canónico de Out Run es
> `docs/OUTRUN_JAVASCRIPT_RACER_EVOLUTION_ROADMAP.md` §14.

## Arquitectura de Visual Mods (`src/games/outrun/mods/`)

- `types.ts`: Define la interfaz `OutrunVisualMod`, `OutrunBitmapSpriteSpec`, `OutrunRoadsideDrawParams` y `OutrunTrafficDrawParams`.
- `classic/ClassicMod.ts`: Implementa el comportamiento por defecto de Outrun (coches/asfalto/árboles) preservando el comportamiento existente.
- `registry.ts`: Mantiene la tabla `MOD_REGISTRY` (`registerVisualMod`, `resolveVisualMod`, `listVisualMods`).
- `applyVisualMod.ts`: Resuelve el mod activo a partir de `gameOptions.mod` / `gameOptions.visualMod` / `config.VISUAL_MOD` y registra los recursos `"VisualMod"` y `"Theme"` en el `World`.
- `rendering/OutrunRendererManager.ts`: Expone `initializeOutrunRenderer(renderer, visualMod)` para registrar los drawers del mod activo en Canvas y Skia.

## Restricciones de implementación

- Todo lo decorativo pertenece al renderizado/presentación; no cambia posiciones, colisiones, velocidad ni IA de tráfico.
- La geometría de la carretera sigue viniendo de `projectRoad()`; no se genera una segunda proyección.
- Los datos visuales provienen de la configuración existente o del mod activo; no se introducen dependencias de runtime no deseadas.
- No se considera “terminada” una fase sin CI verde y revisión en pantalla.

## Pruebas automáticas

Las suites de artwork (`OutrunVisualMods.test.ts`, `OutrunScenery.test.ts`,
`OutrunRoadArtwork.test.ts`, `OutrunRoadsideArtwork.test.ts`,
`OutrunVehicleArtwork.test.ts`, `OutrunLighting.test.ts`, `OutrunHudArtwork.test.ts` y
`OutrunPaletteAudit.test.ts`) cubren registro de mods, determinismo, escalas, contraste
WCAG y paridad de comportamiento por defecto.

Canvas y Skia consumen los mismos helpers puros para la geometría y los tokens de color.
La verificación de igualdad píxel a píxel requiere una captura de ambos renderizadores,
con igual tamaño, estado y semilla; las pruebas de lógica no sustituyen esa comparación visual.
