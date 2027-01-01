# Onboarding Screen — Phase 2 Visual Design (PART 1 of 4)

> ⚠️ **PROPUESTA ANTERIOR (Fase 2, 2026-12-10):** La especificación visual vigente para implementación está en [`design/visual/onboarding-visual-design-spec.md`](../visual/onboarding-visual-design-spec.md). Se conserva este documento como referencia histórica de Fase 2.

**Document status:** Design proposal for PO review — Phase 2 (Visual Design) only. No implementation.
**Art Director:** Subagent
**Date:** 2026-12-10
**Scope:** Platformer onboarding screen (visual design only, per `/team-ui` Phase 2 constraints)

---

## 0. Source Synthesis & Constraints Honored

Source documents read and synthesized:
- `design/ux/onboarding.md` — Approved UX spec (source of truth for zones, states, interaction map, accessibility, events)
- `design/gdd/onboarding-system.md` — GDD (10 segments, mechanics, hints, skip flow)
- `design/ux/hud.md` — HUD design (layout zones, visual budget, platform adaptations)
- `design/art/art-bible.md` — Canonical Art Bible v1.0.0 (Sumi-e + arcade pixel art)

**Phase 2 constraints confirmed:**
1. No modification of approved UX requirements without documentation/justification — NONE made.
2. No component implementation or logic — this document is visual specification only.
3. No premature shared abstractions between games — platformer-only theme mod under `src/games/platformer/mods/sumi-e/`.
4. Field of play remains the visual priority — Ma/negative space preserved; HUD never covers player or teaching target.
5. Landscape layout variants respected — 844×390 (compact), 1440×900 (regular), 2560×1080 (ultrawide).
6. Renderer Skia + semantic accessibility via React Native native Views.

---

## 1. Propuesta de Dirección Artística (con justificación)

### 1.1 Dirección aprobada: Sumi-e Parchment (independiente del `classic`)

La onboarding UI se diseña como un **tema/mod independiente** bajo `src/games/platformer/mods/sumi-e/` implementando `PlatformerThemeModule`, registrado en `src/games/platformer/mods/registry.ts`, resuelto vía `resolvePlatformerTheme(...)`. Esto cumple la regla "Theme & Mod Independence (Non-Negotiable)" de la UX spec §C3 y no toca `classic`.

### 1.2 Justificación alineada al Art Bible

