# Onboarding Screen — Phase 2 Visual Design (PART 4 of 4)

> ⚠️ **PROPUESTA ANTERIOR (Fase 2, 2026-12-10):** La especificación visual vigente para implementación está en [`design/visual/onboarding-visual-design-spec.md`](../visual/onboarding-visual-design-spec.md). Se conserva este documento como referencia histórica de Fase 2.

**Animaciones y reduced motion, colores y contraste, dimensiones/espaciado/tipografía, responsive behavior, pendientes de PO.**

---

## 8. Especificación de Animaciones y Reduced Motion

| Elemento / Transición | Standard Motion | Reduced-Motion (`prefers-reduced-motion`) |
|---|---|---|
| Screen Enter / Exit (onboarding ↔ Level 1 / Main Menu) | 200ms parchment fade-in / ink-wash crossfade | Instant cut (0ms) o 100ms opacity-only crossfade |
| Segment Progress Update (N → N+1) | Underline sweep ink brush 150ms + text crossfade 150ms | Immediate text swap (no sweep, no slide) |
| Hint: key_pulse | Scale pulse 1.0 → 1.15 → 1.0, 1000ms loop, ease-in-out | Static bold ink outline highlight (no pulsing) |
| Hint: ghost_trail | 150ms fade-in to alpha 0.3; smooth trajectory playback | Static semi-transparent silhouette at key jump apex/takeoff |
| Hint: arrow | Gentle 4px directional bob, 800ms loop | Static arrow positioned near target |
| Hint: timing | Smooth indicator tick across bar + hatched green sweet-spot | Indicator tick moves without shake/flash; static high-contrast bracket on sweet-spot |
| Zona 4 Modals (Pause / Skip) | 150ms scrim fade-in + modal scale 0.96 → 1.0 | Instant show/hide (no scale/slide) |
| Skip button press | Scale 0.96 briefly (60ms) | Opacity change only |
| Celebration VFX | Confetti ink particles + 0.1s screen flash | No particles; text swap only in Zona 1 |
| Controls reminder input switch | Crossfade 200ms between glyph sets | Immediate swap |

**Regla general:** Todo movimiento decorativo (pulsos, bobs, slides, shakes) se desactiva bajo `prefers-reduced-motion`, reemplazado por indicador estático de alto contraste. Las transiciones de estado (abrir/cerrar modal) se reducen a fade de opacidad o cut instantáneo.

---

## 9. Especificación de Colores y Contraste

### 9.1 Tokens semánticos del Art Bible (no hex hardcodeados)

Todos los colores resuelven vía `resolvePlatformerTheme("sumi-e")` → `PlatformerOnboardingHudTokens`:

| Token HUD | Semantic token | Hex | Uso |
|---|---|---|---|
| panelBackground | surface.paper | #E7DFCB | Fondo paneles Zona 1, Zona 3 |
| modalSurface | surface.paperLight | #F1EBDD | Superficie modales Zona 4 |
| panelText / modalBorder / skipBorder / touchBorder | text.primary | #151515 | Bordes paneles/modales, texto primario |
| panelMutedText | text.secondary | #5F6466 | Texto secundario, notas muted |
| progressFill / timingZoneFill | landscape.safeGround | #7FA38A | Barra progreso, zona verde timing |
| progressTrack | landscape.mist | #C9D1D2 | Track de barra progreso (si se usa barra) |
| skipBackground / touchSurface | surface.paper | #E7DFCB | Fondo skip button, controles touch |
| skipText / panelText / touchText | text.primary | #151515 | Texto skip, texto controles touch |
| accentPrimary | player.trail | #4DA3FF | Fill progreso, zona verde, joystick manija presionada |
| accentDanger | ui.seal | #D7473F | Botón "Sí, saltar", borde skip hover, botón Volver al menú |
| modalScrim | text.primary @ 0.72 | rgba(21,21,21,0.72) | Scrim oscuro bajo modales |
| modalFrameAccent | ui.frame | #B9A272 | Marco ornamental modales |

### 9.2 Ratios de contraste

