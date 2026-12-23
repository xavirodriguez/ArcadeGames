# ADR-023: Port de la simulación de la campaña de 20 escenarios (`campaign20`)

## Status
Proposed — requiere aprobación de `technical-director` (enmienda de alcance sobre ADR-022).

## Date
2026-12-23

## Context

Tras ADR-022, el repositorio hijo `arcade-esteroids` recibió tres commits nuevos
(`298d580`, `db3134d`, `856e8f8`) con una implementación ECS completa de
Asteroids de 20 escenarios combinatorios, documentación de arquitectura y un
registro ampliado de 9 fricciones de API (`ENGINE_FEEDBACK.md`). El repositorio
señalado para eliminación conserva ahora esos commits en la rama verificada
`archive-db3134d` del espejo canónico
`/Users/javierrodriguez/React-Projects/arcade-esteroids-archive`
(`856e8f8301258ef27d03f200da0f8ffb2fc12930`).

El motor local `packages/core` es byte-idéntico a `vendor/tiny-aster/core/src`
en los 6 archivos señalados por el feedback, por lo que las 9 fricciones aplican
1:1 y ninguna impide la portación: son problemas de documentación, de
conveniencia de API o de diagnóstico en desarrollo.

La capa de simulación del juego (`src/games/asteroids/` en el espejo) importa
únicamente `@tiny-aster/core`, `@tiny-aster/gameplay-kit`, `zod` y rutas
relativas; no contiene React, Vite, Canvas, DOM ni `Math.random()`/`Date.now()`.
Esto permite migrarla sin tocar el motor ni el juego Asteroids existente del
monorepo (`src/games/asteroids/AsteroidsGameClient.ts` + `@tiny-aster/games`).

## Decision

1. **Fuente de verdad ampliada**: ADR-022 pasa a cubrir también el commit
   `856e8f8` de `archive-db3134d` como fuente de solo lectura para `campaign20`.
   `vendor/tiny-aster/` sigue excluido de la fusión inversa.
2. **Ubicación y alcance**: portar solo la capa de simulación a
   `src/games/asteroids/campaign20/` (config zod, types, `scenarioMath`,
   `EntityFactory`, 8 sistemas, `AsteroidsCampaignGame` y suite Jest).
   Se renombran únicamente la clase/opts y el `gameId` por defecto
   (`'asteroids-campaign20'`) para evitar colisiones con el juego existente.
3. **Sin cambios de API en Core en este PR**: los hallazgos P0 se resuelven con
   JSDoc contractual y un guardrail estático (Guard 3d en
   `scripts/check-game-patterns.ts`); los cambios de API (`autoStart`,
   `onConfigureWorld`, `mode: "clamp"`, reloj inyectable, desbloqueo de
   `gameplayRandom` en `onInitializeEntities`) quedan para ADRs específicos.
4. **Fases diferidas**: render Canvas/Skia, host de escenarios y registro en
   `src/app/` no se portan en este PR; corresponden a las fases 2–4 de ADR-022
   y requieren coordinación con `gameplay-programmer` y `technical-artist`.

## Consequences

### Positive
- Las 20 escenarios, 8 arquetipos de enemigo, jefe multiparte, campos de fuerza,
  portales, tormenta solar, explosiones en cadena y objetivos combinatorios quedan
  preservados en el monorepo y verificados contra el motor real.
- El juego Asteroids existente y sus mods/renders no se modifican: cero riesgo de
  regresión en la app Expo ni en el servidor headless.
- La suite de 13 tests (600 ticks de hash determinista, restore, explosiones en
  cadena, portales, jefe y `restart()`) sirve de oráculo para futuras promociones
  de helpers a `@tiny-aster/gameplay-kit`.

### Negative / Risks
- Duplicación temporal de conceptos de Asteroids entre `@tiny-aster/games` y
  `campaign20` hasta que se decida la unificación (ADR-015 / W7-A).
- `check:duplication` muestra un clone nuevo de 17 líneas entre
  `types/components.ts` y `types/state.ts`, además de la deriva preexistente del
  baseline; requiere decisión de ratchet antes de fusionar en CI.
- El módulo aún no es jugable desde `src/app/`: es simulación verificada, no
  contenido visual integrado.

## Validation Criteria

- `pnpm exec jest --config src/games/asteroids/jest.config.cjs --runInBand campaign20` → 13/13 PASS.
- `pnpm exec jest --config src/games/asteroids/jest.config.cjs --runInBand` → 16 suites / 97 tests PASS.
- Typecheck dirigido del módulo con `tsconfig.json` de la raíz → 0 errores.
- `pnpm run check:agent-guardrails` (salvo `check:duplication`, con deriva
  preexistente documentada) → PASS.

## Related Decisions
- ADR-022 (migración de contenido de `arcade-esteroids`): este ADR extiende su
  fuente de verdad y alcance.
- ADR-015 (topología `packages/games`): `campaign20` vive en `src/games/`, sin
  servidor Colyseus ni consumo headless externo.
- ADR-001 / ADR-004 (determinismo y fixed timestep): verificados por hash de
  snapshot a 600 ticks.
