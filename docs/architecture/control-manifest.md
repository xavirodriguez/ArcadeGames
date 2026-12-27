# ArcadeKernel — Control Manifest (hoja de reglas para programadores)

> **Qué es:** reglas planas y accionables (DEBE / NUNCA) por capa o sistema, extraídas **solo** de los ADR Accepted, `AGENTS.md`, `docs/agents/OPERATING_CONTRACT.md` y `docs/PROJECT_IDENTITY_AND_NAMING.md`. Cada grupo cita su fuente; nada aquí es decisión nueva.
> **Artefacto compañero:** [architecture.md](./architecture.md) — blueprint integrador, inventario de ADR y discrepancias ADR↔código (§10). Si una regla de aquí parece contradecir el código, primero mira la discrepancia correspondiente en `architecture.md` §10.
> **Estados:** las reglas derivadas de ADR **Proposed o sin firma** no son obligación vigente: van marcadas como «Propuesta pendiente» al final y **no** deben aplicarse como norma hasta su aceptación formal.
> **Fecha de consolidación:** 2026-12-12 · rama `fix/3games`.

---

## 1. Identidad y naming

Fuente: `AGENTS.md:18-20`, [`docs/PROJECT_IDENTITY_AND_NAMING.md`](../PROJECT_IDENTITY_AND_NAMING.md), OPERATING_CONTRACT §8.

- **DEBE** usar «ArcadeKernel» en prosa visible y `ArcadeKernel` en identificadores de código establecidos; `@arcadekernel/<pkg>` para paquetes workspace; `ArcadeGames` solo para el repo de GitHub.
- **DEBE** mantener los IDs existentes como estables (directorio de juego = ID de API): imports, rutas, manifiestos y tests dependen de ellos, incluidos los legacy compactos (`echorunner`, `flappybird`, `geometrywars`, `hitandrun`).
- **NUNCA** renombrar el paquete raíz `asteroides`, el slug/scheme Expo (`asteroids`/`asteroides`), los IDs nativos (`com.ensable.asteroids`) ni el EAS project ID como «limpieza cosmética». Un rebrand exige plan de migración explícito (stores, EAS, deep links, datos persistidos, despliegues).
- **NUNCA** inferir el display name de un juego dividiendo su directory ID; el nombre visible vive en el manifiesto del juego. `src/games/shared/` es infraestructura compartida, no un ID de juego.
- **DEBE** usar un comando canónico por operación (`<area>:<action>`); no añadir alias duplicados salvo consumidor real que lo exija.

## 2. Core platform-agnostic y fronteras de paquetes

Fuente: ADR-007 Accepted; `AGENTS.md:28,181`; OPERATING_CONTRACT §3 (`docs/agents/OPERATING_CONTRACT.md:30-33`).

- **DEBE** mantener `@arcadekernel/core` sin dependencias de plataforma: cero imports de React Native, Expo, Colyseus, Skia o código de juegos concretos.
- **DEBE** respetar el grafo de ADR-007: `core` ← `gameplay-kit` ← `network` ← `network-colyseus`; renderers implementan el contrato de `core`; `react-native` consume core/renderers; `arcade-sound-kit` standalone. Servidor solo core/network headless (ver §7).
- **DEBE** importar solo por el barrel público de cada paquete; nunca rutas internas tipo `…/src/ecs/World` desde otro paquete (ADR-007).
- **NUNCA** introducir en `core` tipos concretos de Canvas/Skia ni detalles de tema/render: la simulación cruza a presentación solo por datos tipados, eventos o contratos de presentación.
- **DEBE** pasar los checkers de frontera antes de cerrar trabajo: `check:core-boundaries`, `check:gameplay-kit-boundaries`, `check:network-boundaries`, `check:input-contract` (incluidos en `check:agent-guardrails`).

## 3. Determinismo: sistemas sin estado mutable, PRNG y timestep

Fuente: ADR-001 Accepted, ADR-004 Accepted; `AGENTS.md:45-53,121,159`; OPERATING_CONTRACT §3. PRNG: ADR-013 **pendiente de firma** (ver nota).

