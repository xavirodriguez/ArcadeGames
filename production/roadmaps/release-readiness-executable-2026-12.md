# Roadmap ejecutable — Release readiness

**Fecha de referencia:** 2026-12-11  
**Estado inicial:** Gate `polish-to-release-2026-12-11.md` = **FAIL**  
**Objetivo:** convertir el release gate en una puerta automática para un catálogo pequeño, explícito y verificable; validar builds reales antes de ampliar la batería de tests; cerrar con evidencia de uso humano.

## Decisiones de ejecución

1. **No se declara ningún juego como candidato por inferencia.** El gate actual habla de 19 títulos en el menú, mientras el README documenta 16 módulos en `src/games/`. La primera tarea reconcilia menú, rutas, módulos y GDDs.
2. **El alcance de release se controla desde un único manifest.** El menú, los validadores y los informes leen la misma lista; no mantienen listas duplicadas.
3. **No se relaja CI global ni se ocultan fallos.** El release gate se acota a los títulos seleccionados, pero los controles compartidos de arquitectura, seguridad y build siguen aplicando.
4. **Builds antes de ampliar tests.** Después de fijar el catálogo, se compila y arranca en Web, Android e iOS. Los fallos de build/runtime se corrigen antes de invertir en más pruebas automatizadas.
5. **No se simula evidencia humana.** Los bots cubren regresiones y balance; no sustituyen playtests moderados/no moderados.

## Secuencia y gates

| Fase | Prioridad | Entrega | Bloquea |
|---|---:|---|---|
| 0. Scope lock | P0 | Manifest con títulos de release aprobados | Todo |
| 1. Builds reales | P0 | Web + iOS + Android arrancan; HUD Canvas/Skia comparado | Playtests |
| 2. Playtests | P0 | 5 sesiones de 15 min por título y síntesis de hallazgos | QA sign-off |
| 3. Documentación de release | P1 | Changelog, accesibilidad, borradores legales revisados | Release candidate |
| 4. Gate automático | P1 | CI bloquea GDD/assets/i18n ausentes o inválidos | Go/No-Go |
| 5. Release rehearsal | P0 | QA sign-off, checklist coherente, evidencia archivada | Publicación |

---

## Fase 0 — Congelar el catálogo de salida

**Owner:** Product Owner + producer  
**Agentes:** product-analyst (inventario), game-designer (elegibilidad), release-engineer (manifest e integración)

### Tareas

- [ ] Inventariar los 19 títulos visibles en el menú y reconciliarlos con rutas y los 16 módulos documentados en README.
- [ ] Para cada título, registrar: `gameId`, ruta, módulo, GDD canónico, suite de tests, plataformas soportadas, estado de assets y estado de localización.
- [ ] Evaluar cada título con la misma checklist: loop completo, onboarding mínimo, controles, pausa/reinicio, game-over/victoria, HUD, audio esencial, errores conocidos y build.
- [ ] Seleccionar explícitamente 2–3 títulos. La decisión corresponde al PO; el agente no debe elegirlos por volumen de tests ni por facilidad técnica.
- [ ] Crear `production/release/release-titles.json` como fuente de verdad. Incluir solo títulos aprobados y metadatos verificables.
- [ ] Adaptar el menú para mostrar solo IDs del manifest en builds de release. En desarrollo se puede conservar el catálogo completo mediante una opción explícita de dev.
- [ ] Añadir validación de esquema y referencias: IDs únicos, rutas existentes, GDD existente y suite de tests identificable.

### Contrato mínimo del manifest

Cada entrada debe contener:
- `id`: ID estable que coincide con el router/módulo.
- `title`: clave de traducción, no texto hardcodeado.
- `route`: ruta existente.
- `gdd`: ruta a un GDD aprobado.
- `tests`: una o más rutas de suites de regresión.
- `platforms`: plataformas que realmente se han verificado.
- `assetPolicy`: política explícita para assets requeridos (en release, ningún requerido puede estar en Placeholder/Needed).

