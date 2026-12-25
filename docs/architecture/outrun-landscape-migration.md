# OutRun Landscape Contract — guía de migración

Este documento acompaña al contrato de `OutrunLandscapeTypes.ts`. Es una guía operativa para que las siguientes PRs migren el sistema sin introducir una reescritura transversal.

## Estado inicial de master

- Fondo y hora: `config.visual.stages` → `createVisualPaletteResource`.
- Roadside: `RoadSegment.scenarioId` → `resolveScenarioDecorKind` durante `generateRoad`.
- Horizonte legacy: `resolveOutrunHorizonContext` usa `roadData.segments[0]?.scenarioId`.
- Canvas y Skia: comparten resoluciones/layouts en algunas capas, pero conservan drawers backend específicos.

## Secuencia recomendada

### Paso 1 — Catálogo base
Crear el registro de descriptores solo para las identidades que pueden mapearse honestamente con el arte existente:
- `coast.default`
- `desert.default`
- `sierra.default`

No registrar todavía forest/urban como paisajes terminados. Sus IDs están reservados en el union type para que las propuestas futuras no requieran redefinir la taxonomía.

### Paso 2 — Resolver puro
Crear funciones puras:
- validar ruta no vacía y transición en [0, 1];
- normalizar progreso de carrera según las reglas ya existentes;
- resolver índice, progreso de etapa y etapa siguiente;
- calcular blend suavizado con la semántica actual;
- resolver descriptor actual/siguiente.

Tests: progreso 0, límites exactos, transición 0/0.5/1, última etapa, ruta de una etapa y entradas inválidas.

### Paso 3 — Asignación de segmentos
La generación debe asignar `landscapeId` de forma determinista a cada segmento a partir de la ruta. Mantener `scenarioId` como compatibilidad.

No calcular la identidad con el reloj, `Math.random` o el estado actual del jugador. La carretera generada debe conservar la misma asignación.

### Paso 4 — Resolver el paisaje visible
El horizonte y el roadside deben derivarse del tramo/región realmente visible. El uso actual de `segments[0]` en el contexto de horizonte debe retirarse cuando exista una fuente correcta de segmento visible. No sustituirlo por el índice del jugador sin verificar el sistema de proyección y wrapping.

### Paso 5 — Adaptadores legacy
Prioridad:
1. Si existe `segment.landscapeId`, usarlo.
2. Si no existe, traducir `scenarioId` a un ID regional legacy.
3. Si tampoco existe, aplicar un fallback explícito y documentado.

El mapping legacy debe ser exhaustivo y probado. `classic_coast` y `coast` pueden mapear a `coast.default`; los pares desert/mountain se mapean análogamente.

### Paso 6 — Configuración
Introducir `visual.landscapeRoute` como nueva forma de configuración solo cuando el resolver y el catálogo estén listos. Durante la transición:
- aceptar `visual.stages`;
- convertir etapas legacy a IDs regionales;
- preservar `hour` y `transitionFraction`;
- mantener defaults y configuraciones serializadas existentes;
- retirar el campo antiguo en una PR posterior, con evidencia de que no quedan consumidores.

## No hacer

- No derivar el ID regional del mod activo.
- No guardar funciones o recursos Canvas/Skia en el descriptor.
- No añadir una familia por cada combinación de clima/hora/estación.
- No cambiar `RoadSegment.scenarioId` en la misma PR que introduce el resolver.
- No interpolar perfiles de horizonte incompatibles.
- No portar el drawer/cache de Shogun directamente.
- No añadir nuevos perfiles de arte antes de validar el pipeline común.

## Validación requerida en cada fase

- Unit tests puros de catálogo, mapeo, transición y determinismo.
- Tests de compatibilidad para segmentos con solo `scenarioId`.
- Tests de composición para evitar discrepancias entre fondo, horizonte y roadside.
- Paridad de layout Canvas/Skia.
- Calidad low/high y límites de memoria cuando aparezcan panoramas.
- Typecheck, lint, suite OutRun y `pnpm run ci`; indicar siempre qué comandos se ejecutaron.
