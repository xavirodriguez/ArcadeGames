# Onboarding Screen — Phase 2 Visual Design (PART 2 of 4)

> ⚠️ **PROPUESTA ANTERIOR (Fase 2, 2026-12-10):** La especificación visual vigente para implementación está en [`design/visual/onboarding-visual-design-spec.md`](../visual/onboarding-visual-design-spec.md). Se conserva este documento como referencia histórica de Fase 2.

**Especificación visual de cada componente** — estados, dimensiones, colores (tokens), tipografía, espaciado.

---

## 3. Especificación Visual por Componente

### 3.1 Zona 1 — Progress indicator (Z1-1)

**Descripción:** "Segmento X de 10 · <Mecánica>" visible desde el primer frame. Bajo peso visual. Una línea, nunca se envuelve.

| Propiedad | Especificación |
|---|---|
| Contenedor | Backing panel opaco `surface.paper` (#E7DFCB), altura 40px, padding horizontal 12px, borde `text.primary` 1px, esquinas redondeadas 4px |
| Texto progreso | `text.primary` (#151515), PixelFont/monospace, 16px, peso regular, línea 1.4 |
| Texto mecánica | `text.secondary` (#5F6466), mismo tamaño, precedido por separador "·" (12px padding) |
| Máximo caracteres | Progreso: 24 chars ("Segmento {current} de {total}"); mecánica: 20 chars; ellipsis si >20 |
| Hit target | No interactivo (no aplica) |
| Estados | Default únicamente (no hover/pressed/focused — no interactivo) |
| Responsive | 844×390: 16px; 1440×900: 18px; 2560×1080: 20px (escala por densidad) |
| Animación | Al avanzar segmento: underline sweep 150ms (ink brush) + text crossfade; reduced-motion: swap inmediato |

### 3.2 Zona 1 — Skip button (Z1-2)

**Descripción:** "Saltar tutorial ↷", topRightSlot exclusivo, bajo peso visual, no estilo de acción primaria. Abre modal de confirmación al activar.

| Propiedad | Especificación |
|---|---|
| Contenedor | Backing `surface.paper` (#E7DFCB), borde `text.primary` 1px, 44×44px mínimo hit target, esquinas 4px |
| Texto | `text.primary` (#151515), PixelFont, 14px, línea 1.4, centrado |
| Icono | ↷ pixel art, 14×14px, `text.primary`, a la derecha del texto |
| Estados | **Default:** fondo paper, borde primary, texto primary<br>**Hover:** fondo `paperLight` (#F1EBDD), borde `accentDanger` (#D7473F), texto primary<br>**Pressed:** fondo `accentDanger` (#D7473F), texto `surface.paper` (#E7DFCB)<br>**Focused:** borde `accentPrimary` (#4DA3FF) 2px anillo, offset -2px<br>**Disabled:** fondo `landscape.mist` (#C9D1D2), texto `text.secondary` (#5F6466), cursor not-allowed |
| Touch (móvil) | Toque en cualquier parte del área 44×44 activa; retroalimentación táctil leve |
| Keyboard/gamepad | Focusable, Tab wrap dentro UI onboarding; Enter/Space (keyboard) o A/Cross (gamepad) activa |
| Responsive | Mismo tamaño en todos los breakpoints (44×44 mínimo invariable) |
| Animación | Enter: fade-in 150ms; Press: escala 0.96 brevemente |

### 3.3 Zona 3 — Controls reminder (teclado) (Z3-1)

**Descripción:** Mini-panel con glyphs de teclado, solo inputs activos en `SEGMENT_INPUT_GATES[currentSegment]`. Ej: "← → Mover | ↑ Saltar".

| Propiedad | Especificación |
|---|---|
| Contenedor | Backing `surface.paper` (#E7DFCB), borde `text.primary` 1px, altura 44px, padding 8px horizontal, esquinas 4px |
| Glyphs | Pixel art sprites de teclas, 20×24px, `text.primary` |
| Texto de acción | `text.primary` (#151515), PixelFont, 14px, línea 1.4 ("Mover", "Saltar", "Impulso") |
| Separador | "|" `text.secondary` (#5F6466), 12px padding a cada lado |
| Estados | Default únicamente (display, no interactivo) |
| Adaptación input | Se activa solo por input deliberado (nueva tecla, botón gamepad, touch begin); ignora mouse movement y stick drift; último método deliberado determina glyph set |
| Responsive | 844×390: 14px; 1440×900: 16px; 2560×1080: 18px |

### 3.4 Zona 3 — Controls reminder (gamepad) (Z3-2)

**Descripción:** Mini-panel con glyphs de gamepad, distinto de teclado. Ej: "←→ Mover | A Saltar".

| Propiedad | Especificación |
|---|---|
| Contenedor | Idéntico a Z3-1 (44px alto, paper, borde primary) |
| Glyphs | Pixel art sprites de botones gamepad (A/Cross, X/Square, D-pad), 24×24px, `text.primary` |
| Texto de acción | Idéntico a Z3-1 |
| Estados | Default únicamente |
| Nota | Nunca se muestran teclado y gamepad simultáneamente |

### 3.5 Zona 3 — Controls reminder (touch) (Z3-3)

**Descripción:** Virtual joystick (izquierda) + botones de acción (derecha), solo inputs activos del segmento actual. Overlay del fondo del play field; no reduce altura del play field.

| Propiedad | Especificación |
|---|---|
| Contenedor | Banda inferior overlay, `surface.paper` (#E7DFCB), borde `text.primary` 1px, altura 130px (móvil), ancho completo con safe-area insets |
| Virtual joystick | Círculo base 64×64px, `touchSurface` paper, `touchBorder` primary 2px; manija 32×32px, `accentPrimary` (#4DA3FF), centro |
| Botones de acción | Círculos 44×44px mínimo, `touchSurface` paper, `touchBorder` primary 2px, ícono central `touchText` primary 20px, label debajo 12px `text.secondary` |
| Estados | **Default:** como arriba<br>**Pressed:** fondo botón `accentPrimary` (#4DA3FF), ícono `surface.paper` (#E7DFCB)<br>**Disabled:** fondo `landscape.mist` (#C9D1D2), ícono `text.secondary` (#5F6466) |
| Gating | Solo se muestran inputs en `SEGMENT_INPUT_GATES[currentSegment]`; inputs no aprendidos ocultos |
| Responsive | 844×390: joystick 64px, botones 44px; 1440×900 / 2560×1080: controles touch ocultos (teclado/gamepad muestra Z3-1/Z3-2) |

### 3.6 Zona 3 — iOS exit icon (Z3-4)

**Descripción:** Ícono bajo peso para "Volver al menú" en iOS touch (pendiente confirmación PO #2). Overlay bottom-right de play field cerca de Zona 3.

| Propiedad | Especificación |
|---|---|
| Contenedor | 44×44px hit target, `surface.paper` fondo, `text.primary` borde 1px, esquinas 4px |
| Ícono | Pixel art "salida/puerta", 20×20px, `text.primary` |
| Estados | Default, Hover (no aplica en touch), Pressed (fondo `accentDanger`) |
| Visibilidad | Solo móvil touch iOS; no se muestra en web/desktop (Esc cubre esa función) |
| Estado PO | Pendiente de confirmación (Open Question #2) |

---

## 4. Zona 4 — Modales (Pausa y Skip Confirmation)

### 4.1 Pause modal (Z4-1)

**Descripción:** Gameplay pausado (`IsPaused = true`). Scrim oscuro cubre gameplay. Panel centrado en Zona 4 MODAL_OVERLAY. Contiene "Pausa", "Continuar" (foco por defecto), "Volver al menú".

| Propiedad | Especificación |
|---|---|
| Scrim | `text.primary` (#151515) @ 0.72 alpha, cubre pantalla completa, detrás del modal |
| Panel | `surface.paperLight` (#F1EBDD), borde `text.primary` 2px, marco ornamental `ui.frame` (#B9A272) en esquinas, ancho 60% del screen (máx 520px), altura automática, centrado |
| Título | "Pausa", `text.primary`, BrushFont/serif, 28px, centrado, margen inferior 24px |
| Botón Continuar | 44×44 mínimo (idealmente 180×48px), `surface.paper` fondo, `text.primary` borde 1px, `text.primary` texto, foco inicial, 16px PixelFont |
| Botón Volver al menú | Mismo estilo que Continuar, debajo o a la derecha, `accentDanger` como borde opcional para distinguir acción destructiva |
| Espaciado | Gap 16px entre botones; padding 32px interior panel |
| Estados botón | Default, Hover (fondo `paperLight`), Pressed (fondo `accentDanger`, texto paper), Focused (anillo `accentPrimary` 2px) |
| Animación entrada | Scrim fade-in 150ms + modal scale 0.96→1.0; reduced-motion: show instantáneo |
| Dismissal | "Continuar" o Esc/B: scrim fade-out + modal scale-out, resume gameplay |

### 4.2 Skip confirmation modal (Z4-2)

**Descripción:** Gameplay pausado. Panel centrado Zona 4. Contiene "¿Seguro?", "Saltarás el tutorial", "Cancelar" (foco por defecto, safe default), "Sí, saltar", nota "(Replay disponible desde el menú)".

| Propiedad | Especificación |
|---|---|
| Scrim | Idéntico a pausa (0.72 alpha) |
| Panel | Idéntico estilo a pausa (paperLight, borde primary, marco frame) |
| Título | "¿Seguro?", `text.primary`, BrushFont, 28px, centrado |
| Cuerpo | "Saltarás el tutorial", `text.secondary`, PixelFont, 16px, centrado, máx 2 líneas, 48 chars |
| Nota replay | "(Replay disponible desde el menú)", `text.secondary` 12px, centrado, máx 2 líneas, 52 chars, muted |
| Botón Cancelar | Foco por defecto (safe), `surface.paper`, borde `text.primary`, texto primary, 180×48px |
| Botón Sí, saltar | `surface.paper`, borde `accentDanger` (#D7473F), texto `accentDanger`, 180×48px (acción irreversible, distinguida visualmente) |
| Espaciado | Título 24px inferior; cuerpo 24px inferior; nota 16px inferior; gap botones 16px; padding 32px |
| Estados | Cancelar: Default/Hover/Pressed/Focused (initial)<br>Sí saltar: Default/Hover (borde `accentDanger` más intenso)/Pressed (fondo `accentDanger`, texto paper)/Focused |
| Animación entrada | Idéntica a pausa; reduced-motion: instantáneo |
| Dismissal | "Cancelar" o Esc/B: cancela modal, resume gameplay (no abre pausa). "Sí, saltar": confirma, emite evento, transición |

### 4.3 Prioridad modales (Zona 4)

- Solo un modal ocupa Zona 4 a la vez.
- Si skip modal abierto y se presiona back/Esc: cancela skip modal (vuelve a gameplay), NO abre pausa.
- Pausa tiene prioridad sobre gameplay; skip modal tiene prioridad sobre pausa si ambos se disparan (skip gana porque fue acción explícita del jugador).

---

Fin de PART 2. Continúa en PART 3: Diseños de todos los estados del onboarding y variantes móviles/escritorio.