### Aceptación / DoD

- [ ] El manifest contiene exactamente los títulos aprobados por el PO; no hay títulos fantasma ni duplicados.
- [ ] El menú de release muestra exclusivamente esos títulos.
- [ ] El menú de desarrollo conserva el acceso a prototipos sin contaminar el catálogo de release.
- [ ] Cada título tiene GDD, tests y owner enlazados.
- [ ] El gate falla ante IDs, rutas o documentos inexistentes.
- [ ] PR pequeño, sin cambios de gameplay no relacionados.

**No-go:** no avanzar si el PO no ha aprobado por escrito los 2–3 IDs.

---

## Fase 1 — Builds reales y paridad visual

**Owner:** release-engineer + QA lead  
**Agentes:** mobile-engineer, web-engineer, ui-programmer

### Orden de ejecución

1. [ ] Instalar dependencias desde lockfile y ejecutar build de producción Web: `pnpm build` (registrar salida, tamaño y warnings).
2. [ ] Generar build de preview Android con EAS y arrancarlo en un dispositivo físico Android.
3. [ ] Generar build de preview iOS con EAS y arrancarlo en un dispositivo físico iOS.
4. [ ] Si no hay dispositivo físico disponible, registrar emulador/simulador como evidencia parcial; no marcar el gate de dispositivo como PASS.
5. [ ] En cada plataforma, verificar cold start, carga de assets, entrada al juego, controles, pausa/reanudación, fin de partida, orientación, safe areas y ausencia de crash.
6. [ ] Capturar el mismo estado del HUD en Canvas/Web y Skia/iOS/Android con resolución y escala documentadas.
7. [ ] Comparar jerarquía, clipping, legibilidad, contraste, safe areas, controles y estados. Registrar diferencias y severidad.
8. [ ] Corregir bloqueos P0/P1 antes de añadir más E2E o tests visuales.

### Matriz de evidencia obligatoria

| Plataforma | Artefacto/build ID | Dispositivo/OS | Cold start | Gameplay | HUD | Crash-free | Resultado |
|---|---|---|---|---|---|---|---|
| Web | | Navegador/versión | | | Canvas | | |
| Android | | Modelo/versión | | | Skia | | |
| iOS | | Modelo/versión | | | Skia | | |

### Aceptación / DoD

- [ ] Los tres builds se generan desde commit identificado y lockfile limpio.
- [ ] Los tres arrancan y completan un recorrido de smoke test por cada título de release.
- [ ] No quedan fallos P0/P1 de arranque, navegación, input o render.
- [ ] Existe evidencia visual Canvas/Skia comparable y revisada.
- [ ] Cualquier plataforma no probada queda como **NOT VERIFIED**, nunca como PASS.

**No-go:** un build que compila pero no arranca no supera esta fase.

---

## Fase 2 — Playtests por título

**Owner:** game-designer / UX researcher  
**Participantes:** 5 personas que no hayan visto previamente cada título  
**Formato:** 5 sesiones independientes de 15 minutos por título; no agrupar títulos en una única sesión.

### Guion fijo por sesión (15 minutos)

- [ ] Min 0–2: entrega el dispositivo/build sin explicar el juego; observa si entiende cómo empezar.
- [ ] Min 2–5: observa descubrimiento de controles y comprensión del objetivo.
- [ ] Min 5–10: observa el loop principal, feedback, dificultad y respuesta a errores.
- [ ] Min 10–13: pide que llegue a un objetivo/fin de ronda sin dar instrucciones.
- [ ] Min 13–15: entrevista breve y valoración.

### Métricas que registrar

- Tiempo hasta iniciar una partida.
- Tiempo hasta comprender el objetivo.
- Ayudas solicitadas y bloqueos observados.
- Errores de control y abandonos.
- Comprensión del HUD y del feedback.
- Valoración de diversión (1–5), claridad (1–5) y deseo de repetir (sí/no).
- Citas textuales anonimizadas y observaciones, separadas de interpretaciones.

