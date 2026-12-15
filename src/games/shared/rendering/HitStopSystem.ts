/**
 * Shim de compatibilidad (Fase 2.2). La implementación vive en
 * `@tiny-aster/gameplay-kit` (`packages/gameplay-kit/src/juice/HitStopSystem.ts`);
 * el hit-stop es estado autoritativo de simulación, no presentación.
 * Los juegos fuera del alcance 2.2 siguen importando desde aquí sin cambios.
 */
export {
  HitStopPriority,
  JUICE_HIT_STOP_POLICY_RESOURCE,
  isHitStopSystemRegistered,
  isHitStopActive,
  requestHitStop,
  HitStopSystem,
} from "@tiny-aster/gameplay-kit";
export type { JuiceHitStopPolicyState, HitStopPriority as HitStopPriorityValue } from "@tiny-aster/gameplay-kit";
