# Roadmap ejecutable — Release readiness

**Fecha de referencia:** 2026-12-11  
**Estado inicial:** Gate `polish-to-release-2026-12-11.md` = **FAIL**  
**Objetivo:** preparar tres juegos como productos independientes —Asteroids, Platformer y Micro Racers— con builds, arranque, QA y decisiones de publicación por juego. El repositorio puede seguir compartiendo motor, paquetes y CI; no debe existir una aplicación contenedora ni un selector de juegos.


## Decisiones de ejecución

1. **El alcance de producto está decidido:** los únicos juegos principales de esta salida son Asteroids, Platformer y Micro Racers. No hay que seleccionar títulos de un catálogo común.
2. **Son tres productos independientes:** cada juego debe generar su propio artefacto distribuible, identidad de aplicación y punto de entrada. Abrir una build debe iniciar directamente ese juego, nunca un selector o catálogo.
3. **El monorepo y el motor sí pueden compartirse:** no se propone separar repositorios ni duplicar paquetes. La independencia es de producto, build, distribución, versión, QA y release; las dependencias comunes conservan sus gates globales.
4. **El alcance se controla desde un manifest de targets, no desde el menú:** release-targets.json alimenta validadores, builds e informes. No filtra ni genera una pantalla de selección.
5. **Cada juego se libera por separado:** un bloqueo específico de Platformer no debe impedir publicar Asteroids si los controles compartidos y el gate de Asteroids pasan. Un bloqueo de infraestructura compartida sí afecta a los tres.
6. **Builds antes de ampliar tests:** comprobar primero que cada aplicación se empaqueta y arranca en sus plataformas objetivo. Corregir fallos de build/runtime antes de invertir en más automatización.
7. **No se simula evidencia humana:** los bots cubren regresiones y balance; no sustituyen playtests reales.

---


## Secuencia y gates

| Fase | Prioridad | Entrega | Bloquea |
|---|---:|---|---|
| 0. Product targets | P0 | Tres targets independientes, rutas y configuración de distribución verificadas | Todo |
| 1. Builds reales | P0 | Build y arranque directo de cada juego en sus plataformas objetivo | Playtests |
| 2. Playtests | P0 | 5 sesiones de 15 min por juego (15 sesiones en total) | QA sign-off de cada juego |
| 3. Documentación | P1 | Release notes, accesibilidad y documentación legal por producto | Release candidate de cada juego |
| 4. Gate automático | P1 | CI valida contenido y build de cada target sin selector común | Go/No-Go por juego |
| 5. Release rehearsal | P0 | QA sign-off y decisión de publicación independiente por juego | Publicación de ese juego |

---


## Fase 0 — Definir tres productos independientes

**Owner:** Product Owner + producer  
**Agentes:** product-analyst (inventario), game-designer (elegibilidad), release-engineer (targets y empaquetado)

### Alcance ya aprobado

| Producto | ID técnico | Entrada Expo | Módulo de juego |
|---|---|---|---|
| Asteroids | asteroids | src/app/asteroids | src/games/asteroids |
| Platformer | platformer | src/app/platformer | src/games/platformer |
| Micro Racers | racing | src/app/racing | src/games/racing |

En el código, Micro Racers se identifica como racing; el nombre visible del producto sigue siendo **Micro Racers**. No crear un cuarto ID micro-racers salvo que una migración técnica justificada lo requiera.

### Tareas

- [ ] Verificar que las tres entradas y módulos indicados existen y están conectados correctamente; registrar el archivo de entrada concreto de cada uno.
- [ ] Auditar app.json/app.config.*, eas.json, Expo Router, scripts de build, identificadores nativos y configuración Web actuales.
- [ ] Definir la estrategia mínima para generar **tres aplicaciones distribuibles independientes** desde el monorepo. No asumir tres repositorios ni duplicar el motor.
- [ ] Configurar para cada producto su identidad independiente: nombre visible, identificador de aplicación iOS/Android, perfil de build, punto de entrada y destino de distribución Web cuando corresponda.
- [ ] Garantizar que cada build inicia directamente su propio juego. La pantalla raíz no debe ofrecer un selector, catálogo ni navegación hacia los otros juegos.
- [ ] Mantener dentro de cada juego sus pantallas propias (por ejemplo, título, pausa, opciones o game over); la prohibición afecta al selector entre productos, no a la navegación interna del juego.
- [ ] Crear production/release/release-targets.json como fuente de verdad para builds, tests, validadores e informes. **No debe controlar un menú de juegos.**
- [ ] Para cada target, registrar: ID, nombre de producto, entrypoint, módulo, GDD canónico, suites de regresión, plataformas objetivo, política de assets, identificadores de distribución y estado de localización.
- [ ] Confirmar un GDD aprobado y específico para cada uno de los tres juegos. No reutilizar el GDD de otro juego para satisfacer el validador.
- [ ] Definir versionado, release notes, artefactos y checklist por producto; conservar checks compartidos para motor y paquetes comunes.
- [ ] Mantener los demás prototipos accesibles mediante flujos de desarrollo, sin incluirlos en los artefactos de estos tres productos ni convertirlos en objetivos de release actuales.

