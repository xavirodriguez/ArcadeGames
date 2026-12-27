/**
 * Registro de drawers/efectos de Geometry Wars sobre un Renderer (presentación).
 *
 * Extraído de `GeometryWarsGame.initializeRenderer` en el Paso 2.3: la clase
 * de simulación (paquete `@arcadekernel/games`) no importa rendering; este hook
 * lo registra la subclase cliente vía el recurso `GeometryWarsRendererHook`.
 */
import type { Renderer, World } from "@arcadekernel/core";
import type { GeometryWarsComponentRegistry, GeometryWarsEventRegistry } from "@arcadekernel/games";

export function registerGeometryWarsRenderer(
  renderer: Renderer<GeometryWarsComponentRegistry>,
  _world: World<GeometryWarsComponentRegistry, GeometryWarsEventRegistry>
): void {
  const { registerSharedVFX } = require("../../shared/rendering/SharedVFX");
  registerSharedVFX(renderer);

  if (renderer.type === "canvas") {
    const {
      drawPlayerShip,
      drawBullet,
      drawChaser,
      drawEvader,
      drawGrunt,
      drawParticle,
      drawEnemySeeker,
      drawEnemyFastSeeker,
      drawGeometryWarsBackground
    } = require("./GeometryWarsCanvasVisuals");
    renderer.registerShape("gw_player", drawPlayerShip);
    renderer.registerShape("gw_bullet", drawBullet);
    renderer.registerShape("gw_chaser", drawChaser);
    renderer.registerShape("gw_evader", drawEvader);
    renderer.registerShape("gw_grunt", drawGrunt);
    renderer.registerShape("gw_particle", drawParticle);
    renderer.registerShape("gw_seeker", drawEnemySeeker);
    renderer.registerShape("gw_fast_seeker", drawEnemyFastSeeker);
    renderer.registerBackgroundEffect("gw_bg", drawGeometryWarsBackground);
  } else if (renderer.type === "skia") {
    const {
      drawSkiaPlayerShip,
      drawSkiaBullet,
      drawSkiaChaser,
      drawSkiaEvader,
      drawSkiaGrunt,
      drawSkiaParticle,
      drawSkiaEnemySeeker,
      drawSkiaEnemyFastSeeker,
      drawSkiaGeometryWarsBackground
    } = require("./GeometryWarsSkiaVisuals");
    renderer.registerShape("gw_player", drawSkiaPlayerShip);
    renderer.registerShape("gw_bullet", drawSkiaBullet);
    renderer.registerShape("gw_chaser", drawSkiaChaser);
    renderer.registerShape("gw_evader", drawSkiaEvader);
    renderer.registerShape("gw_grunt", drawSkiaGrunt);
    renderer.registerShape("gw_particle", drawSkiaParticle);
    renderer.registerShape("gw_seeker", drawSkiaEnemySeeker);
    renderer.registerShape("gw_fast_seeker", drawSkiaEnemyFastSeeker);
    renderer.registerBackgroundEffect("gw_bg", drawSkiaGeometryWarsBackground);
  }
}