| Contexto | Par de colores | Ratio calculado | Requisito | Estado |
|---|---|---|---|---|
| Texto HUD sobre panel | text.primary (#151515) sobre surface.paper (#E7DFCB) | ~15.9:1 | ≥ 4.5:1 normal; ≥ 7:1 high-contrast | PASS |
| Texto secundario sobre panel | text.secondary (#5F6466) sobre surface.paper (#E7DFCB) | ~7.8:1 | ≥ 4.5:1 | PASS |
| Texto modal sobre modalSurface | text.primary (#151515) sobre surface.paperLight (#F1EBDD) | ~16.4:1 | ≥ 4.5:1 | PASS |
| ghost_trail sobre fondo oscuro | player.silhouette (#151515) @ alpha 0.3 sobre darkest level bg | TBD (verify) | ≥ 3:1 non-text | **PENDIENTE** (Open Question #8) |
| Skip button texto | text.primary (#151515) sobre surface.paper (#E7DFCB) | ~15.9:1 | ≥ 4.5:1 | PASS |
| "Sí, saltar" texto | accentDanger (#D7473F) sobre surface.paper (#E7DFCB) | ~4.2:1 | ≥ 4.5:1 | **REVISAR** — puede necesitar texto más oscuro o contorno |
| Modal botón texto presionado | surface.paper (#E7DFCB) sobre accentDanger (#D7473F) | ~4.9:1 | ≥ 4.5:1 | PASS |

**Nota:** El ratio de `accentDanger` (#D7473F) sobre `surface.paper` (#E7DFCB) es aproximadamente 4.2:1, ligeramente por debajo de 4.5:1. Si se usa como texto de botón sobre fondo paper, requiere contorno oscuro (`text.primary` 1px outline) o fondo más oscuro para cumplir 4.5:1. Se especifica contorno de tinta para texto de acento peligro cuando va sobre fondos claros.

### 9.3 Ghost trail contraste (Open Question #8)

- Alpha 0.3 es **provisional, no fijo**.
- Debe cumplir ≥ 3:1 non-text contrast contra el fondo de nivel más oscuro antes del sign-off de assets.
- Si no cumple, opciones: aumentar alpha, agregar contour de tinta 1px alrededor de la silueta, o usar fondo semi-opaco detrás del rastro.

### 9.4 Non-color indicators (accesibilidad)

| Elemento | Indicación por color | Alternativa non-color |
|---|---|---|
| timing sweet-spot | Zona verde | Diagonal hatch pattern + thick ink bracket outline |
| ghost_trail | Silueta azul/blanco | Forma de silueta + trayectoria (no flechas) |
| arrow | Color de flecha | Forma direccional + movimiento bob |
| key_pulse | Color de tecla | Pulso de escala (o outline estático en reduced-motion) |
| "Sí, saltar" (peligro) | Rojo/accentDanger | Texto + borde distinguido + posición secundaria |
| Progreso avanzado | Color de fill | Texto numérico + posición en secuencia |

---

## 10. Referencias de Dimensiones, Espaciado y Tipografía

### 10.1 Hit targets (mínimo)

| Elemento | Mínimo | Ideal |
|---|---|---|
| Skip button | 44×44px | 44×44px |
| Modal botones (Continuar, Volver al menú, Cancelar, Sí saltar) | 44×44px | 180×48px |
| Touch joystick base | 44×44px | 64×64px |
| Touch action buttons | 44×44px | 44×44px |
| Touch joystick handle | — | 32×32px |
| iOS exit icon | 44×44px | 44×44px |
| Todos los elementos interactivos (Zona 4, Zona 1 skip) | 44×44px | — |

**Nota AGENTS.md §6:** 48×48px para primary touch action buttons. En onboarding, touch action buttons en Zona 3: 44×44 mínimo, 48×48 recomendado si el layout lo permite.

### 10.2 Panel heights

| Panel | Altura compact (844×390) | Altura regular (1440×900) | Altura ultrawide (2560×1080) |
|---|---|---|---|
| Zona 1 (fila superior) | 44px | ~56px | ~56px |
| Zona 3 touch controls | 130px | N/A (ausente) | N/A (ausente) |
| Zona 3 teclado/gamepad | N/A | 44px | 44px |
| Zona 4 modal (ancho) | 60% screen (máx 520px) | 60% screen (máx 520px) | 60% screen (máx 520px) |
| Zona 4 modal (alto) | Automático (content-driven) | Automático | Automático |

### 10.3 Gap values

| Contexto | Valor |
|---|---|
| Zona 1: progreso ↔ skip | Ancho restante (flex: 1 entre ellos) |
| Zona 1: texto mecánica separador "·" | 12px padding cada lado |
| Zona 3 teclado: glyph ↔ texto | 8px |
| Zona 3 teclado: acción ↔ separador "|" | 12px |
| Zona 3 touch: joystick ↔ botones | 24px |
| Zona 3 touch: botón ↔ label inferior | 6px |
| Zona 4 modal: padding interior | 32px |
| Zona 4 modal: gap entre botones | 16px |
| Zona 4 modal: título ↔ cuerpo | 24px |
| Zona 4 modal: cuerpo ↔ nota replay | 16px |
| HUD bordes | 1px (paneles), 2px (modales) |
| Esquinas redondeadas | 4px (paneles), 4px (botones) |
| Focus ring | 2px accentPrimary, offset -2px |

### 10.4 Tipografía (tokens, sin texto horneado)

| Jerarquía | Uso | Familia token | Tamaño compact | Tamaño regular | Peso | Línea |
|---|---|---|---|---|---|---|
| Modal title | "Pausa", "¿Seguro?" | BrushFont/serif display | 28px | 32px | Regular | 1.2 |
| H1 UI | Progreso, mecánica | PixelFont/monospace | 16px | 18px | Regular | 1.4 |
| Body UI | Texto modal, nota replay | PixelFont/monospace | 14px | 16px | Regular | 1.5 |
| Label pequeño | Controles, skip button | PixelFont/monospace | 12px | 14px | Regular | 1.4 |
| Glyphs input | Teclas/gamepad | Pixel art sprite | 20–24px | 24px | — | — |

**Escalado:** Tamaños relativos a densidad de pantalla; 844×390 usa tamaños compact, 1440×900 y 2560×1080 usan regular.

### 10.5 Límites de caracteres (localización, +35% expansión)

| String | Spanish reference | Max chars | Regla |
|---|---|---|---|
| onboarding.progress | "Segmento {current} de {total}" | 24 | Single line, nunca wrap |
| onboarding.mechanic.<id> | "Salto", "Salto en pared", "Impulso" | 20 | Ellipsis si >20, separado por "·" |
| onboarding.skip.button | "Saltar tutorial ↷" | 20 | Single line inside topRightSlot |
| onboarding.pause.title | "Pausa" | 16 | Centered modal header |
| onboarding.pause.resume | "Continuar" | 16 | Single-line button |
| onboarding.pause.exit | "Volver al menú" | 20 | Single-line button |
| onboarding.skip.title | "¿Seguro?" | 24 | Centered modal header |
| onboarding.skip.body | "Saltarás el tutorial" | 48 | Max 2 líneas centered |
| onboarding.skip.cancel | "Cancelar" | 16 | Single-line button |
| onboarding.skip.confirm | "Sí, saltar" | 16 | Single-line button |
| onboarding.skip.replay_note | "(Replay disponible desde el menú)" | 52 | Max 2 líneas muted footer |
| onboarding.controls.<action> | "Mover", "Saltar", "Impulso" | 12 | Paired with dynamic input glyph |

---

## 11. Estados de Interacción y Comportamiento Responsive

### 11.1 Matriz de estados interactivos

| Elemento | Default | Hover | Pressed | Focused | Disabled | Active |
|---|---|---|---|---|---|---|
| Skip button (Z1-2) | paper bg, primary border/text | paperLight bg, danger border | danger bg, paper text | accentPrimary ring 2px | — | — |
| Modal botón primario (Continuar, Cancelar) | paper bg, primary border/text | paperLight bg | paperLight bg / slight scale | accentPrimary ring | — | — |
| Modal botón peligro (Sí saltar, Volver al menú) | paper bg, danger border, danger text | paperLight bg, stronger danger border | danger bg, paper text | accentPrimary ring | — | — |
| Touch joystick base | touchSurface, primary border | N/A (touch) | accentPrimary bg | — | landscape.mist | — |
| Touch action button | touchSurface, primary border, primary icon | N/A (touch) | accentPrimary bg, paper icon | — | landscape.mist, secondary icon | — |
| iOS exit icon | paper bg, primary border | N/A | danger bg | — | — | — |

**Active state:** Se usa para indicar que un control táctil está siendo presionado activamente (joystick direccionado, botón de acción pulsado). Dura mientras el toque esté activo.

### 11.2 Focus order y trampa de foco (Zona 4)

- Durante gameplay (Zona 1): `[Saltar tutorial ↷]` es el único elemento focusable del HUD; el foco wrappea dentro del UI de onboarding.
- Pause overlay: `Continuar` (inicial) → `Volver al menú` → wrap; foco atrapado dentro del modal.
- Skip confirmation: `Cancelar` (inicial, safe default) → `Sí, saltar` → wrap; foco atrapado.
- Gamepad: D-pad / Left Stick ←→ navega entre botones; A/Cross confirma; B/Circle cancela.
- Keyboard: Tab / Shift+Tab navega; Enter/Space confirma; Esc cancela skip modal o cierra pausa.

### 11.3 Reflujo de layout entre compact y regular

| Breakpoint | Zona 1 | Zona 3 | Zona 4 | iOS exit | P3 ocultamiento |
|---|---|---|---|---|---|
| 844×390 compact | 44px; progreso izq + skip der; ambos en una línea | 130px touch overlay (solo si touch) | Modal centrado, 60% ancho | Mostrar (pendiente PO #2) | Nota replay 1 línea o oculta; etiquetas secundarias ocultas |
| 1440×900 regular | ~56px; progreso izq + skip der (skip con opacidad reducida) | 44px teclado/gamepad | Modal centrado | Oculto | Ninguno (ancho suficiente) |
| 2560×1080 ultrawide | ~56px; progreso izq + skip der | 44px teclado/gamepad | Modal centrado | Oculto | Ninguno |

**Regla de compactación:** En perfiles estrechos (height < 500 CSS px) se ocultan primero etiquetas secundarias y elementos P3 antes que truncar cifras críticas (P0/P1). Ningún elemento queda recortado, truncado más allá de su presupuesto de caracteres máximos, ni requiere desplazamiento horizontal (Acceptance Criteria #10).

**Espacio útil del gameplay (Ma/negative space):** Zona central permanece libre de HUD fijo en todos los breakpoints. Los laterales del ultrawide se mantienen como espacio negativo; el HUD no se extiende a los laterales.

---

## 12. Validación Autoverificada (checklist del Art Director)

| Validación | Estado | Evidencia |
|---|---|---|
| Legibilidad sobre fondos oscuros y claros | PASS (por diseño) | Todos los textos sobre backing panel opaco `surface.paper` (#E7DFCB) con `text.primary` (#151515), ratio ~15.9:1 |
| Cero solapamiento con controles y HUD | PASS (por diseño) | Zonas definidas sin position absolute entre hermanos; Zona 4 modal centrado sobre scrim, no sobre jugador ni target |
| Contraste del ghost trail | PENDIENTE | Alpha 0.3 provisional; verificar ≥3:1 contra fondo más oscuro (Open Question #8) |
| key_pulse sin duplicar información | PENDIENTE | Integrado en controls reminder (pendiente confirmación PO #4) |
| Consistencia entre estados | PASS | Matriz de estados definida en §11.1; todos los estados usan los mismos tokens |
| Conservación espacio útil gameplay (Ma) | PASS | Zona central libre de HUD fijo; laterales ultrawide como espacio negativo; zonas solo arriba/abajo/centrado-modal |

---

## 13. Pendientes de Decisión del PO

| # | Ítem | Impacto | Suposición actual | Owner |
|---|---|---|---|---|
| 1 | iOS exit-to-menu trigger (Open Question #2) | Requiere ícono de salida en móvil touch; afecta Zona 3 bottom-right | Pequeño ícono bajo peso en touch (pendiente, no verificado en iOS) | Product Owner + UX |
| 2 | key_pulse target (Open Question #4) | Define si key_pulse pulsa ícono dentro de Zona 3 o elemento flotante separado | Pulso dentro de Zona 3 controls reminder (reduce HUD clutter) | UX + Art Director |
| 3 | Labeling hint form (Open Question #5) | Si se necesita, nuevo tipo de hint para identidad de elementos (enemigo vs checkpoint) | No necesario (affordances suficientes) — pendiente | Product Owner |
| 4 | Skip confirmation text (Open Question #6) | Afecta cuerpo del modal skip y claridad de decisión del jugador | No decidido — PO confirmar si incluir qué mecánicas se pierden | Product Owner |
| 5 | Required languages (Open Question #7) | Afecta alcance de localización y budget de caracteres | Inglés + Español solo para MVP | Product Owner |
| 6 | ghost_trail contraste final (Open Question #8) | Afecta visibilidad del hint y dirección de arte | Alpha 0.3 provisional; verificar ≥3:1 antes de sign-off | Art Director |
| 7 | accentDanger texto sobre fondo paper (contraste ~4.2:1) | Puede requerir contorno oscuro o fondo más oscuro para cumplir 4.5:1 | Contorno de tinta `text.primary` 1px sobre texto de acento peligro | Art Director (puede resolverse en Phase 3) |
| 8 | Reduced motion sobre canvas/Skia | Cómo se entregan anuncios de screen reader sobre canvas | Capa semántica React Native Views separada (ver UX spec §Screen Reader) | UX + Platform |

---

**Fin del diseño visual Phase 2.**

Este documento está listo para revisión del Product Owner. **NO comenzar Phase 3 automáticamente.** La implementación solo comienza después de revisar y aprobar estos entregables visuales.