### Contrato mínimo del manifest

Cada entrada debe contener:
- id: asteroids, platformer o racing.
- productName: nombre visible independiente del ID técnico.
- entrypoint: punto de entrada que arranca directamente el juego.
- gameModule: módulo de gameplay asociado.
- gdd: ruta a un GDD aprobado y específico.
- tests: rutas de suites de regresión del juego.
- platforms: plataformas comprometidas para ese producto; no marcar como verificadas las no probadas.
- appIdentity: identificadores y perfiles reales de distribución, sin valores inventados.
- assetPolicy: assets requeridos para ese producto; ninguno puede estar en Placeholder/Needed en una release.

### Aceptación / DoD

- [ ] El manifest contiene exactamente los tres productos aprobados: Asteroids, Platformer y Micro Racers.
- [ ] Cada producto tiene entrypoint, módulo, GDD, tests, owner y plataformas documentados.
- [ ] Cada producto genera un artefacto identificable y distribuible de forma independiente.
- [ ] Cada artefacto arranca directamente en su juego; no existe selector o catálogo entre juegos.
- [ ] Una build no depende de abrir otra aplicación ni de navegar desde otro juego.
- [ ] Los prototipos no seleccionados quedan fuera de los artefactos y gates específicos de estos tres productos; no se borran por este roadmap.
- [ ] Los tests comunes del motor siguen bloqueando los tres productos cuando detectan una regresión compartida.
- [ ] PR pequeño, sin cambios de gameplay no relacionados.

**No-go:** no avanzar a builds de distribución hasta verificar la relación entrypoint → módulo y la estrategia de empaquetado independiente para los tres productos.

---


## Fase 1 — Builds independientes, arranque real y paridad visual

**Owner:** release-engineer + QA lead  
**Agentes:** mobile-engineer, web-engineer, ui-programmer

### Orden de ejecución

1. [ ] Confirmar que la configuración de Expo/EAS puede empaquetar cada producto de forma independiente, sin selector en runtime.
2. [ ] Generar una build de producción Web por juego, con entrypoint y destino de despliegue propios.
3. [ ] Generar una build Android por juego con su identidad/perfil correspondiente y arrancarla en dispositivo físico.
4. [ ] Generar una build iOS por juego con su identidad/perfil correspondiente y arrancarla en dispositivo físico.
5. [ ] Si no hay dispositivo físico disponible, registrar emulador/simulador como evidencia parcial; no marcar el gate de dispositivo como PASS.
6. [ ] En cada combinación juego/plataforma, verificar cold start, carga de assets, entrada directa al gameplay, controles, pausa/reanudación, fin de partida, orientación, safe areas y ausencia de crash.
7. [ ] Comprobar que el artefacto no abre un launcher/selector ni permite saltar a otro producto.
8. [ ] Capturar el mismo estado del HUD en Canvas/Web y Skia/iOS/Android cuando esa ruta de render aplique al juego. Documentar resolución y escala.
9. [ ] Comparar jerarquía, clipping, legibilidad, contraste, safe areas, controles y estados. Registrar diferencias y severidad.
10. [ ] Corregir bloqueos P0/P1 de build/runtime antes de añadir más E2E o tests visuales.

### Matriz de evidencia obligatoria

| Producto | Plataforma | Artefacto/build ID | Dispositivo/OS o navegador | Arranque directo | Gameplay | HUD/paridad | Crash-free | Resultado |
|---|---|---|---|---|---|---|---|---|
| Asteroids | Web | | | | | | | |
| Asteroids | Android | | | | | | | |
| Asteroids | iOS | | | | | | | |
| Platformer | Web | | | | | | | |
| Platformer | Android | | | | | | | |
| Platformer | iOS | | | | | | | |
| Micro Racers | Web | | | | | | | |
| Micro Racers | Android | | | | | | | |
| Micro Racers | iOS | | | | | | | |

Las filas solo aplican cuando la plataforma forma parte del alcance aprobado del producto. Una plataforma excluida debe tener una decisión explícita; una plataforma comprometida pero no probada queda como **NOT VERIFIED**.