- **DEBE** avanzar la simulación solo en pasos fijos de `1/60` s (`GameLoop` con acumulador, `alpha` solo para render — ADR-004). Nunca dt variable en lógica de gameplay.
- **DEBE** guardar todo el estado de gameplay en componentes/recursos del `World`. Los sistemas mutan datos de componentes dentro de `update(world, deltaTime)`.
- **NUNCA** guardar estado mutable de gameplay en campos de instancia de un sistema: rompe el rewind de snapshots y el rollback (ADR-001; `AGENTS.md:121`).
- **DEBE** obtener aleatoriedad de gameplay de `world.gameplayRandom` (sembrado, determinista) y la puramente visual de `world.renderRandom` (ADR-001 §3 con la corrección de generador de la nota inferior).
- **NUNCA** usar `Math.random()` en lógica de gameplay, patrones de spawn ni daño/drops. Tampoco `Date.now()`/timestamps de plataforma como entrada de simulación (ver §9 para el caso shmup, aún propuesta).
- **DEBE** registrar sistemas con `world.addSystem(inst, { phase, priority, group })` en su fase correcta: `Input → Simulation → Transform → Collision → GameRules → Presentation` (`packages/core/src/ecs/System.ts:16-27`; `AGENTS.md:164-169`).
- **DEBE** componer juegos registrando sistemas en `onRegisterSystems()` de `BaseGame`, reutilizando antes los sistemas genéricos de core/gameplay-kit que escribir clones (`AGENTS.md:155-159`).

> **Nota PRNG (no esconder):** ADR-001 nombra el PRNG como PCG, pero el código usa Xoshiro128** (`SeededRandom`, ADR-013) y además conserva `RandomService` (LCG) en usos puntuales. Discrepancias D-02/D-03/D-04 en [architecture.md](./architecture.md). La regla accionable vigente es la de separación `gameplayRandom`/`renderRandom` y prohibición de `Math.random()`; la migración de los usos LCG residuales pertenece a la firma/aceptación de ADR-013 y no se impone desde aquí.

## 4. Snapshots y recursos registrados

Fuente: ADR-001/ADR-003 Accepted; serie specs adr-002-rollback-safe-gameplay-freeze; OPERATING_CONTRACT §7.

- **DEBE** registrar con `world.registerSnapshotResource(name)` todo recurso serializable que deba sobrevivir a rollback/restauración (p. ej. `GameplayFreeze`, `TimeScale` ya registrados por defecto en `World.ts`).
- **NUNCA** asumir que un recurso no registrado entra en snapshots: servicios no registrados, cachés de renderer, handles nativos y estado de presentación quedan fuera por diseño.
- **DEBE** mantener los payloads de recursos como datos planos serializables (sin funciones, símbolos, ciclos ni instancias de clase) para que AoS/SoA y el hash determinen el estado completo.
- **DEBE** verificar ownership antes de mutar recursos de gameplay compartidos: p. ej. no escribir `GameplayFreeze` sin comprobar que `HitStopSystem` está registrado (`world.schedule.getSystems()`), o el estado queda varado sin nadie que lo expire (OPERATING_CONTRACT §7).
- **NUNCA** crear un segundo temporizador paralelo al dueño canónico (`GameplayFreeze.remaining` es el único countdown activo de hit-stop; `HitStopSystem` no decrementa otro).

## 5. Contratos compartidos e input canónico

Fuente: ADR-010 Accepted (con precisión inferior); OPERATING_CONTRACT §1 y §4; `AGENTS.md:6-8`.

- **DEBE** verificar el tipo/API canónico antes de cambiar consumidores. Una excepción en runtime es evidencia de mismatch de valor, no prueba de que el contrato declarado deba cambiar.
- **DEBE** tratar `CanonicalInputState.actions` como array readonly ordenado de `CanonicalActionName`, **nunca** como `Set` (`packages/core/src/input/CanonicalInput.ts`; `docs/agents/OPERATING_CONTRACT.md:14`). Ante `actions.some is not a function`, trazar productor/fixture/cast que violó la forma.
- **NUNCA** cambiar una forma compartida (tipo exportado, input, evento, componente, schema de assets, rol de tema, contrato de renderer, lifecycle) en un solo sitio: buscar todos los productores/consumidores antes —incluida serialización, red, predicción/rollback, adaptadores y fixtures— y actualizarlos juntos, más `docs/agents/types-ledger.md` cuando aplique (OPERATING_CONTRACT §4).
- **DEBE** añadir tests para valores válidos, vacíos, ausentes y malformados en cada frontera cambiada, y actualizar adaptadores y ambos backends de renderer donde aplique.
- **NUNCA** ocultar fallos con casts permisivos, fallbacks `null` silenciosos, `catch` amplios, tests saltados o transforms globales de Jest. Si una excepción temporal es inevitable: alcance, razón, dueño y condición de retirada documentados (OPERATING_CONTRACT §2).

## 6. Touch e input en general (sin `setState`)