### Entregables

- [ ] `production/qa/playtests/PT-<NNN>-<gameId>.md` por título, con cinco sesiones identificadas.
- [ ] Lista priorizada de hallazgos: severidad, frecuencia, impacto, owner y decisión.
- [ ] Re-test de cada corrección P0/P1 observada.
- [ ] Decisión explícita: mantener, corregir y repetir, o retirar el título del manifest.

### Aceptación / DoD

- [ ] Cinco sesiones completas por título, cada una de 15 minutos.
- [ ] No se presenta la media como evidencia suficiente: se conservan resultados individuales.
- [ ] Cualquier bloqueo de onboarding, control o comprensión tiene acción asignada.
- [ ] No se declara aprobado un título con bloqueos críticos sin resolver.

---

## Fase 3 — Documentación y decisiones de producción

**Owner:** producer + PO  
**Agentes:** technical-writer, accessibility-specialist; legal drafts preparados por agente y revisados por persona responsable.

### Tareas paralelizables

- [ ] Crear `CHANGELOG.md` desde cambios reales y versiones verificadas. No inventar funcionalidades ni fechas.
- [ ] Crear `design/accessibility-requirements.md` con nivel comprometido, criterios medibles, contraste, no depender solo del color, escalado/legibilidad, controles alternativos y matriz de plataformas.
- [ ] Preparar borrador de `PRIVACY.md` a partir de inventario real de datos, telemetría, almacenamiento, terceros, retención y derechos aplicables.
- [ ] Preparar borrador de `EULA.md` basado en funcionalidades y distribución reales.
- [ ] Revisión humana obligatoria de PRIVACY.md y EULA.md antes de considerarlos aprobados o publicables.
- [ ] Resolver la contradicción entre el dry run `v1.0.0` y la alpha `v0.1.0` del 2026-12-20. Dejar una única versión, alcance y fecha aprobados.
- [ ] Actualizar la checklist de release para que coincida con el manifest y con las plataformas que se pretenden distribuir.

### Aceptación / DoD

- [ ] Changelog y accesibilidad están versionados y enlazados desde la checklist.
- [ ] Privacidad y EULA están marcados claramente como DRAFT hasta completar revisión humana.
- [ ] Una sola versión/fecha/alcance de release aparece en los documentos canónicos.
- [ ] No se publica una afirmación legal o de privacidad no respaldada por el comportamiento real de la app.

---

## Fase 4 — Convertir el gate en una puerta automática

**Owner:** CI/release-engineer  
**Agentes:** test-engineer, asset-pipeline-engineer

### Guardas requeridas

- [ ] **Manifest:** JSON válido, IDs únicos, rutas existentes y lista no vacía.
- [ ] **GDD:** cada título del manifest apunta a un GDD existente y no vacío.
- [ ] **Assets:** resolver los assets requeridos por los títulos del manifest; fallar si cualquiera tiene estado `Placeholder`, `Placeholder Created`, `Needed` o equivalente no aprobado.
- [ ] **Excepciones de assets:** solo mediante allowlist explícita con motivo, owner y fecha de expiración; no permitir excepciones silenciosas.
- [ ] **i18n:** detectar claves ausentes y texto visible hardcodeado/no localizado en las rutas de release. Validar todos los idiomas objetivo.
- [ ] **Tests:** cada título declara suites existentes; el job ejecuta esas suites.
- [ ] **Release UI hygiene:** conservar y ampliar `ReleaseUIHygiene.test.ts`; cubrir los títulos y rutas del manifest, no solo casos históricos.
- [ ] **Menú:** test que asegure que ningún título fuera del manifest aparece en modo release.
- [ ] **Build evidence:** CI publica artefactos/logs y commit SHA; no convierte una build no ejecutada en PASS.
- [ ] **Gate report:** generar un resumen PASS/FAIL con rutas concretas y errores accionables.