| Pilar del Art Bible | Aplicación en onboarding | Justificación |
|---|---|---|
| **墨 (Sumi)** — trazo de pincel de tinta | Bordes de paneles, marcos modales, outlines de texto, indicador de progreso, pincelada de transición entre segmentos | Proporciona legibilidad sobre fondos variables sin depender solo de color; outline oscuro (#151515) sobre cualquier fondo garantiza contraste 4.5:1+ |
| **余白 (Ma)** — espacio negativo intencional | Zona central del campo de juego permanece libre de HUD fijo; paneles solo en Zona 1 (arriba), Zona 3 (abajo), Zona 4 (modal centrado); progreso compacto sin barra ancha | Conserva el espacio útil del gameplay; el jugador ve siempre el personaje y el obstáculo de enseñanza |
| **素 (Raw Pixel Precision)** — píxeles nítidos | Glyphs de controles (teclas, gamepad), íconos de skip, flechas de hint, controles táctiles renderizados como sprite art nítido (no gradientes borrosos) | Legibilidad a pequeña escala en móvil 844×390; anti-aliasing controlado; sin "blurry soft airbrush" (prohibido §7.2) |
| **動 (Motion as Ink)** — movimiento como tinta | Transiciones de segmento (fade de pincelada), celebración (partículas tipo tinta), ghost_trail (rastro semitransparente), key_pulse (pulso de escala) | VFX orgánicos pero determinísticos; respetan `prefers-reduced-motion` con alternativas estáticas |

### 1.3 Paleta semántica (tokens del Art Bible, no hex hardcodeados)

Todos los colores provienen de `SUMI_E_SEMANTIC_TOKENS` (`src/theme/sumi-e/SumiESemanticTokens.ts`) mapeados a los tokens HUD del `PlatformerOnboardingHudTokens`:

| Rol UI | Token semántico | Hex | Uso en onboarding |
|---|---|---|---|
| Fondo paneles / parche | `surface.paper` | `#E7DFCB` | Fondo de paneles Zona 1, Zona 3, modales Zona 4 |
| Fondo paneles limpio | `surface.paperLight` | `#F1EBDD` | Superficie de modales (modalSurface) |
| Texto primario | `text.primary` | `#151515` | Progreso, mecánica, etiquetas de controles, texto modal, bordes de panel |
| Texto secundario | `text.secondary` | `#5F6466` | Nota de replay, estado muted, leyendas secundarias |
| Borde / frame | `ui.frame` | `#B9A272` | Marco ornamental de paneles y modales |
| Acento primario (player) | `player.trail` | `#4DA3FF` | Fill de barra de progreso, zona verde timing, ghost_trail opcional |
| Acento peligro | `ui.seal` | `#D7473F` | Botón "Sí, saltar" (peligro/confirmación irreversible), borde skip en estado activo |
| Recompensa | `reward.primary` | `#E3A92F` | Celebración de segmento, partículas de éxito |
| Scrim modal | `text.primary` @ 0.72 alpha | rgba(21,21,21,0.72) | Oscurecimiento de fondo bajo modales Zona 4 |
| Superficie táctil | `surface.paper` | `#E7DFCB` | Fondo joystick y botones de acción touch |
| Borde táctil | `text.primary` | `#151515` | Borde joystick y botones de acción touch |
| Texto táctil | `text.primary` | `#151515` | Glyphs y etiquetas de controles touch |

**Justificación de contraste:** `text.primary` (#151515) sobre `surface.paper` (#E7DFCB) tiene ratio ~15.9:1, superando con holgura 4.5:1 (normal) y 7:1 (high-contrast). Todos los textos HUD van sobre backing panel opaco para garantizar legibilidad sobre cualquier fondo de nivel (oscuro o claro), cumpliendo UX spec §Accesibilidad y Art Bible §7.1.

### 1.4 Tipografía (tokens, sin texto horneado en sprites)

Conforme a Art Bible §4.3: "Never bake dynamic UI numbers into sprite sheets."

| Jerarquía | Uso | Familia (placeholder de token) | Tamaño | Peso | Línea |
|---|---|---|---|---|---|
| Display (modal title) | "Pausa", "¿Seguro?" | BrushFont / serif display | 28–32px | Regular | 1.2 |
| H1 UI (progreso, mecánica) | "Segmento 4 de 10 · Salto" | PixelFont / monospace | 16–18px | Regular | 1.4 |
| Body UI (texto modal, nota) | "Saltarás el tutorial" | PixelFont / monospace | 14–16px | Regular | 1.5 |
| Label pequeño (controles, skip) | "Mover", "Saltar", "Saltar tutorial ↷" | PixelFont / monospace | 12–14px | Regular | 1.4 |
| Glyphs de input (teclado/gamepad/touch) | "← →", "A", joystick | Pixel art sprite | 20–24px | — | — |

Todos los tamaños escalan con densidad de pantalla (rem/em relativos al token base) para cubrir 844×390 hasta 2560×1080 sin recorte.

---

## 2. Inventario de Componentes Visuales

Lista completa de componentes visuales del onboarding, por zona:

### Zona 1 (fila superior)
| # | Componente | Interactivo | Descripción visual |
|---|---|---|---|
| Z1-1 | Progress indicator (texto + label) | No | "Segmento X de 10 · <Mecánica>" bajo backing panel, bajo peso visual |
| Z1-2 | Skip button ("Saltar tutorial ↷") | Sí | Botón 44×44 mínimo, bajo peso visual, topRightSlot exclusivo, abre modal de confirmación |

### Zona 3 (banda inferior)
| # | Componente | Interactivo | Descripción visual |
|---|---|---|---|
| Z3-1 | Controls reminder (teclado) | No (display) | Mini-panel con glyphs de teclado: "← → Mover | ↑ Saltar" |
| Z3-2 | Controls reminder (gamepad) | No (display) | Mini-panel con glyphs de gamepad: "←→ Mover | A Saltar" |
| Z3-3 | Controls reminder (touch) | Sí (controles táctiles) | Virtual joystick (izq) + botones de acción (der), solo inputs activos del segmento |
| Z3-4 | iOS exit icon | Sí (touch solo, pendiente PO) | Ícono bajo peso para "Volver al menú" en iOS, overlay bottom-right cerca de Zona 3 |

### Zona 4 (MODAL_OVERLAY)
| # | Componente | Interactivo | Descripción visual |
|---|---|---|---|
| Z4-1 | Pause modal | Sí | "Pausa" + "Continuar" (foco por defecto) + "Volver al menú", scrim oscuro |
| Z4-2 | Skip confirmation modal | Sí | "¿Seguro?" + "Saltarás el tutorial" + "Cancelar" (foco por defecto) + "Sí, saltar" + nota replay |

### Hints (capa world-anchored, debajo de Zona 4)
| # | Componente | Interactivo | Descripción visual |
|---|---|---|---|
| H-1 | ghost_trail hint | No | Silueta semitransparente del jugador (alpha 0.3 provisional), trayectoria ideal, sin flechas |
| H-2 | key_pulse hint | No | Ícono de tecla/botón con pulso de escala 1.0→1.15→1.0 (1s loop) — integrado en controls reminder (pendiente confirmación PO #4) |
| H-3 | arrow hint | No | Flecha direccional apuntando a objetivo, bob suavemente |
| H-4 | timing hint | No | Barra de timing con zona verde (hatch + outline para no depender de color) |

### VFX
| # | Componente | Descripción visual |
|---|---|---|
| V-1 | Celebration VFX | Confetti tipo tinta (partículas verdes/doradas) + flash sutil 0.1s al completar segmento |
| V-2 | Segment transition | Fade suave 0.2s entre segmentos, sin loading screen |

### Semantic accessibility layer (React Native Views, no mutan estado)
| # | Componente | Descripción |
|---|---|---|
| A-1 | Accessible progress label | Segmento actual y total (announcement at segment transition) |
| A-2 | Accessible controls reminder | Inputs activos del segmento actual |
| A-3 | Accessible hint announcement | Hint announcido una vez al aparecer |
| A-4 | Accessible skip/pause controls | Labels y roles para skip, continuar, volver al menú |

---

Fin de PART 1. Continúa en PART 2: Especificación visual de cada componente (estados, dimensiones, colores, tipografía, espaciado).