Fuente: ADR-010 Accepted; `AGENTS.md:201-208`.

- **NUNCA** llamar `setState` de React desde controles táctiles durante gestos: escribir directo sobre la instancia compartida `TouchInputState` (`setMoveAxis`, `setButton`, `pushTap`, …) — es la vía 60–120 Hz sin re-renders.
- **DEBE** registrar el `TouchInputState` como recurso ECS (`world.setResource("TouchInputState", touchState)`) y dejar que cada `*InputSystem` lo muestre junto a teclado/gamepad; los sistemas de gameplay no ramifican por plataforma.
- **DEBE** mantener activos a la vez teclado, gamepad y touch sobre el mismo frame unificado; en red solo viaja `CompactInputFrame` (bitmask + ejes), nunca posiciones autoritativas del cliente.
- **NUNCA** romper la coexistencia con estado fragmentado por fuente: una sola instancia mutable compartida por pantalla.

## 7. Renderers Canvas/Skia desacoplados y paridad

Fuente: ADR-002 Accepted; OPERATING_CONTRACT §3 y §7.

- **DEBE** implementar contra el contrato real `Renderer` de core (`packages/core/src/rendering/Renderer.ts`): `render(world, ctx, interpolation?)` + registro de drawers tipados. Cero lógica de juego en los renderers: consumen comandos/datos.
- **DEBE** mantener Canvas y Skia cargables por separado: los tests de Canvas nunca importan Skia accidentalmente; nada de «arreglar» transforms indiscriminados de `node_modules`.
- **DEBE** dibujar en coordenadas **locales**: los backends ya pre-trasladan a la posición de mundo de la entidad (menos cámara) antes de `draw`. Un drawer que vuelve a trasladar por coordenadas absolutas dibuja fuera de pantalla (patrón Hit & Run, OPERATING_CONTRACT §7).
- **DEBE** enrutar la geometría anclada al mundo (suelos, gizmos) por `registerWorldEffect` para compartir la transform exacta de cámara con las entidades, también bajo scroll/zoom/shake.
- **DEBE** validar en registro y en dibujo que cada drawer registrado tiene `.draw` invocable y lee su estado visual del componente `Render` de la entidad; nunca pasar un drawer como función pelada.
- **NUNCA** silenciar fallos permanentes de sprites: tras frames fallidos repetidos corresponde placeholder diagnóstico + aviso dev throttled, no invisibilidad silenciosa ni `return` mudo.
- **DEBE** probar la composición renderer+drawer (ambos backends) cuando el bug dependa de la pila completa; un mock de pintor solo no vale como evidencia de paridad.

## 8. Servidor headless autoritativo (sin UI)

Fuente: ADR-003 Accepted; `AGENTS.md:177-181`; OPERATING_CONTRACT §7 (fila de servidor).

- **DEBE** tratar al cliente como no confiable: el servidor valida estado, colisiones, daño y puntuación en su propia simulación; el cliente envía inputs comprimidos, no posiciones.
- **NUNCA** importar UI, React, Expo, Skia ni `@arcadekernel/react-native`/`renderer-skia` en `server/`. Dependencias del servidor: solo `@arcadekernel/core` y `@arcadekernel/network` (+ Colyseus) según su manifest — ver D-07 en [architecture.md](./architecture.md) sobre `gameplay-kit`.
- **NUNCA** hacer que un juego importado por el servidor cargue en módulo temas de presentación o `SpriteRegistry` (un `.png` en Node rompe el arranque): la resolución de mods de gameplay debe vivir aislada de la presentación, y `server/jest.config.cjs` no lleva stub de `.png` para que cualquier fuga falle en CI de inmediato.

## 9. Audio y sprites

Fuente: ADR-005 Accepted, ADR-006 Accepted; OPERATING_CONTRACT §3/§5.

- **DEBE** generar sonido con recetas DSP declarativas del kit procedural (determinista: misma receta + semilla = PCM bit-idéntico) y reproducir vía `IAudioPlayer`; sin Web Audio/Tone.js como dependencia de runtime del kit.
- **DEBE** declarar, validar rutas y cargar assets como etapas distintas. Un `null` de asset se explica y se rastrea (Jest ≠ runtime), nunca se silencia muteándolo.
- **DEBE** tratar `.aseprite` como fuente única y el manifiesto generado como artefacto validado en CI (`sprites:validate` / `sprites:ci`); no tocar a mano los `*.generated.ts`.
- **NUNCA** duplicar la verdad de un frame entre manifest, registry y drawer con búsquedas stringly-typed nuevas: acceso tipado al manifest.

