/**
 * Shim de compatibilidad (Fase 2.2). La implementación vive en
 * `@arcadekernel/gameplay-kit` (`packages/gameplay-kit/src/mutators/MutatorRegistry.ts`).
 * Consumidores fuera del alcance 2.2 siguen importando desde aquí sin cambios.
 */
export {
  MutatorRegistry,
  BENEFICIAL_MUTATORS,
  NEGATIVE_MUTATORS,
  registerMutatorHook,
  applyMutatorHooks,
} from "@arcadekernel/gameplay-kit";
export type {
  EmpAbilityComponent,
  MutatorComponentRegistry,
  MutatorHookWithId,
  MutatorHookGeneric,
  Rarity,
  MutatorTargetContext,
  BeneficialMutator,
} from "@arcadekernel/gameplay-kit";
