# HUD Design

> **Status**: Revised (Aligned with HUD/Layout Execution Plan)
> **Author**: user + ux-designer
> **Last Updated**: 2026-12-06
> **Template**: HUD Design

---

## HUD Philosophy

> **Minimalista pero presente:** El HUD de ArcadeKernel comunica únicamente la información crítica para las decisiones inmediatas de supervivencia y táctica en un encabezado ligero y en flujo sobre el borde superior, preservando el espacio negativo (**余白 / Ma**) para la lectura del campo. Todo dato secundario, evento narrativo, misión o alerta aparece de forma contextual en un carril dedicado y desaparece cuando deja de requerir acción, sin bloquear el centro de juego ni competir con los controles táctiles.
>
> **Alcance de `fieldMode`:**
> - El modo **`overlay`** (HUD superpuesto al lienzo completo dentro de `safe-area`) se aplica **únicamente a los dos juegos piloto (`asteroids` y `tower-defense`)** hasta F6.
> - Los otros **14 juegos** conservan el modo **`reserved`** (p. ej. [frogger-baseline.spec.ts](file:///Users/javierrodriguez/React-Projects/asteroides/e2e/frogger-baseline.spec.ts), cuyo D-pad no debe tapar los carriles) hasta completar el inventario y clasificación en F6.
>
> **Principios operativos:**
> - Cero `position: absolute` entre elementos HUD hermanos; la cabecera y el carril de avisos viven en flujo vertical dentro de `shell-inset-container`.
> - En perfiles estrechos (`height < 500 CSS px`, p. ej. `844×390`) o falta de ancho, se ocultan primero etiquetas secundarias y elementos `P3` antes que truncar cifras críticas (`P0`/`P1`).
> - Los paneles pueden ser translúcidos, pero el **texto y los números críticos van opacos con contorno/sombra oscura** para garantizar legibilidad sobre cualquier fondo, sin depender de color único y respetando `useReduceMotion`.
> - Los parámetros dimensionales (`opacidad 0.55`, altura `~56 px`) son **valores de partida provisionales** a validar con capturas reales en F2b, no invariantes fijas.

---

## Information Architecture

### Full Information Inventory & Estado de Cobertura

> [!NOTE]
> Este inventario refleja **únicamente** los 6 GDDs/slices escritos en `design/gdds/` y `design/vertical-slice-v1.md` ([GDD-ASTEROIDS.md](file:///Users/javierrodriguez/React-Projects/asteroides/design/gdds/GDD-ASTEROIDS.md), [GDD-VERTICAL_SHMUP.md](file:///Users/javierrodriguez/React-Projects/asteroides/design/gdds/GDD-VERTICAL_SHMUP.md), [vertical-slice-v1.md](file:///Users/javierrodriguez/React-Projects/asteroides/design/vertical-slice-v1.md), [GDD-ECHORUNNER.md](file:///Users/javierrodriguez/React-Projects/asteroides/design/gdds/GDD-ECHORUNNER.md), [GDD-HITANDRUN.md](file:///Users/javierrodriguez/React-Projects/asteroides/design/gdds/GDD-HITANDRUN.md), [GDD-OUTRUN.md](file:///Users/javierrodriguez/React-Projects/asteroides/design/gdds/GDD-OUTRUN.md)) más los dos pilotos y Frogger inspeccionados en runtime ([TowerDefenseHud.tsx](file:///Users/javierrodriguez/React-Projects/asteroides/src/games/tower-defense/presentation/TowerDefenseHud.tsx), [FroggerHud.tsx](file:///Users/javierrodriguez/React-Projects/asteroides/src/games/frogger/presentation/FroggerHud.tsx)). Los restantes juegos del catálogo de 16 **no han sido inventariados aún**; sus elementos quedan fuera de alcance de F1–F2 hasta completar el inventario en **F6**.

### Categorization (Pilotos + Referencia GDD)

| # | Elemento | Alcance actual | Categoría | Decisión y cambio respecto al estado actual |
| --- | --- | --- | --- | --- |
| 1 | Botón Retroceso / Menú (`44×44`) | Todos (pilotos en F1b) | **Must Show** | Único botón `44×44` siempre visible en `topRightSlot` (con opacidad reducida en escritorio para no ocultar la salida al ratón). Evita depender de un `PauseOverlay` compartido inexistente. |
| 2 | Botón Pausa | Solo juegos que ya lo montan | **On Demand** (opcional) | No es requisito global del shell en F1–F2 (`P` / `Esc` o botón propio donde ya existe). |
| 3 | Vidas / Resolve | Asteroids, TD, Frogger, V-Shmup, Hit&Run | **Must Show** | Siempre visible (cuando aplica); pulso crítico `≤ 2`. |
| 4 | Puntuación (`Score`) | Arcade con marcador (no EchoRunner) | **Must Show** | Siempre visible en `centerHudSlot`. |
| 5 | Récord (`RECORD` / `Hi-Score`) | Asteroids *(decisión de producto)* | **Contextual** | Aparece solo unos segundos (`2–3s`) en `HudAlertRail` al acercarse al récord o batirlo; no es fijo en cabecera. |
| 6 | Multiplicador / Combo / Graze | Asteroids (`HudCombo`), V-Shmup | **Contextual** | Visible cuando `multiplier > 1` o graze activo en `HudAlertRail`. |
| 7 | Economía y Recursos | TD (`Oro`), Asteroids (`Minerales`), Hit&Run (`Honor`) | **Must Show** (TD) / **Contextual** (acción) | Fijo en TD; evento breve en acción. |
| 8 | Temporizador / Fase / Progreso | TD (`HudProgress`), Frogger, OutRun | **Must Show** | Fijo cuando rige la partida; alerta `< 10s` o `< 25%`. |
| 9 | Enemigos restantes | TD (`ThreatInfo`) | **Must Show** (TD) | Fijo en TD. |
| 10 | Nivel / Sector / Oleada / Stage / Capítulo | Asteroids (`Sector`), TD (`Oleada`), GDDs | **Contextual** (Asteroids `Sector`) / **Must Show** (TD `Oleada`) | **Decisión de producto en Asteroids:** `Sector` pasa al carril `HudAlertRail` en transición de nivel/sector; desaparece el panel fijo `NAV//03`. |
| 11 | Widget de Misión (`ActiveMission`) | Asteroids | **Contextual** (efímero `2–3s`) | Pasa de canvas a DOM dentro de `HudAlertRail` (F1c); aparece solo `2–3s` al activarse, completarse o fallar y permanece oculto durante el resto del vuelo. |
| 12 | Toasts de acción | TD (`toastContainer`) | **Contextual** | Pasa de `bottom: 90` absoluto a `HudAlertRail` (F1c). |
| 13 | Códigos `moduleCode` (`LIFE//01`, `SCR//02`, `NAV//03`), `ODISEA-7`, `PILOT LINK` y `THREAT` estático | Asteroids (`GameHudTop`) | **Hidden (Eliminados)** | **Suprimidos en vez de recolocados:** resuelve el solape interno `LIFE//01 × ODISEA-7` por eliminación y deja `topLeft` con vidas puras. |
| 14 | Consumibles (`Bombas`/`Power`/`Técnica`), `Boss HP`, `Hiperespacio` | V-Shmup, Hit&Run, Asteroids (GDDs) | **Backlog F6+** | Referencia GDD; fuera de alcance F1–F2. |
| 15 | Navegación/Flujo (`Velocímetro`/`Marcha`/`Desvío`/`Minimapa`/`Flow`/`Echo`) | OutRun, Hit&Run, EchoRunner (GDDs) | **Backlog F6+** | No inventariados en runtime; fuera de alcance F1–F2. |
| 16 | Diálogos narrativos (`DialogueOverlay`) | Story Mode | **Contextual** (`MODAL_OVERLAY`) | Mantiene su overlay actual sin cambios en F1–F2. |

---

## Layout Zones

```text
┌──────────────────────────────────────────────────────────┐ ← safe-area insets (shell-inset-container)
│ [topLeft: Vidas/Oro]      [center: Score]    [44×44 Menu]│ ← Zona 1: Fila superior en flujo (sin avisos fijos)
├──────────────────────────────────────────────────────────┤
│     [HudAlertRail: Misión (2-3s) / Récord / Toast]       │ ← Zona 2: Carril contextual (vacío en vuelo normal)
│                                                          │
│                   CAMPO DE JUEGO                         │ ← Zona central libre de HUD fijo
│                   (overlay en pilotos;                   │
│                    reserved en el resto hasta F6)        │
├──────────────────────────────────────────────────────────┤
│ [Joystick / Controles TD]          [Acciones: ⚡ / 🔥]   │ ← Zona 3: Banda inferior (controlsSlot)
└──────────────────────────────────────────────────────────┘
  + Zona 4 (MODAL_OVERLAY): Overlays de fin, story, conexión y pausa donde exista
```

| Zona | Propósito | Reglas de ocupación y flujo |
| --- | --- | --- |
| **1. Fila Superior (`shell-header-layer`)** | **Must Show** (`topLeft`, `center`) + botón único `44×44` (`topRight`). | `flexDirection: "row"`, `pointerEvents="box-none"`; `topLeft` y `topRight` con ancho natural, `center` con `flex: 1` y `minWidth: 0`. En `topRight`: botón `44×44` siempre visible (opacidad reducida en escritorio). Punto de partida visual para pilotos en F2b: `~56 px` alto, panel `0.55` opacidad, texto opaco con contorno. |
| **2. Carril Contextual (`HudAlertRail`)** | Ítems **Contextual** en columna flex con `gap`, sin coordenadas absolutas. | Máximo **1 aviso visible en `compact`** (`height < 500 CSS px`) y **2 en `regular`**. Alberga widget de misión (Asteroids), toasts (TD), combo/sector. |
| **3. Banda Inferior (`shell-controls-layer`)** | Controles táctiles virtuales (`Asteroids`, `TD`, `Frogger`) o `hintsSlot` web. | En pilotos (`overlay`) flota sobre el fondo inferior del lienzo; en `reserved` conserva su banda excluida del canvas hasta F6. |
| **4. Overlays (`MODAL_OVERLAY`)** | `Ready`, `Intermission`, `Dialogue`, `GameOver`, `DailyResults`. | Se renderizan sobre el área inset solo cuando están activos. |

### Visual Budget (Definición de métricas y puntos de partida)

> [!IMPORTANT]
> Los porcentajes en `844×390` dependen de qué zonas se sumen. Se definen dos métricas separadas para medirlas con [shell-geometry.spec.ts](file:///Users/javierrodriguez/React-Projects/asteroides/e2e/shell-geometry.spec.ts) antes de fijar umbrales definitivos:
> - **Cobertura superior (`headerCoveragePct`):** `(altura Zona 1 + altura Zona 2) / altura útil`. Estimación aritmética en `844×390`: con fila de `44 px` y sin avisos = `44/390 ≈ 11.3%` (`~88.7%` libre); con 1 aviso de `~48 px` = `92/390 ≈ 23.6%` (`~76.4%` libre).
> - **Cobertura total HUD + controles (`totalHudPlusControlsPct`):** `(Zona 1 + Zona 2 + Zona 3) / altura útil`. Estimación en `844×390` con banda de controles de `130 px`: sin avisos = `174/390 ≈ 44.6%` (`~55.4%` libre); con 1 aviso de `~48 px` = `222/390 ≈ 56.9%` (`~43.1%` libre).

| Métrica | `compact` (`height < 500 CSS px`, ej. `844×390`) | `regular` (`≥ 500 CSS px`, ej. `1440×900`, `2560×1080`) | Estado |
| --- | --- | --- | --- |
| **Máx. avisos en `HudAlertRail`** | `1` tarjeta/banner activo | `2` tarjetas/banners apilados | Fijado (F1c) |
| **Botón `topRight`** | `44×44` siempre visible | `44×44` siempre visible (opacidad reducida en escritorio) | Fijado (F1b) |
| **Altura panel superior (punto de partida)** | `36–44 px` | `~56 px` | Provisional (validar en F2b) |
| **Opacidad panel superior (punto de partida)** | `0.55` (texto opaco con contorno) | `0.55` (texto opaco con contorno) | Provisional (validar en F2b) |
| **Cobertura superior (`headerCoveragePct`)** | Medida en F0/F2b (`~11–24%` estimado) | Medida en F0/F2b | A medir en F0/F2b |

---

## HUD Elements (Pilotos F1–F2 + Referencia)

> **Prioridades de compactación:** `P0` = salida/supervivencia (nunca se oculta); `P1` = marcador/táctico principal (cifra tabular sin truncar); `P2` = contextual en `HudAlertRail`; `P3` = secundario (récord pequeño, etiquetas; se oculta primero en `compact`).

| Elemento | Categoría | Zona | Prioridad | Fuente de datos | Forma y regla en `compact` | Fase |
| --- | --- | --- | --- | --- | --- | --- |
| **Botón Retroceso / Menú** (`BackButton` 44×44) | Must Show | `Zona 1: topRight` | `P0` | `expo-router` (`canGoBack`/`replace`) | Icono `44×44` con `accessibilityLabel`; opacidad reducida en escritorio | **F1b** |
| **Vidas** (`HudLives` / `GameHudTop`) | Must Show | `Zona 1: topLeft` | `P0` | `GameState.lives` | Icono(s) + número; pulso/borde crítico si `≤ 2` (`reduceMotion` sin pulso) | **F1b–F2b** |
| **Puntuación** (`Score` / `HudScore`) | Must Show | `Zona 1: center` | `P1` | `GameState.score` | Texto tabular opaco con contorno oscuro (sin título ni récord fijo) | **F1b–F2b** |
| **Récord** (`RECORD`) | Contextual | `Zona 2: HudAlertRail` | `P3` | `useHighScore` | Pill breve (`2–3s`) solo al acercarse al récord o superarlo | **F1c / Backlog** |
| **Oro / Enemigos / Fase** (TD) | Must Show (TD) | `Zona 1: topLeft` / `center` | `P1` | `GameState.gold`, `ThreatInfo`, `GameState.phase` | Stats en flujo sin ancho 100% forzado; `HudProgress` con tipografía de token | **F1b–F1c / F6** |
| **Widget de Misión** (`HudNotification`) | Contextual | `Zona 2: HudAlertRail` | `P2` | `ActiveMission` (`resolveMissionHudModel`) | Tarjeta DOM breve (`2–3s` al activar/completar/fallar; oculta en vuelo normal) | **F1c** |
| **Toasts de acción** (TD) | Contextual | `Zona 2: HudAlertRail` | `P2` | `EventBus` (`tower:built`, `tower:build_failed`, etc.) | Mensaje breve en carril (`~2.5s`), sin `bottom: 90` ni `zIndex: 90` | **F1c** |
| **Combo / Sector** (Asteroids) | Contextual | `Zona 2: HudAlertRail` | `P2`/`P3` | `Combo`, `GameState.level` | `HudCombo` cuando `multiplier > 1`; banner breve en cambio de sector | **F1c** |
| **Códigos `moduleCode`, `ODISEA-7`, `PILOT LINK`, `THREAT` estático** | Hidden | — | — | — | Eliminados del `GameHudTop` | **F1b** |
| **Elementos de otros juegos (GDDs)** | Backlog | Según inventario | — | `ShmupGameState`, `RaceState`, `EchoRunnerGameState`, etc. | Pendientes de inventario completo de los 16 juegos | **F6 / Backlog** |

---

## Dynamic Behaviors & Phase Staging

### Estados mínimos en pilotos (F1–F2)

| Contexto | Zona 1 | Zona 2 (`HudAlertRail`) | Zona 3 (`controlsSlot`) | Zona 4 (`MODAL_OVERLAY`) |
| --- | --- | --- | --- | --- |
| **Juego activo** | Must Show visibles (`P0`–`P1`, más `P3` si `regular` y hay ancho) | Hasta `1` aviso (`compact`) o `2` (`regular`) | Activa en touch; oculta o solo barra TD según juego | Oculta |
| **Perfil `compact` (`height < 500 CSS px` o cabecera estrecha)** | Oculta `P3` y etiquetas secundarias antes que recortar números; usa `hudProfile` de `GameLayoutShell` propagado a `GameThemeContext` | Máx. `1` aviso simultáneo | Controles adaptados dentro de `insetContainer` | Sin cambio |
| **Story Beat / Dialogue / Game Over** | Visible salvo overlay modal opaco | Pausada o detrás de `MODAL_OVERLAY` | Inactiva bajo modal | `ReadyOverlay` / `DialogueOverlay` / `GameOverOverlay` |

### Alcance por fase vs. Backlog

| Capacidad / Cambio UX | Fase | Notas |
| --- | --- | --- |
| `data-testid`, `data-hud-item`, `__hudDebug`, mediciones base y F4 | **F0** | Sin cambio de comportamiento ni visual |
| Spawn/respawn desde `getWorldSize(world)` | **F1a** | Corrige nave fuera del mundo a `2560×1080` |
| `BackButton` icono `44×44` en `topRightSlot`, `paddingTop: 0`, supresión de `moduleCode`/`ODISEA-7`/`PILOT LINK`/`THREAT` | **F1b** | Cero intersecciones DOM entre `data-hud-item` |
| Cabecera en flujo + `HudAlertRail` (cupo 1/2), variante `compact`, widget misión Asteroids (`2–3s` al activar/completar) y toasts TD al carril | **F1c** | Resuelve `widget × NAV//03` y overflow horizontal |
| Escritor único `ScreenConfig` (web) + `fieldMode: "overlay" \| "reserved"` + `compact` por alto de ventana propagado a `GameThemeContext` + opacidad `0.55` / `~56 px` iniciales con texto opaco + contorno | **F2a / F2b** | Capturas reales validan opacidad/tamaño en pilotos; Frogger sin cambios (`reserved`) |
| TD transform único + fondo a sangre (`bleed`); Asteroids `extend` (`WorldDimensions`) | **F4 / F5** | Requiere spike F3 en "go" para F5 |
| Inventario completo de los 16 juegos, asignación de `fieldMode` + política `extend`/`bleed` por juego, tokens `typography` + `no-hardcoded-zindex: error` | **F6** | Migra los 14 juegos restantes por grupos |
| Cola de prioridad avanzada en `HudAlertRail` (suspender/restaurar), atenuación `4s → 0.40`, tema Alto Contraste `7:1`, navegación gamepad en HUD/menús, catálogo `interaction-patterns.md` | **Backlog (Iteración 2)** | Fuera del alcance de F0–F6 para no bloquear la corrección de layout |

---

## Platform & Input Variants

- **Touch (móvil nativo Skia y web táctil, `844×390`, `1288×612@2x`, insets `47/34`):** `shell-inset-container` aplica `safe-area` una sola vez; `controlsSlot` activo; botón `44×44` en `topRightSlot`; `HudAlertRail` limitado a `1` aviso en `compact`.
- **Escritorio Teclado/Ratón (`1440×900`, `2560×1080`):** el botón `44×44` de `topRightSlot` **permanece visible con opacidad reducida** para garantizar salida con ratón además de teclado; `hintsSlot` discreto opcional en web.
- **Gamepad / Nativo Skia:** compatible con `BackButton` / `KeyP` / `Esc`; la navegación completa de menús por gamepad y las pruebas nativas Skia quedan documentadas como **NO VERIFICADAS** en web CI hasta probar en dispositivo/emulador.

---

## Accessibility

- **Objetivos táctiles:** mínimo `44×44 px` en todo elemento interactivo (`tokens.hud.interaction.minimumHitTarget`).
- **Independencia de color y contraste:** nunca comunicar estado solo por color (forma + icono + texto); texto/números opacos con contorno o sombra oscura sobre paneles translúcidos para mantener legibilidad sobre cualquier fondo.
- **Movimiento reducido (`useReduceMotion`):** desactiva pulsos, shakes y slides verticales en componentes HUD.
- **Tipografía y lector de pantalla:** fuentes y tamaños desde tokens (`typography.game` / `typography.fonts.display` en F6); `accessibilityRole` y `accessibilityLabel` en botón `44×44`, paneles y notificaciones.

---

## Verification

Cada regla de este documento corresponde a una comprobación ejecutable:

| Regla UX | Comprobación / Script | Fase que la activa |
| --- | --- | --- |
| Cero solapes entre elementos HUD | `e2e/shell-geometry.spec.ts`: ningún par de `[data-hud-item]` se intersecta | **F0** (rojo conocido) → **F1b** (verde) |
| Sin solape interno en paneles | `e2e/shell-geometry.spec.ts`: `LIFE//01 × ODISEA-7` (suprimido en F1b) | **F0** (rojo conocido) → **F1b** (verde) |
| El widget de misión no pisa paneles | `e2e/shell-geometry.spec.ts`: `getMissionHudRect()` no corta `[data-hud-item]` | **F0** (rojo a `1288×612@2x`) → **F1c** (verde) |
| Cero desbordamiento horizontal | `e2e/shell-geometry.spec.ts`: `scrollWidth <= innerWidth` en los 4 viewports | **F0** (TD rojo) → **F2b / F4** (verde) |
| Cupo del carril de avisos | Máximo `1` hijo visible en `[data-testid="slot-mission"]` / `HudAlertRail` en `compact` (`2` en `regular`) | **F1c** |
| Objetivos táctiles `≥ 44×44` | `e2e/shell-geometry.spec.ts`: `boundingBox()` de `[data-hud-item="back-button"]` con `width >= 44 && height >= 44` | **F1b** |
| Altura máxima fila superior y cobertura | `e2e/shell-geometry.spec.ts` reporta `topRow.height`, `headerCoveragePct` y `totalHudPlusControlsPct` | **F0** (línea base) → **F2b** (validado) |
| Contraste y legibilidad sobre juego real | Inspección visual de capturas `docs/hud-execution/<fase>/{before,after}/*.png` en los 4 viewports | **F2b** |
| Cero `zIndex`/colores literales y fuentes de token | `pnpm run check:agent-guardrails`, `eslint` (`no-hardcoded-zindex`, `check:color-literals`) | **F1c / F6** |
| Juegos fuera de piloto intactos (`reserved`) | `e2e/frogger-baseline.spec.ts` verde + diff de capturas `= 0` a `1440×900` y `844×390` | **F1b / F2b** |

---

## Open Questions

1. ¿Validamos `opacidad 0.55` y altura `~56 px` con las capturas reales de **F2b** en `844×390` y `2560×1080` antes de consolidarlos en `hudTokens.ts`?
2. En **F6**, ¿qué tier formal de accesibilidad se fija en `design/accessibility-requirements.md`?
3. ¿Qué juegos del inventario de 16 adoptan `fieldMode: "overlay"` vs `"reserved"` y política `extend` vs `bleed`?
