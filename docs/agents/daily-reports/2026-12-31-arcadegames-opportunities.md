# ArcadeGames — Revisión diaria de oportunidades de mejora

**Fecha de revisión:** 2026-12-31  
**Repositorio:** [xavirodriguez/ArcadeGames](https://github.com/xavirodriguez/ArcadeGames)  
**Rama base:** `master`  
**HEAD observado:** [`4521930bc03731b8baaf53cee7090335c7b95527`](https://github.com/xavirodriguez/ArcadeGames/commit/4521930bc03731b8baaf53cee7090335c7b95527)  
**Alcance:** revisión documental y de código fuente focalizada en la nueva superficie 2D, estado reciente del repositorio y deuda ya registrada. No se ejecutaron tests ni workflows desde esta revisión.

## 1. Resumen ejecutivo

La revisión anterior quedó parcialmente desactualizada durante el 31/12. El último commit observado ya no es `00ce56f`: el repositorio avanzó hasta `4521930`, que integra la PR #1343 para estandarizar metadatos npm de los paquetes. La PR #1342 también aparece integrada en el historial reciente (merge commit `3deffcf`); por tanto, no debe seguir describiéndose como abierta.

La oportunidad técnica más concreta que merece una investigación focalizada es la **paridad semántica de `save()/restore()` entre `Canvas2DSurface` y `SkiaSurface`**. Canvas delega el estado gráfico al contexto, mientras Skia guarda explícitamente solo `alpha` y `blendMode` en `styleStack`, aunque modifica Paints mutables compartidos para fill, stroke, shader y path effect. Los tests actuales de Skia no caracterizan esa restauración.

No se implementa aquí una corrección de producción: hace falta confirmar el comportamiento con una prueba de contrato y con la API real de Skia, y no conviene cambiar el estado mutable del backend a partir de un test mock que no modela Paint. Esta PR registra el análisis y el siguiente paso verificable, sin alterar runtime.

## 2. Estado y cambios recientes

### Commits observados

| Commit | Fecha UTC | Cambio |
|---|---:|---|
| [`4521930`](https://github.com/xavirodriguez/ArcadeGames/commit/4521930bc03731b8baaf53cee7090335c7b95527) | 31/12 15:21 | Merge PR #1343: metadatos npm de paquetes |
| [`7ae542e`](https://github.com/xavirodriguez/ArcadeGames/commit/7ae542e497639f7d34c251dc7d4bfe7bb8846c8a) | 31/12 15:06 | Estandarización de metadatos npm |
| [`b0d1f26`](https://github.com/xavirodriguez/ArcadeGames/commit/b0d1f2630cfad31427b0ff4c8ad35c5ca5f18e12) | 31/12 14:05 | `ignore` |
| [`cd0808f`](https://github.com/xavirodriguez/ArcadeGames/commit/cd0808f23abc7649f3ee6bb91fa66b59c91c4469) | 31/12 13:49 | `update readme` |
| [`3deffcf`](https://github.com/xavirodriguez/ArcadeGames/commit/3deffcf52803aa95b4a0f78517387f968ac01e10) | 31/12 13:27 | Merge PR #1342 |

La revisión anterior citaba `00ce56f` como HEAD y trataba #1342 como PR abierta. Ambos datos han quedado superados por el historial de commits consultado.

### Issues existentes relevantes

- [#1330 — Reconciliar productores de GameplayFreeze](https://github.com/xavirodriguez/ArcadeGames/issues/1330): inventario de escritores, composiciones, ledger, migraciones confirmadas y pruebas de integración.
- [#1331 — Endurecer ordenación y lifecycle de RenderPlan](https://github.com/xavirodriguez/ArcadeGames/issues/1331): contrato del comparador, buffer, mutaciones ECS y paridad de secuencia Canvas/Skia.
- [#1332 — Baselines reproducibles de RenderPlan](https://github.com/xavirodriguez/ArcadeGames/issues/1332): medición posterior al contrato de #1331.
- [#1333 — Evaluar viewport culling conservador](https://github.com/xavirodriguez/ArcadeGames/issues/1333): investigación dependiente de #1331 y #1332; explícitamente no implementar antes de tener evidencia.

No se debe abrir trabajo duplicado para estos temas ni saltarse sus dependencias.

## 3. Hallazgo principal: contrato de estado de superficie

### Evidencia observada

Archivos inspeccionados:

- [`packages/renderer-skia/src/SkiaSurface.ts`](https://github.com/xavirodriguez/ArcadeGames/blob/master/packages/renderer-skia/src/SkiaSurface.ts)
- [`packages/renderer-canvas/src/Canvas2DSurface.ts`](https://github.com/xavirodriguez/ArcadeGames/blob/master/packages/renderer-canvas/src/Canvas2DSurface.ts)
- [`packages/renderer-2d/src/IRenderSurface2D.ts`](https://github.com/xavirodriguez/ArcadeGames/blob/master/packages/renderer-2d/src/IRenderSurface2D.ts)
- [`packages/renderer-skia/src/__tests__/SkiaSurface.test.ts`](https://github.com/xavirodriguez/ArcadeGames/blob/master/packages/renderer-skia/src/__tests__/SkiaSurface.test.ts)
- [`packages/renderer-canvas/src/__tests__/Canvas2DSurface.test.ts`](https://github.com/xavirodriguez/ArcadeGames/blob/master/packages/renderer-canvas/src/__tests__/Canvas2DSurface.test.ts)
- [ADR-027](https://github.com/xavirodriguez/ArcadeGames/blob/master/docs/architecture/ADR-027-procedural-2d-render-surface.md)

En Canvas, `save()` y `restore()` delegan en `CanvasRenderingContext2D`, cuyo estado de dibujo incluye estilos como fill/stroke, alpha, composición, transformaciones y clipping.

En Skia:

- `save()` llama a `canvas.save()` y añade a `styleStack` únicamente `currentAlpha` y `currentBlendMode`.
- `setFill()` muta `fillPaint` (shader y color).
- `setStroke()` muta `strokePaint` (shader, color, ancho y path effect).
- `setLinearGradient()` y `setRadialGradient()` mutan el shader del Paint de fill.
- `restore()` restaura alpha y blend mode, pero no conserva explícitamente los demás atributos de los Paints reutilizados.

Los objetos `fillPaint` y `strokePaint` son instancias mutables compartidas. Por ello, el estado del Canvas y el estado de los Paints de Skia no tienen, a primera vista, una estrategia equivalente de snapshot/restauración.

**Clasificación:** discrepancia estructural verificable; regresión visual en runtime todavía no demostrada.  
**Confianza:** alta en la laguna de cobertura y en la diferencia de estrategia; media-alta en que puede producir diferencias observables en secuencias anidadas.

### Cobertura de tests actual

El test de Skia verifica reutilización de dos Paints y un Path, caché LRU de `SkPicture`, evicción y `dispose()`. El mock de Paint expone setters como `setColor`, `setShader`, `setStrokeWidth` y `setPathEffect`, pero no modela ni inspecciona el estado que queda activo tras una secuencia `save → mutate → restore → draw`.

El test de Canvas cubre el render de VFX y la caché de capas; no contiene una prueba de contrato de restauración de estilos.

### Primer cambio recomendado

Añadir pruebas contractuales pequeñas para ambos adaptadores:

1. Fill sólido antes de `save()`, cambio de fill dentro del scope, `restore()` y dibujo posterior.
2. Stroke: color, ancho y dash.
3. Alpha y blend mode.
4. Gradiente de fill antes/después del scope.
5. Dos niveles de anidamiento.
6. Transformación y clipping, verificando el comportamiento ya cubierto por el estado nativo de cada backend.

Después, si la prueba confirma divergencia, implementar en Skia la estrategia mínima de restauración que cubra todas las propiedades mutables del Paint, sin introducir allocations en cada draw. Evaluar explícitamente la gestión de vida de shaders/path effects al guardar y restaurar.

**Aceptación:** la misma secuencia de operaciones debe conservar el estado gráfico previo al scope en ambos adaptadores. La prueba debe detectar regresiones de color, shader, stroke y transform, no limitarse a comprobar que se llamaron `save()` y `restore()`.

**Validación propuesta (no ejecutada en esta revisión):**
- `pnpm exec jest --config packages/renderer-skia/jest.config.cjs --runInBand`
- `pnpm exec jest --config packages/renderer-canvas/jest.config.cjs --runInBand`
- `pnpm --filter @arcadekernel/renderer-skia typecheck`
- `pnpm --filter @arcadekernel/renderer-canvas typecheck`
- `pnpm run check:agent-guardrails`
- `pnpm run ci`

## 4. Ranking de oportunidades

| # | Oportunidad | Evidencia / estado | Beneficio | Coste | Riesgo / dependencia | Confianza | Prioridad |
|---:|---|---|---|---|---|---|---|
| 1 | Contrato de restauración de estado Canvas/Skia | `SkiaSurface.save/restore`, Paints mutables y tests sin cobertura de estilos | Evitar divergencias visuales cross-platform | S–M | Requiere test realista de Paint/Skia | Alta | P1 |
| 2 | Validar caché de capas con entradas visuales cambiantes | `drawCachedLayer(key,width,height,drawFn)` reutiliza por key y dimensiones; ADR-027 exige clave explícita | Evitar capas obsoletas o claves incompletas en consumidores | S | Depende de identificar consumidores reales y contrato de invalidación | Media | P2 |
| 3 | Verificar lifecycle de SkiaSurface y rebind | `setCanvas()` vacía styleStack y resetea alpha/blend; `dispose()` limpia picture/color/font caches | Prevenir estado residual y retención nativa entre frames/escenas | S–M | Aclarar ownership de recursos y semántica de rebind | Media-alta | P2 |
| 4 | Caracterizar semántica de `drawCachedLayer` en ambos backends | Canvas usa backing `CanvasImageSource`; Skia registra `SkPicture`; contratos de caché no son idénticos por implementación | Reducir diferencias de tamaño, invalidación y estado de dibujo | M | No cambiar el API sin casos de uso reales | Media | P2 |
| 5 | Verificar el baseline de OutRun E2E | La revisión previa citó 90 píxeles distintos, maxDelta 11–12, en el workflow #52829714347; no se revalidó contra el HEAD actual | Evitar relajar una prueba de determinismo por ruido aparente | S–M | El log pertenece a un run anterior; primero reproducir en HEAD actual | Media | P2 |
| 6 | Diagnosticar Restore Space Invaders | La revisión previa registró fallo en #52829712305; no se inspeccionó el run actual | Recuperar cobertura de restauración/regresión | S | Causa desconocida; no hay evidencia fresca | Baja | P2 |
| 7 | Continuar reconciliación de GameplayFreeze | Issue #1330 contiene inventario y criterios detallados | Corregir bypasses de arbitraje y proteger hit-stop | M–L | Respetar ownership de freezes generales | Alta | P2 (issue existente) |

Costes orientativos: XS <1 h; S 1–4 h; M 0,5–2 días; L >2 días.

## 5. Qué no duplicar

- No implementar viewport culling antes de #1331 y #1332; #1333 es investigación/decisión, no autorización para cambiar el runtime.
- No mezclar benchmarks con correcciones de ordenación de RenderPlan.
- No reabrir el trabajo de GameplayFreeze por una lectura parcial: seguir #1330 y verificar productores reales.
- No inferir que OutRun sigue fallando en el HEAD actual a partir de un workflow antiguo.
- No relajar tolerancias de determinismo sin comparar artefactos y entender el origen espacial/temporal de los píxeles cambiantes.
- No declarar una regresión Skia confirmada hasta tener un test que modele estado y comportamiento real del backend.

## 6. Comparación con la revisión anterior

| Tema | Revisión previa | Estado tras revisar el 31/12 |
|---|---|---|
| HEAD | `00ce56f` | Actualizado a `4521930` |
| PR #1342 | Se describía como abierta | Su merge aparece en `3deffcf`; ya está integrada |
| PR #1343 | No estaba incluida | Integrada; estandariza metadatos npm |
| Paridad Canvas/Skia | Posible hueco en `save/restore` | Se confirma la diferencia estructural de implementación y la falta de cobertura específica |
| OutRun E2E | Fallo de 90 píxeles en un run anterior | No revalidado; no elevar a fallo actual |
| Restore Space Invaders | Fallo de un run anterior | No revalidado; causa no confirmada |
| RenderPlan / viewport | Issues #1331–#1333 | Siguen siendo las rutas de trabajo correctas; no duplicar |
| GameplayFreeze | Issue #1330 | Sigue siendo el punto de entrada para esa deuda |

No hay un historial diario automatizado completo con el que comparar todas las oportunidades. La comparación anterior se limita al informe previo y al historial de commits consultado.

## 7. Qué haría hoy

**Añadir una prueba de contrato de estilos para `save/restore` en Canvas y Skia antes de modificar el backend.** Es una unidad de trabajo acotada, de alto valor transversal y con un criterio de aceptación observable. Si reproduce la divergencia, abrir una PR de implementación separada que restaure el estado completo sin sacrificar la reutilización de Paints.

## 8. Limitaciones de esta revisión

- Se inspeccionaron commits recientes, los issues #1330–#1333, ADR-027, `AGENTS.md`, `OPERATING_CONTRACT.md`, la interfaz compartida y las implementaciones/tests de Canvas y Skia.
- No se ejecutó código, Jest, typecheck, lint, CI ni E2E.
- No se verificó el estado actual de los workflows de OutRun/Restore Space Invaders; los identificadores citados proceden del informe anterior y se tratan como evidencia histórica, no como estado vigente.
- La búsqueda de PRs abiertas no devolvió resultados en esta consulta; por tanto, este informe no afirma que no existan PRs abiertas. Los merges #1342 y #1343 sí están respaldados por el historial de commits.
- La PR que contiene este documento es documental. No modifica comportamiento de producción ni afirma haber validado los checks.
