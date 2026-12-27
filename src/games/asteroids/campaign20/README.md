# Campaña combinatoria de 20 escenarios (`campaign20`)

Port de la **capa de simulación** del motor de 20 escenarios desarrollado en
`arcade-esteroids` ("ArcadeKernel Studio"), migrado bajo ADR-022 y ADR-023.

## Procedencia verificada

- Espejo canónico: `/Users/javierrodriguez/React-Projects/arcade-esteroids-archive`
- Commit fuente: `856e8f8301258ef27d03f200da0f8ffb2fc12930` (rama `archive-db3134d`),
  que incluye `db3134d` (campaña de 20 escenarios) y `856e8f8` (JSDoc y feedback).
- Origen de los archivos: `src/games/asteroids/{AsteroidsGame.ts,EntityFactory.ts,
  scenarioMath.ts,config/asteroids.json,types/*,systems/*,__tests__/AsteroidsGame.test.ts}`.
- Adaptaciones mínimas: `AsteroidsGame` → `AsteroidsCampaignGame`,
  `AsteroidsGameOptions` → `AsteroidsCampaignGameOptions`, `gameId` por defecto
  `'asteroids-campaign20'` y renombrado del archivo/suite de test. El resto del
  código de simulación se portó sin reescritura: los 7 hallazgos de
  `ENGINE_FEEDBACK.md` son fricciones de documentación/API, no bloqueos.

## Alcance

Solo simulación determinista sobre `@arcadekernel/core`, `@arcadekernel/gameplay-kit`
y `zod`. Sin dependencias de render, React, Expo, Vite ni plataforma. No se
registra aún en el shell de la app ni se porta `rendering/` o `hosts/`; esos
pasos corresponden a la fase siguiente de ADR-022 y requieren coordinación con
`gameplay-programmer` y `technical-artist`.

## Mecánicas incluidas

- 20 escenarios en 4 familias (`space`, `enemies`, `structures`, `physics`) y
  6 biomas, validados con `AsteroidsConfigSchema` (zod).
- Campos de fuerza: gravedad suavizada, imanes con inversión de polaridad,
  corrientes direccionales, nebulosas de arrastre/volátiles y zonas de escala
  temporal local.
- Portales enlazados por `pairId` con cooldown anti-bucle.
- Tormenta solar con comprobación de cobertura y espacio fracturado.
- Jefe multiparte `leviathan_body` + 4 `leviathan_part`, 8 arquetipos de
  enemigo y 5 interactuables (minas, torretas, reactores, generadores, núcleo).
- Objetivos combinatorios (`destroy_all`, `sabotage`, `survival`, `boss_parts`),
  explosiones en cadena BFS y modos `campaign` / `free`.

## Verificación

`pnpm exec jest --config src/games/asteroids/jest.config.cjs --runInBand campaign20`
→ 13/13 tests, incluyendo hash idéntico de snapshot en 600 ticks entre familias,
divergencia por semilla, restore sin drift, explosión en cadena (escenario 14),
escudo por generadores, jefe Leviatán, anti-bucle de portales (escenario 19) y
`restart()` con sincronización de `HierarchySystem`.
