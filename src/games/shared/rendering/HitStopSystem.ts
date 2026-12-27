/**
 * Shim de compatibilidad (Fase 2.2). La implementación vive en
 * `@arcadekernel/gameplay-kit` (`packages/gameplay-kit/src/juice/HitStopSystem.ts`);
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
} from "@arcadekernel/gameplay-kit";
export type { JuiceHitStopPolicyState, HitStopPriority as HitStopPriorityValue } from "@arcadekernel/gameplay-kit";