### Diseño de CI

- **PR fast checks:** validación del manifest, GDD, assets, i18n, menú y suites de los títulos release.
- **Release candidate:** builds Web/iOS/Android, tests de integración y publicación de artefactos.
- **Manual sign-off:** dispositivos físicos, revisión visual, playtests y QA lead.
- **Full regression:** mantener el conjunto global de tests como señal separada; el release scope no debe falsear el estado general del repositorio.

### Aceptación / DoD

- [ ] Un test negativo demuestra que Placeholder bloquea el release.
- [ ] Un test negativo demuestra que GDD ausente bloquea el release.
- [ ] Un test negativo demuestra que una clave i18n ausente bloquea el release.
- [ ] Un test negativo demuestra que un título fuera del manifest no aparece en el menú release.
- [ ] Un test positivo demuestra que un catálogo válido pasa.
- [ ] Ninguna guarda depende de nombres hardcodeados de juegos; todo deriva del manifest.
- [ ] Los fallos muestran ID, archivo y estado que causó el bloqueo.

---

## Fase 5 — Release rehearsal y Go/No-Go

**Owner:** QA lead + producer + PO

- [ ] Ejecutar el gate completo sobre un commit/tag candidato.
- [ ] Adjuntar builds y matriz de dispositivos de Fase 1.
- [ ] Adjuntar informes de playtest y estado de acciones P0/P1.
- [ ] Adjuntar checklist de assets, i18n, accesibilidad y documentación.
- [ ] Ejecutar pruebas de seguridad, rendimiento, soak y multiplayer que apliquen al alcance real del release; si una capacidad no forma parte del producto de salida, documentar el descope aprobado.
- [ ] QA lead emite `APPROVED`, `APPROVED WITH CONDITIONS` o `REJECTED`, con evidencia y condiciones.
- [ ] PO y responsables firman Go/No-Go.
- [ ] Etiquetar el commit exacto y conservar artefactos/reports.

### Criterio final de Go

Solo emitir **GO** cuando:
- todos los títulos del manifest superan fases 1 y 2;
- todos los checks automáticos de fase 4 pasan;
- no hay P0/P1 abiertos sin excepción aprobada;
- los documentos legales tienen revisión humana completada si se van a distribuir;
- la versión, fecha y alcance coinciden en todos los documentos;
- QA lead y PO firman sobre el mismo commit.

---

## Reglas para los agentes

- Leer `AGENTS.md`, `docs/agents/OPERATING_CONTRACT.md` y los ledgers aplicables antes de tocar código.
- Trabajar por fase en ramas/PRs pequeños; un objetivo verificable por PR.
- No modificar tests para ocultar fallos, no usar `skip/only`, no rebajar umbrales y no silenciar warnings.
- No expandir el alcance a refactors de tipado, duplicación o VFX salvo que bloqueen un criterio de release concreto.
- Registrar comandos exactos, resultado, commit SHA y evidencia. Si no se ejecutó, marcar **NOT RUN**.
- Cada fallo recurrente debe dejar test, validador o control CI permanente.

## Orden recomendado de PRs

1. `feat(release): define approved release titles manifest`
2. `feat(release): filter production menu by release manifest`
3. `build(release): verify web ios android preview builds`
4. `test(release): add per-title smoke and visual parity evidence`
5. `docs(release): add playtest protocol and title reports`
6. `docs(release): complete changelog and accessibility requirements`
7. `docs(legal): add privacy and eula drafts for human review`
8. `test(release): enforce manifest content and localization gates`
9. `ci(release): publish release gate report and artifacts`
10. `docs(release): record QA sign-off and go-no-go decision`

**Primera acción inmediata:** ejecutar Fase 0 y pedir al PO la aprobación explícita de los 2–3 IDs. No iniciar trabajo de assets ni ampliar suites de tests antes de cerrar esa decisión.
