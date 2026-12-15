# Analiza de Hallazgos — `architecture:check` / `fallow architecture --cycles`

**Fecha:** 15 Dec 2026  
**Comando ejecutado:** `pnpm exec fallow architecture --cycles`  
**Resultado:** 2 dependencias circulares detectadas, código de salida 1 (fallo)

---

## Resumen ejecutivo

Se detectaron **2 ciclos de importación** en el monorepo. Tras examinar cada uno de los archivos implicados, sus importaciones y sus consumidores externos:

| # | Ciclo | Tipo de importación | ¿Requiere trabajo? | Prioridad |
|---|-------|---------------------|---------------------|-----------|
| 1 | `packages/arcade-sound-kit/src/core/render.ts → music/renderMusic.ts → render.ts` | **Mixto**: `render.ts` usa `import()` dinámico; `renderMusic.ts` usa `import` estático | **No** (ya mitigado intencionalmente) | Baja |
| 2 | `src/games/geometrywars/rendering/GeometryWarsRenderUtils.ts → GeometryWarsVisualLogic.ts → GeometryWarsRenderUtils.ts` | **Estático** en ambas direcciones | **Sí** (recomendado) | Media |

---

## Hallazgo 1 — arcade-sound-kit: `render.ts` ↔ `renderMusic.ts`

### Cadena detectada por fallow

```
packages/arcade-sound-kit/src/core/render.ts
    → music/renderMusic.ts → render.ts
```

### Examen de los archivos

**`packages/arcade-sound-kit/src/core/render.ts`** (línea 43):

```typescript
// Lazy import to avoid circular dependency with renderMusic.ts
const { renderMusic } = await import('../music/renderMusic');
```

- La importación hacia `renderMusic.ts` es **dinámica** (`await import(...)`), ubicada **dentro del cuerpo de la función `renderFinal`**, no a nivel de módulo.
- El comentario en el código documenta explícitamente la razón: evitar la dependencia circular con `renderMusic.ts`.

**`packages/arcade-sound-kit/src/music/renderMusic.ts`** (línea 2):

```typescript
import { render, DEFAULT_SAMPLE_RATE } from '../core/render';
```

- Importación **estática** de `render` y `DEFAULT_SAMPLE_RATE` desde `render.ts`.
- Estos valores se usan dentro del cuerpo de `renderMusic()`, no en tiempo de inicialización de módulo.

### ¿Es un problema real?

**No.** Este ciclo ya está mitigado por diseño:

1. **Sin riesgo de fallo de inicialización:** Como `render.ts` no importa `renderMusic.ts` estáticamente en el top-level del módulo, no hay orden de inicialización conflictivo. `render.ts` se carga primero; `renderMusic.ts` importa de `render.ts` sin problema.
2. **El ciclo existe solo a nivel de grafo de módulos:** fallow lo detecta porque hay una arista de `render.ts` → `renderMusic.ts` (aunque sea dinámica) y otra de `renderMusic.ts` → `render.ts` (estática). Pero en tiempo de ejecución, la dependencia efectiva es unidireccional: `renderMusic` depende de `render`, nunca al revés de forma síncrona.
3. **Tree-shaking:** El impacto es insignificante porque se trata de una importación dinámica condicional (solo para recetas de tipo `MusicRecipe` con `tracks`), no del camino crítico de carga del módulo.

### Consumidores externos de `render.ts`

- `src/worker/soundWorkerBridge.ts` — importa `renderFinal`, `NormalizationResult`
- `src/design/validator.ts` — importa `DEFAULT_SAMPLE_RATE`
- `src/export/wav.ts`, `src/export/encoder.ts` — importan `DEFAULT_SAMPLE_RATE`, `RENDER_VERSION`
- `src/export/spritesheet.ts` — importa `renderFinal`

Ninguno de estos consumidores se ve afectado por el ciclo porque todos importan de `render.ts`, no de `renderMusic.ts`.

### Veredicto: NO requiere trabajo

El ciclo está intencionalmente roto mediante importación dinámica, y el código documenta la razón. No hay fallo de inicialización ni impacto significativo en tree-shaking. Puede dejarse como está.

---

## Hallazgo 2 — geometrywars: `GeometryWarsRenderUtils.ts` ↔ `GeometryWarsVisualLogic.ts`

### Cadena detectada por fallow

```
src/games/geometrywars/rendering/GeometryWarsRenderUtils.ts
    → GeometryWarsVisualLogic.ts → GeometryWarsRenderUtils.ts
```

### Examen de los archivos

**`src/games/geometrywars/rendering/GeometryWarsRenderUtils.ts`** (línea 6):

```typescript
export { monitorBulletsAndSpawnTrails } from "./GeometryWarsVisualLogic";
```

- Re-exportación **estática** de `monitorBulletsAndSpawnTrails` desde `GeometryWarsVisualLogic.ts`.
- Este archivo define además `resolveGridDisplacementContext()` (línea 15).