## 10. Ratchets: tipos y duplicación (solo endurecen)

Fuente: ADR-008 Accepted, ADR-009 Accepted, OPERATING_CONTRACT §7 (`:111`: exclusiones de generados en jscpd).

- **NUNCA** añadir `any` nuevo ni `@ts-ignore` nuevo: usar `unknown`, genéricos o tipos propios; `@ts-expect-error` solo con referencia. El ratchet falla si el conteo supera el baseline (`scripts/typecast-baseline.json`).
- **NUNCA** relajar un baseline (`ratchet:update`, `duplication:update-baseline`) como vía rápida: actualizar baseline es decisión de PR con justificación, no un arreglo de CI.
- **NUNCA** copiar-pegar sistemas/drawers entre juegos o entre Canvas/Skia para «salir del paso»: extraer función, parametrizar con config, sistema genérico en core/gameplay-kit o base/mixin de renderer. Duplicación tolerada: fixtures explícitas, código generado y entry-points de plataforma mínimos (ADR-009).
- **DEBE** mantener `.jscpd.json` excluyendo `**/generated/**` y `**/*.generated.ts`; sin esas exclusiones, las hojas de sprites generadas disparan el ratchet con falsos clones.

## 11. Verificación y definición de hecho

Fuente: `AGENTS.md:9-10`; OPERATING_CONTRACT §2, §5 y §6.

- **DEBE** reproducir el defecto con el test/check más pequeño, declarar causa raíz y frontera de entrada, y añadir/robustecer el test de regresión antes o junto al fix. La doc sola no basta: cada clase recurrente deja test, regla arquitectura, validador o check CI obligatorio.
- **DEBE** ejecutar, según aplique: `pnpm run check:agent-guardrails`, `pnpm run ci`, `pnpm run test:ci` / `test:games:ci`, `pnpm run sprites:validate` y `pnpm run check:ci-ownership`. Reportar el resultado real de cada comando.
- **NUNCA** declarar en verde un check no ejecutado, ni estrechar cobertura u ocultar un test rojo para obtener una corrida verde.
- **DEBE** respetar el ownership CI de OPERATING_CONTRACT §5: en PR, sprites y juegos son de CI; el ECS Sentinel posee las reglas AST de determinismo en todo PR y no duplica en PR la suite Core completa que ya posee CI.
- **DEBE** cerrar el cambio solo con: causa y contrato afectados descritos, guarda de regresión presente, consumidores y ambos renderers verificados, checks ejecutados con pass/fail reportado y ledgers/instrucciones actualizados.

---

## Propuestas pendientes (NO son norma vigente)

Listadas para trazabilidad; no aplicar como obligación hasta su aceptación formal con firma. Fuente: ADR-011/ADR-012/ADR-013 en `docs/architecture/`.

- **ADR-011 (Proposed) — presupuesto de balas del Vertical Shmup:** topes activos 512 enemigas + 128 jugador con rechazo determinista (`tryAcquireBullet` → `undefined`, sin reciclar la más antigua ni lanzar en mitad de tick), contador reconciliado una vez por tick en fase `Input`, prewarm 512/128. **Estado en código:** sin implementar (no existen `ShmupBulletBudget` ni `tryAcquireBullet`). Hasta aceptación, es diseño propuesto, no regla.
- **ADR-012 (dirección aprobada, firma pendiente) — replay/ghost del Vertical Shmup:** grabar el frame de input **resuelto** (tras arbitraje de `ShmupInputSystem`, antes de `world.step()`), nunca intento crudo, `Date.now()` ni timestamps de plataforma; dos artefactos (`ShmupReplayV1` verificable por hash vs `ShmupGhostV1` solo visual, sin simulación ni colisión); invalidación total por desajuste de versión sin migración en v1.0. **Estado en código:** sin implementar (`ShmupReplayV1`/`ShmupGhostV1`/`ShmupReplayRecorder` inexistentes).
- **ADR-013 (pendiente de firma) — Xoshiro128\*\*:** dirigido a sustituir `RandomService` (LCG) y a rechazar snapshots legacy sin `rngVersion`. **Estado:** implementado en `World`/`SeededRandom`, con usos LCG residuales fuera de `World`; la firma formal y la retirada de `RandomService` siguen abiertas (D-02/D-04 en [architecture.md](./architecture.md)).

---

*Manifiesto de consolidación para el gate Preproducción → Producción. Extraído de ADR + `AGENTS.md` + OPERATING_CONTRACT + contrato de naming, sin reglas inventadas.*