### Aceptación / DoD

- [ ] Cada uno de los tres productos tiene builds independientes para todas sus plataformas comprometidas.
- [ ] Las builds parten de un commit identificado y lockfile limpio.
- [ ] Cada build arranca directamente en el juego correcto y completa su smoke test.
- [ ] No existe selector común ni dependencia de otra aplicación para iniciar el juego.
- [ ] No quedan fallos P0/P1 de arranque, input o render en el producto evaluado.
- [ ] Existe evidencia visual Canvas/Skia comparable y revisada cuando ambas rutas se utilicen.
- [ ] Cualquier plataforma comprometida no probada queda como **NOT VERIFIED**, nunca como PASS.

**No-go:** una build que compila pero no arranca directamente en su juego no supera esta fase.

---

## Fase 2 — Playtests por título

**Owner:** game-designer / UX researcher  
**Participantes:** 5 personas que no hayan visto previamente cada título  
**Formato:** 5 sesiones independientes de 15 minutos por juego; 15 sesiones en total para los tres productos. No agrupar varios juegos en una única sesión.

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

- [ ] Cinco sesiones completas por juego, cada una de 15 minutos (15 sesiones en total).
- [ ] No se presenta la media como evidencia suficiente: se conservan resultados individuales.
- [ ] Cualquier bloqueo de onboarding, control o comprensión tiene acción asignada.
- [ ] No se declara aprobado un título con bloqueos críticos sin resolver.

---

## Fase 3 — Documentación y decisiones de producción

**Owner:** producer + PO  
**Agentes:** technical-writer, accessibility-specialist; legal drafts preparados por agente y revisados por persona responsable.

### Tareas paralelizables

- [ ] Crear release notes/changelog por producto desde cambios reales y versiones verificadas. No mezclar versiones ni atribuir a un juego cambios de otro.
- [ ] Crear `design/accessibility-requirements.md` con nivel comprometido, criterios medibles, contraste, no depender solo del color, escalado/legibilidad, controles alternativos y matriz de plataformas.
- [ ] Preparar borrador de `PRIVACY.md` a partir de inventario real de datos, telemetría, almacenamiento, terceros, retención y derechos aplicables.
- [ ] Preparar borrador de `EULA.md` basado en funcionalidades y distribución reales.
- [ ] Revisión humana obligatoria de PRIVACY.md y EULA.md antes de considerarlos aprobados o publicables.
- [ ] Resolver la contradicción entre el dry run `v1.0.0` y la alpha `v0.1.0` del 2026-12-20. Aclarar si afecta a un producto concreto o a un hito del monorepo; cada juego debe tener versión y fecha propias cuando se publique por separado.
- [ ] Actualizar la checklist de release para que coincida con el manifest y con las plataformas que se pretenden distribuir.

### Aceptación / DoD

- [ ] Changelog y accesibilidad están versionados y enlazados desde la checklist.
- [ ] Privacidad y EULA están marcados claramente como DRAFT hasta completar revisión humana.
- [ ] Cada producto tiene una versión/fecha/alcance coherentes en sus documentos; los documentos compartidos no mezclan releases independientes.
- [ ] No se publica una afirmación legal o de privacidad no respaldada por el comportamiento real de la app.

---

## Fase 4 — Convertir el gate en una puerta automática

**Owner:** CI/release-engineer  
**Agentes:** test-engineer, asset-pipeline-engineer

### Guardas requeridas

- [ ] **Manifest:** JSON válido con exactamente los tres targets aprobados, IDs únicos y entrypoints/módulos/configuración de distribución existentes.
- [ ] **GDD:** cada título del manifest apunta a un GDD existente y no vacío.
- [ ] **Assets:** resolver los assets requeridos por los títulos del manifest; fallar si cualquiera tiene estado `Placeholder`, `Placeholder Created`, `Needed` o equivalente no aprobado.
- [ ] **Excepciones de assets:** solo mediante allowlist explícita con motivo, owner y fecha de expiración; no permitir excepciones silenciosas.
- [ ] **i18n:** detectar claves ausentes y texto visible hardcodeado/no localizado en las rutas de release. Validar todos los idiomas objetivo.
- [ ] **Tests:** cada título declara suites existentes; el job ejecuta esas suites.
- [ ] **Release UI hygiene:** conservar y ampliar `ReleaseUIHygiene.test.ts`; cubrir cada aplicación independiente y sus rutas, no solo casos históricos.
- [ ] **Arranque independiente:** test por target que demuestre que la build inicia su juego directamente, sin selector, catálogo ni enlaces de lanzamiento hacia los otros productos.
- [ ] **Aislamiento de build:** test/inspección que confirme que la identidad, entrypoint y artefacto corresponden al juego configurado para esa build.
- [ ] **Build evidence:** CI publica artefactos/logs y commit SHA; no convierte una build no ejecutada en PASS.
- [ ] **Gate report:** generar un resumen PASS/FAIL con rutas concretas y errores accionables.

