# Onboarding Screen — Phase 2 Visual Design (PART 3 of 4)

> ⚠️ **PROPUESTA ANTERIOR (Fase 2, 2026-12-10):** La especificación visual vigente para implementación está en [`design/visual/onboarding-visual-design-spec.md`](../visual/onboarding-visual-design-spec.md). Se conserva este documento como referencia histórica de Fase 2.

**Diseños de todos los estados del onboarding** y **variantes móvil/escritorio**.

---

## 5. Diseños de Estados del Onboarding

### 5.1 Loading

**Trigger:** Entrando al onboarding desde Main Menu (`Start Game` o `Replay Tutorial`) mientras se hidratan `level-onboarding.json` y `OnboardingState`.

**Composición visual:**
- Backdrop: `surface.paper` (#E7DFCB) a pantalla completa con lavado de tinta sutil (sumi-e wash) en bordes.
- Centro: indicador de carga tipo pincelada de tinta (íncico animado o puntos), `text.primary` (#151515).
- Zona 1, Zona 3, Zona 4: **ausentes** hasta el primer frame jugable.
- Campo de juego: no renderizado aún.

**Especificación:**
| Propiedad | Valor |
|---|---|
| Fondo | `surface.paper` #E7DFCB |
| Indicador | Ícono pincel tinta, 48×48px, `text.primary`, rotación suave o fade 800ms loop |
| Texto opcional | "Cargando…" o equivalente localizado, `text.secondary` 14px, centrado debajo |
| Duración objetivo | < 500ms (primer frame jugable con Zona 1 visible) |
| Interactividad | Ninguna hasta primer frame jugable |
| Reduced motion | Indicador estático (sin rotación), fade simple |

**Wireframe ASCII (844×390):**
```
┌──────────────────────────────────────────────────────────┐
│                      [pincel]                            │
│                    Cargando…                             │
│                                                          │
│              (campo de juego no iniciado)               │
│                                                          │
│                                                          │
│                                                          │
│                                                          │
│                                                          │
│                                                          │
└──────────────────────────────────────────────────────────┘
```

---

### 5.2 Active (First-Time / Populated)

**Trigger:** Gameplay corriendo en Segmento 1..10 (primera vez).

**Composición visual:**
- Zona 1 izquierda: "Segmento 1 de 10 · <Mecánica>" (progreso + mecánica).
- Zona 1 derecha: "Saltar tutorial ↷" (skip button).
- Zona 3: controls reminder según input method (teclado/gamepad/touch) con inputs de `SEGMENT_INPUT_GATES[1]`.
- Zona 4: ausente.
- Hints: ausentes hasta que `OnboardingHintSystem` dispare.
- Campo de juego: completo, sin solapamiento de HUD.

**Especificación:**
| Propiedad | Valor |
|---|---|
| Zona 1 altura | 44px (compact), ~56px (regular) |
| Zona 3 altura | 130px (touch móvil), 44px (teclado/gamepad web) |
| Progreso | Visible desde frame 1 |
| Skip | Visible desde frame 1, bajo peso visual |
| Lives/Score/Pause button | Suprimidos (ver GDD C0) |
| Interacción | Skip button focusable; controles táctiles activos |

**Wireframe ASCII (844×390):**
```
┌──────────────────────────────────────────────────────────┐ ← safe-area top
│[Segmento 1 de 10 · Movimiento]      [Saltar tutorial ↷]  │ ← Zona 1
├──────────────────────────────────────────────────────────┤
│                                                          │
│                                                  [hint]  │ ← world layer (quando activo)
│                                                (objeto)  │
│                                                          │
│                          ┌──────────┐                   │
│                          │ JUGADOR  │                   │ ← gameplay
│                          └──────────┘                   │
│                                                          │
│                                                          │
│                                                          │
│  [joystick]      [A Saltar]   [⬅] [Volver (iOS)]         │ ← Zona 3
│  (virtual L)     (acción R)   [iOS exit icon]            │
├──────────────────────────────────────────────────────────┘ ← safe-area bottom
```

**Wireframe ASCII (1440×900):**
```
┌──────────────────────────────────────────────────────────┐
│ [Segmento 1 de 10 · Movimiento]           [Saltar ↷]     │ ← Zona 1
├──────────────────────────────────────────────────────────┤
│                                                          │
│                                          [hint]          │ ← world layer
│                                                          │
│                        ┌──────────┐                     │
│                        │ JUGADOR  │                     │ ← gameplay
│                        └──────────┘                     │
│                                                          │
│                                                          │
│                                                          │
├──────────────────────────────────────────────────────────┤
│ [← → Mover | ↑ Saltar]                                   │ ← Zona 3 (teclado)
└──────────────────────────────────────────────────────────┘
```

---

### 5.3 Resumed (Segment N)

**Trigger:** Jugador que salió mid-tutorial pulsa "Start Game"; reanuda en segmento N.

**Composición visual:** Idéntico a Active, pero:
- Zona 1 muestra "Segmento N de 10 · <Mecánica>" desde el frame 1.
- No hay diálogo de reanudación extra.
- Progreso persiste desde última entrada al segmento (guardado en entry, no en quit).

**Diferencia visual vs Active:** Ninguna en composición; solo el valor numérico del segmento y la mecánica correspondiente cambian. Es indistinguible visualmente de Active salvo por el texto del segmento.

---

### 5.4 Replay Mode

**Trigger:** Jugador que completó/saltó selecciona "Replay Tutorial" desde menú.

**Composición visual:** Idéntico a Active, siempre inicia en Segmento 1.
- Zona 1: "Segmento 1 de 10 · <Mecánica>".
- Skip button presente y funcional.
- Al completar segmento 10 o saltar: vuelve a Main Menu SIN alterar `onboardingComplete` ni progreso de campaña.

**Diferencia visual:** Ninguna salvo contexto de salida (Main Menu vs Level 1). No hay indicador visual de "modo replay" en pantalla (por decisión de diseño: no agregar ruido visual).

---

### 5.5 Hint Active

**Trigger:** `OnboardingHintSystem` dispara (first encounter, stuck > delay, segmentAttempts >= umbral).

**Composición visual:**
- Un hint world-anchored debajo de Zona 4, cerca del jugador o del obstáculo relevante.
- Nunca cubre al jugador ni al teaching target.
- Un hint a la vez.
- Desaparece inmediatamente al ejecutar la acción requerida.
- Respeta cooldown y max shows.

**Especificación por tipo de hint:**

| Tipo | Visual | Animación estándar | Reduced-motion |
|---|---|---|---|
| ghost_trail | Silueta semitransparente del jugador alpha 0.3, trayectoria ideal, sin flechas | Fade-in 150ms a alpha 0.3; trayectoria suave | Silueta estática semi-transparente en apice/salto clave |
| key_pulse | Ícono tecla/botón con pulso escala 1.0→1.15→1.0 (1s loop) — integrado en Zona 3 controls reminder (pendiente PO #4) | Pulso de escala 1000ms ease-in-out | Outline de tinta negrita estático (sin pulso) |
| arrow | Flecha direccional apuntando objetivo | Bob suave 4px (800ms loop) | Flecha estática cerca del target |
| timing | Barra timing con zona verde (hatch + outline, no depende de color) | Tick suave a través de barra | Tick sin shake/flash; bracket de alto contraste en sweet-spot |

**Contraste ghost_trail:** Debe cumplir ≥3:1 non-text sobre el fondo de nivel más oscuro. Alpha 0.3 provisional (no fijo), verificar contra background más oscuro antes de sign-off de assets (Open Question #8).

**Posicionamiento:** Capa world-anchored debajo de Zona 4, coordenadas del mundo (no pantalla), se reposiciona por frame si el target se mueve.

---

### 5.6 Segment Celebration

**Trigger:** Jugador cruza el exit X del segmento (`onboarding:mechanic_learned`).

**Composición visual:**
- VFX celebración breve, non-blocking: confetti tipo tinta (partículas verdes/doradas) + flash sutil 0.1s.
- Zona 1 progress label se actualiza sin problemas a Segmento N+1.
- Gameplay NO se pausa.
- Duración: `ONBOARDING_CELEBRATION_DURATION` (default 1.5s).

**Especificación visual:**
| Propiedad | Valor |
|---|---|
| VFX posición | Alrededor del jugador / punto de salida del segmento |
| Partículas | Tinta, 16×16 a 64×64 px, colores `reward.primary` (#E3A92F) y `player.trail` (#4DA3FF) |
| Flash | 0.1s, `surface.paper` overlay suave, decae rápido |
| Zona 1 animación | Underline sweep 150ms + text crossfade al cambiar segmento |
| Reduced motion | Sin partículas animadas; solo texto swap inmediato en Zona 1 |
| Interacción | Ninguna (non-blocking, jugador sigue moviéndose) |

---

### 5.7 Paused (Zona 4)

**Trigger:** Platform back / `Esc` / `P` / Gamepad `Start` durante gameplay.

**Composición visual:**
- Simulación pausada (`IsPaused = true`).
- Scrim oscuro cubre gameplay.
- Modal centrado Zona 4: "Pausa", "Continuar" (foco por defecto), "Volver al menú".
- Gameplay se reanuda al cerrar.

**Wireframe ASCII:**
```
┌──────────────────────────────────────────────────────────┐
│                    [scrim oscuro 0.72]                   │
│                      Pausa                               │ ← Zona 4 modal
│                                                          │
│             [Continuar]      [Volver al menú]            │
│                                                          │
└──────────────────────────────────────────────────────────┘
```

**Especificación:** Ver §4.1 (Pause modal).

---

### 5.8 Skip Confirmation (Zona 4)

**Trigger:** Jugador activa `Saltar tutorial ↷`.

**Composición visual:**
- Simulación pausada.
- Scrim oscuro cubre gameplay.
- Modal centrado Zona 4: "¿Seguro?", "Saltarás el tutorial", "Cancelar" (foco por defecto), "Sí, saltar", nota replay.
- `Esc`/`B` cancela modal y resume gameplay (NO abre pausa).

**Wireframe ASCII:**
```
┌──────────────────────────────────────────────────────────┐
│                    [scrim oscuro 0.72]                   │
│                     ¿Seguro?                             │ ← Zona 4 modal
│           Saltarás el tutorial                           │
│                                                          │
│          [Cancelar]      [Sí, saltar]                    │
│                                                          │
│        (Replay disponible desde el menú)                 │
└──────────────────────────────────────────────────────────┘
```

**Especificación:** Ver §4.2 (Skip confirmation modal).

---

### 5.9 Empty / Fallback Data

**Trigger:** Segment metadata o mechanic label faltante.

**Composición visual:**
- Zona 1: fallback a "Segmento X de 10" (omitiendo mecánica).
- Zona 3: fallback a base movement + jump glyphs.
- Nunca renderiza `undefined` ni raw keys.

**Especificación:**
| Elemento | Fallback |
|---|---|
| Mecánica | Omisión completa del "· <Mecánica>"; solo "Segmento X de 10" |
| Controls reminder | `["moveLeft", "moveRight", "jump"]` (movimiento base + salto) |
| Métrica visual | Ninguna rotura de layout; textos con ellipsis si exceden max chars |

---

### 5.10 Error

**Trigger:** `level-onboarding.json` falla al cargar o persistence read falla.

**Composición visual:**
- Modal no-bloqueante en Zona 4 con backing parchment.
- Mensaje breve + acciones "Reintentar" y "Volver al menú".
- Persistence failure: fallback graceful a Segmento 1 in-memory sin bloquear juego.

**Especificación visual:**
| Propiedad | Valor |
|---|---|
| Panel | `surface.paperLight`, borde `text.primary`, marco `ui.frame` |
| Título | "Error" (localizado), `text.primary`, 24px, centrado |
| Cuerpo | Mensaje breve localizado, `text.secondary` 16px, máx 2 líneas |
| Botón Reintentar | `surface.paper`, borde `text.primary`, foco por defecto |
| Botón Volver al menú | `surface.paper`, borde `accentDanger`, texto `accentDanger` |
| Persistence failure | No se muestra error; carga Segmento 1 silenciosamente |

---

## 6. Variantes Mobile Landscape y Escritorio

### 6.1 844×390 (compact, móvil landscape)

**Asumptions:** Side safe-area insets confirmados via `app.json` orientation landscape. Touch controls overlay bottom del play field; no reducen altura del play field.

| Zona | Altura | Contenido |
|---|---|---|
| Zona 1 | 44px | Progreso (izq) + Skip (der) |
| Zona 2 (HudAlertRail) | No usada | No confirmada para platformer (UX spec C2) |
| Zona 3 | 130px (touch) / 44px (no-touch) | Touch controls overlay o vacío (si teclado/gamepad) |
| Zona 4 | Modal overlay | Pausa / Skip confirmación |
| Play field útil | ~216px (~55%) | Zona central libre de HUD fijo |

**Cobertura total HUD + controles:** ~174px/390 ≈ 44.6% sin avisos (dentro del presupuesto HUD design).

**iOS exit icon:** Bottom-right cerca de Zona 3 (pendiente PO #2).

---

### 6.2 1440×900 (regular, web desktop)

| Zona | Altura | Contenido |
|---|---|---|
| Zona 1 | ~56px | Progreso (izq) + Skip (der) |
| Zona 3 | 44px | Controls reminder teclado o gamepad |
| Zona 4 | Modal overlay | Pausa / Skip confirmación |
| Play field útil | ~800px | Campo amplio |

**Skip button opacidad:** Reducida en escritorio (para no competir con salida al ratón), pero siempre visible (44×44).

---

### 6.3 2560×1080 (ultrawide, regular)

| Zona | Altura | Contenido |
|---|---|---|
| Zona 1 | ~56px | Progreso (izq) + Skip (der) |
| Zona 3 | 44px | Controls reminder teclado o gamepad |
| Zona 4 | Modal overlay centrado | Pausa / Skip confirmación |
| Play field útil | ~1024px | Campo muy amplio, laterales libres (Ma) |

**Layout:** Los laterales del ultrawide permanecen como espacio negativo (Ma); el campo de juego puede centrarse o expandirse según decisión de nivel, pero HUD no se extiende a los laterales.

---

### 6.4 Reflujo de zonas entre compact y regular

| Breakpoint | Zona 1 | Zona 3 touch | Zona 3 teclado/gamepad | iOS exit | P3 ocultamiento |
|---|---|---|---|---|---|
| 844×390 compact | 44px, progreso + skip | 130px overlay | Ausente | Mostrar (pendiente PO) | P3 (nota replay, etiquetas secundarias) ocultas si no hay ancho |
| 1440×900 regular | ~56px, progreso + skip | Ausente | 44px panel | Oculto | Ninguno (ancho suficiente) |
| 2560×1080 ultrawide | ~56px, progreso + skip | Ausente | 44px panel | Oculto | Ninguno |

**Regla de compactación (HUD design §1):** En perfiles estrechos (height < 500 CSS px, ej. 844×390) se ocultan primero etiquetas secundarias y elementos P3 antes que truncar cifras críticas (P0/P1).

**Elementos P3 en onboarding:** Nota de replay en skip modal, etiquetas secundarias de controles, cualquier texto decorativo. En compact: nota replay puede reducirse a 1 línea o ocultarse; etiquetas de controles pueden omitirse mostrando solo glyphs.

---

## 7. Estados de Interacción

### 7.1 Skip button (Z1-2)

| Estado | Visual | Disparador |
|---|---|---|
| Default | Fondo paper, borde primary, texto primary | Reposo |
| Hover | Fondo paperLight, borde accentDanger, texto primary | Mouse over (web/desktop) |
| Pressed | Fondo accentDanger, texto paper | Toque/click presionado |
| Focused | Borde accentPrimary 2px anillo, offset -2px | Tab / gamepad focus |
| Disabled | Fondo landscape.mist, texto text.secondary | Nunca (skip siempre habilitado durante onboarding) |

### 7.2 Modal botones (Z4-1, Z4-2)

| Estado | Visual | Disparador |
|---|---|---|
| Default | Fondo paper, borde primary, texto primary | Reposo |
| Hover | Fondo paperLight, borde primary | Mouse over |
| Pressed | Fondo accentDanger (Sí saltar) / paperLight (otros), texto paper | Click/touch presionado |
| Focused | Anillo accentPrimary 2px | Tab / D-pad / gamepad focus |
| Disabled | No aplica (modal botones siempre habilitados cuando modal abierto) | — |

**Focus order (Zona 4):**
- Pause: `Continuar` (inicial) → `Volver al menú` → wrap.
- Skip: `Cancelar` (inicial, safe) → `Sí, saltar` → wrap.
- Focus atrapado dentro del modal mientras abierto.

### 7.3 Controles táctiles (Z3-3)

| Estado | Visual | Disparador |
|---|---|---|
| Default | Fondo touchSurface, borde touchBorder, ícono touchText | Reposo |
| Pressed | Fondo accentPrimary, ícono surface.paper | Toque activo en joystick/botón |
| Disabled | Fondo landscape.mist, ícono text.secondary | Input no activo en segmento actual |

### 7.4 Hints (H-1 a H-4)

| Estado | Visual | Disparador |
|---|---|---|
| Inactive | No renderizado | Sin condiciones de hint |
| Active | Per tipo (ghost_trail alpha 0.3, key_pulse pulso, arrow bob, timing tick) | OnboardingHintSystem dispara |
| Dismissed | Desaparición inmediata | Jugador ejecuta acción requerida |
| Reduced-motion | Variante estática | `prefers-reduced-motion` activado |

---

Fin de PART 3. Continúa en PART 4: Animaciones y reduced motion, colores y contraste, dimensiones/espaciado/tipografía, responsive behavior, pendientes de PO.