**`src/games/geometrywars/rendering/GeometryWarsVisualLogic.ts`** (línea 5):

```typescript
import { resolveGridDisplacementContext } from "./GeometryWarsRenderUtils";
```

- Importación **estática** de `resolveGridDisplacementContext` desde `GeometryWarsRenderUtils.ts`.
- Se usa dentro de `prepareGeometryWarsFramePrologue()` (línea 209).

### ¿Es un problema real?

**Sí.** Este es un ciclo de importación **estático en ambas direcciones**, sin mitigación:

1. **Riesgo de orden de inicialización:** Ambos módulos dependen síncronamente el uno del otro al cargarse. Si cualquiera de los dos tuviera código de nivel de módulo que dependiera de las exportaciones del otro, se produciría un valor `undefined` en tiempo de inicialización. Actualmente no hay tal código, pero el ciclo es una bomba de tiempo para futuros cambios.
2. **Tree-shaking bloqueado:** fallow advierte que los ciclos estáticos impiden el tree-shaking entre estos módulos. Como ambos residen en el mismo directorio y están fuertemente acoplados (ambos manejan renderizado de Geometry Wars), el bundler no puede eliminar código muerto de uno sin incluir el otro.
3. **Diseño redundante:** `GeometryWarsRenderUtils.ts` actúa prácticamente como un barrel de re-exportación de `GeometryWarsVisualLogic.ts` (solo re-exporta `monitorBulletsAndSpawnTrails`), mientras que `GeometryWarsVisualLogic.ts` importa de vuelta `resolveGridDisplacementContext` de él. Esto es un acoplamiento circular innecesario entre dos archivos que deberían tener una dependencia unidireccional clara.

### Consumidores externos

- `src/games/geometrywars/rendering/GeometryWarsSkiaVisuals.ts` — importa `getActiveParticles`, `updatePlayerShipVisuals`, `prepareGeometryWarsFramePrologue`, `GEOMETRY_WARS_PARTICLE_POOL`, `spawnVisualParticle`, `resetVisualState` **desde `GeometryWarsVisualLogic.ts` directamente**.
- `src/games/geometrywars/rendering/GeometryWarsCanvasVisuals.ts` — mismo conjunto de importaciones **desde `GeometryWarsVisualLogic.ts` directamente**.
- Test: `src/games/geometrywars/__tests__/GeometryWarsThemeArchitecture.test.ts` — referencia `GeometryWarsVisualLogic.ts`.

**Ningún consumidor externo importa desde `GeometryWarsRenderUtils.ts`.** La única importación de `monitorBulletsAndSpawnTrails` desde `GeometryWarsRenderUtils.ts` sería a través del re-export, pero no hay evidencia de que se use así fuera del propio ciclo.

### Veredicto: SÍ requiere trabajo — RESUELTO

Este ciclo no estaba mitigado y representaba un acoplamiento circular estático entre dos módulos del mismo dominio. Se ha resuelto aplicando la **Opción A**: eliminación del re-export innecesario en `GeometryWarsRenderUtils.ts:6`.

### Cambio realizado

**Archivo:** `src/games/geometrywars/rendering/GeometryWarsRenderUtils.ts`  
**Acción:** Se eliminó la línea:
```typescript
export { monitorBulletsAndSpawnTrails } from "./GeometryWarsVisualLogic";
```

**Justificación:** Un grep en todo el repo confirmó que el único importador de `GeometryWarsRenderUtils` es `GeometryWarsVisualLogic.ts:5` (que importa `resolveGridDisplacementContext`). Ningún consumidor externo usa el re-export de `monitorBulletsAndSpawnTrails` desde `GeometryWarsRenderUtils.ts`; los consumidores reales (`GeometryWarsSkiaVisuals.ts`, `GeometryWarsCanvasVisuals.ts`) importan directamente desde `GeometryWarsVisualLogic.ts`.

**Resultado:** La dependencia ahora es unidireccional (`GeometryWarsVisualLogic.ts → GeometryWarsRenderUtils.ts`), rompiendo el ciclo.

### Validación

- `fallow architecture --cycles`: el ciclo de geometrywars desapareció. Solo permanece el de `arcade-sound-kit` (ya mitigado, no requiere trabajo).
- Tests de Geometry Wars: **11 suites / 31 tests pasados** sin regressiones.

---

## Conclusión

De los 2 hallazgos reportados por `fallow architecture --cycles`:

| Hallazgo | Estado | Acción |
|----------|--------|--------|
| `render.ts` ↔ `renderMusic.ts` (arcade-sound-kit) | **Ya mitigado** — importación dinámica intencional | Ninguna |
| `GeometryWarsRenderUtils.ts` ↔ `GeometryWarsVisualLogic.ts` (geometrywars) | **RESUELTO** — re-export eliminado, dependencia ahora unidireccional | Completado |

El único ciclo restante (`arcade-sound-kit`) es un diseño consciente y documentado que no representa riesgo operativo. No requiere trabajo adicional.