### Diseño de CI

- **PR fast checks:** validación del manifest, GDD, assets, i18n, entrypoints, aislamiento y suites de los juegos afectados más checks compartidos.
- **Release candidate:** builds Web/iOS/Android independientes por producto, tests de integración y publicación de sus artefactos.
- **Manual sign-off:** dispositivos físicos, revisión visual, playtests y QA lead.
- **Full regression:** mantener el conjunto global de tests como señal separada; el release scope no debe falsear el estado general del repositorio.

### Aceptación / DoD

- [ ] Un test negativo demuestra que Placeholder bloquea el release.
- [ ] Un test negativo demuestra que GDD ausente bloquea el release.
- [ ] Un test negativo demuestra que una clave i18n ausente bloquea el release.
- [ ] Un test negativo demuestra que una build no puede arrancar en un juego distinto al target configurado ni presentar un selector entre productos.
- [ ] Un test positivo demuestra que el manifest con los tres targets independientes y sus referencias válidas pasa.
- [ ] Las guardas de orquestación derivan del manifest; los tres IDs aprobados se validan como contrato de producto, no como una lista de menú.
- [ ] Los fallos muestran ID, archivo y estado que causó el bloqueo.

---

## Fase 5 — Release rehearsal y Go/No-Go

**Owner:** QA lead + producer + PO

- [ ] Ejecutar el gate completo sobre un commit/tag candidato.
- [ ] Adjuntar builds y matriz de dispositivos de Fase 1.
- [ ] Adjuntar informes de playtest y estado de acciones P0/P1.
- [ ] Adjuntar checklist de assets, i18n, accesibilidad y documentación.
- [ ] Ejecutar pruebas de seguridad, rendimiento y soak por producto. Las pruebas multiplayer solo bloquean el juego que realmente incluya multiplayer; si no forma parte de ese producto, documentar el descope aprobado.
- [ ] QA lead emite `APPROVED`, `APPROVED WITH CONDITIONS` o `REJECTED`, con evidencia y condiciones.
- [ ] PO y responsables firman Go/No-Go.
- [ ] Etiquetar el commit exacto y conservar artefactos/reports.


### Criterio final de Go — por producto

Emitir **GO** para un juego solo cuando ese producto:
- supera sus builds y smoke tests de Fase 1;
- completa sus cinco sesiones de playtest y resuelve bloqueos críticos;
- pasa todos sus checks automáticos de Fase 4;
- no tiene P0/P1 abiertos sin excepción aprobada;
- dispone de documentación y metadatos de distribución coherentes;
- obtiene QA lead y PO sign-off sobre el mismo commit/artefacto.

Los checks de motor, seguridad o infraestructura compartida siguen siendo bloqueantes para los tres juegos. Un defecto específico de un producto bloquea ese producto, no los otros dos.

---

## Reglas para los agentes

- Leer `AGENTS.md`, `docs/agents/OPERATING_CONTRACT.md` y los ledgers aplicables antes de tocar código.
- Trabajar por fase en ramas/PRs pequeños; un objetivo verificable por PR.
- No modificar tests para ocultar fallos, no usar `skip/only`, no rebajar umbrales y no silenciar warnings.
- No expandir el alcance a refactors de tipado, duplicación o VFX salvo que bloqueen un criterio de release concreto.
- Registrar comandos exactos, resultado, commit SHA y evidencia. Si no se ejecutó, marcar **NOT RUN**.
- Cada fallo recurrente debe dejar test, validador o control CI permanente.


## Orden recomendado de PRs

1. feat(release): define three independent game targets
2. build(release): configure isolated app identities and entrypoints
3. test(release): enforce direct game startup without a selector
4. build(release): verify per-game web android ios builds
5. test(release): add per-game smoke and visual parity evidence
6. docs(release): add per-game playtest protocol and reports
7. docs(release): complete product release notes and accessibility requirements
8. docs(legal): add privacy and eula drafts for human review
9. test(release): enforce per-game manifest content and localization gates
10. ci(release): publish independent release gate reports and artifacts
11. docs(release): record per-game QA sign-off and go-no-go decisions

---

**Primera acción inmediata:** ejecutar Fase 0 para verificar los tres mapeos y resolver el empaquetado independiente. No crear un selector ni dedicar trabajo de release a los prototipos restantes.
