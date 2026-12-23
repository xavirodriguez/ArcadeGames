/**
 * Compatibilidad del oráculo de la campaña de 20 escenarios.
 *
 * Los helpers puros fueron promovidos a `@tiny-aster/gameplay-kit`
 * (`physics/fieldMath.ts`) según ADR-024. Este módulo conserva las rutas de
 * import relativas del port sin duplicar implementaciones.
 */
export {
  computeGravityForce,
  computeMagnetForce,
  computeCurrentForce,
  reflectVelocity,
  computeLeadAngle,
  computeDtScaleAt,
  isPointShelteredFromSolar,
  computeScenarioStars,
} from "@tiny-aster/gameplay-kit";
export type { Vec2 } from "@tiny-aster/gameplay-kit";
