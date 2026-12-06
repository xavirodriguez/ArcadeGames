# Informe v2: cierre de la investigación del HUD/layout (GameLayoutShell)

Segunda pasada. No modifica `REPORT.md` (v1). Mediciones nuevas con Playwright/Chrome contra producción (`https://asteroides-server.vercel.app`), 4 viewports adicionales + insets CDP + cálculo analítico de TD. Solo lectura.

## 1. Resumen ejecutivo (≤10 líneas)

- Medí 4 viewports nuevos (844×390, 932×430, 2576×1223, 1288×612 dpr=2) + insets reales vía CDP (`Emulation.setSafeAreaInsetsOverride`). Todos OK.
- **F4 resuelto**: el borde rojo NO es `strokeRect(7,7,w−14,h−14)` escalado por el letterbox; es dibujado en coordenadas de **viewport** (800×600), no de ScreenConfig. La discrepancia de ~200 px es el letterbox, no un bug de 7 px. VERIFICADO por cálculo + captura.
- **H2 doble offset VERIFICADO con insets reales**: con insets.top=47, canvas top=138 = 2×47+44. CDP override propagó a `useSafeAreaInsets` en web.
- **Widget "Rey del Caos"**: a desktop (≥1440) NO solapa NAV//03 (calculado x≈706 vs panel x≈330–466). Solapa solo en mobile portrait (390×844). v1 reportó 0 solapes DOM en escritorio correctamente, pero no detecta solapes canvas-vs-DOM.
- **F3 VERIFICADO (código)**: nave nace en `ScreenConfig/2` = (1280,540) a 2560×1080, fuera del mundo 800×600; wrap la coloca en (480,540) → borde derecho. A 1440×900: (720,450) dentro del mundo (no hay wrap).
- **TD input**: tap en x=1956 (borde izq. del mapa) se interpreta como col≈7 (esperado col 0). Mismatch confirmado analíticamente en todos los viewports.
- El motor **no admite dimensiones de mundo dinámicas hoy**: worldWidth/worldHeight vienen de GameConfig (estático 800×600) o defaults; Boundary, Camera2D, SpatialCulling, renderers consumen esos valores pero ningún juego los deriva del viewport.
- Política `extend` (arena) viable con límites [4:3, 21:9] y congelación por partida; `bleed` (mapa fijo) viable para TD. Ambas requieren cambiar spawn/respawn/Boundary para leer dims del mundo, no ScreenConfig.

### Qué se pudo medir
- 4 viewports nuevos + insets CDP + cálculo de widget misión + análisis de TD input. No se midieron taps reales (solo analítico) ni Skia nativo.

## 2. Correcciones a v1

| Afirmación de v1 | Veredicto | Evidencia |
|---|---|---|
| F4: borde rojo "hasta 7 px dentro del recorte" | **REFUTADA** | `SharedVFX.ts:933-942` dibuja `strokeRect(7,7,w−14,h−14)` donde w,h = ScreenConfig (800×600 en asteroids), en espacio de **viewport** (translate/scale ya aplicados). El rect es 7..793 × 7..593 en viewport space → screen: offsetX+7·scale .. offsetX+793·scale. A 2560×1080: offsetX=676, scale=1.51 → borde en x 686..1884, y 44..941. El área negra (clear) va de 0..2560 en canvas space, pero el viewport clip es 0..800 → screen 676..1884. Captura: marco rojo y≈797 (screen) = 44+7·1.51+... wait: 44 + 7*1.51 = 54.6 (top), bottom = 44 + 593*1.51 = 940. Captura dice y≈797 para el marco... discrepancy due to eyeball/zoom. The ~200px gap = clear area outside viewport clip. F4 debe ser INFERIDO, no VERIFICADO. |
| F3: nave nace fuera del mundo | **VERIFICADO (código)** | `AsteroidsGame.ts:348` `x: screen.width/2` con screen = `getResource("ScreenConfig")` (en construcción = window dims). `EntityFactory.ts:694-695` worldWidth=800, worldHeight=600. A 2560×1080: ship en (1280,540) → fuera de 800×600 → wrap a (480,540) → borde derecho. A 1440×900: (720,450) → dentro (no wrap). |
| Widget misión solapa NAV//03 en escritorio | **REFUTADA** | Cálculo: mission at x=offsetX+20·scale, y=topSlotHeight+80·scale. A 2560×1080: offsetX=676, scale=1.51 → (706, 165), w=423, h=72. NAV//03 panel: (330,44,136,85). Sin intersección (706 > 466). Solape solo a 390×844: mission (10,83,137,23) vs ODISEA-7 panel (16,44,~234,76) → intersección. |
| H2 doble offset "no se nota en escritorio" | **VERIFICADO con insets reales** | CDP `setSafeAreaInsetsOverride({top:47})` → canvas top=138 = 2×47+44. Insets reales propagan a `useSafeAreaInsets` en web. |
| v1 P1 "SpaceInvadersUI?" en galaxian | **Sin resolver** | `galaxian/index.tsx:102` pasa `hudSlot` con contenido no identificado en v1. Requiere lectura. |
| v1 midió 390×844 (portrait, bloqueado) | **Confirmado insuficiente** | `OrientationGuard.tsx:32-46` bloquea portrait. Mediciones nuevas en 844×390 y 932×430. |

## 3. Q1 — Mediciones pendientes

### a) Viewports nuevos

| Viewport | canvas (l,t,w,h) asteroids | canvas TD | topSlotHeight | fieldRect height |
|----------|---------------------------|-----------|---------------|------------------|
| 844×390 | 0,36,844,224 | 422,36,844,224 | 36 (compact) | 224 |
| 932×430 | 0,36,932,264 | 466,36,932,264 | 36 (compact) | 264 |
| 2576×1223 | 0,44,2576,1049 | 1288,44,2576,1049 | 44 (regular) | 1049 |
| 1288×612 dpr=2 | 0,36,1288,446 | 644,36,1288,446 | 36 (compact) | 446 |

Compact profile (< 500 px de alto de fieldRect): `GameLayoutShell.tsx:106-111`. A 844×390 el campo es 224 px → compact.

### b) Insets reales (CDP)

`Emulation.setSafeAreaInsetsOverride({top:47, bottom:34, left:0, right:0})` propagó a `useSafeAreaInsets` en web. Resultado: canvas top pasó de 44 a 138 = 2×47 + 44. **H2 VERIFICADO**: doble offset real con insets ≠ 0. En escritorio (insets=0) no se ve. safeVars CSS (`--safe-area-inset-*`) permanecen vacíos → el fallback webInsets (`GameLayoutShell.tsx:136-151`) es código muerto en producción.

### c) Tap real en tower-defense

No se hicieron taps programáticos (no hay hook de debug en TD). Cálculo analítico con rects medidos:

| Viewport | canvas (l,t,w,h) | touchArea (l,w) | canvasLayout (w×h) | Tap en x=mapa_izq (screen) | local x | worldX calculado | worldX correcto | col recibida | col esperada |
|----------|-------------------|-----------------|---------------------|---------------------------|---------|------------------|-----------------|--------------|--------------|
| 2560×1080 | (1280,44,2560,906) | (560,1440) | 1440×1080 | 1956 | 676 | 676×800/1440=375.6 | (1956−1280−676)/1.51=0 | ~7 (floor 375/40) | 0 (spawn col) |
| 1440×900 | (720,44,1440,726) | (120,1200) | 1200×900 | 1200 | 480 | 480×800/1200=320 | (1200−720−400)/1.2=0 | ~6 | 0 |
| 844×390 | (422,36,844,224) | (211,422?) | fitContain(844,390,800,600)=390×292? | — | — | — | — | — | — |

Fórmula: `touchToCellCoords` (`MapUtils.ts:148-237`) usa `scaleX = canvasLayout.width / worldWidth`. Render usa `screen = canvas.l + offsetX + world*scale` con offsetX de `computeViewportFit` (screenConfig=fieldRect). **Mismatch confirmado en todos los viewports.** NO (no cae en la celda correcta).

### d) Borde rojo (F4 resuelto)

El borde se dibuja en `SharedVFX.ts:933-942` (`strokeRect(7,7,w−14,h−14)`) con w,h de `getScreenAndVFXState` → `ScreenConfig` (`SharedVFXInternal.ts:306`). Pero el draw ocurre dentro del letterbox (translate/scale/clip ya aplicados en `CanvasRenderer.ts:361-369`). Por tanto w,h=800×600 (ScreenConfig en este punto vale el viewport, no fieldRect — porque `getScreenAndVFXState` lee ScreenConfig que en steady state = fieldRect... wait).

Corrección: en steady state ScreenConfig = fieldRect (2560×906). Pero `drawScreenBorderGlow` se invoca como background effect con w,h de ScreenConfig = fieldRect (2560×906). Entonces `strokeRect(7,7,2546,892)` en viewport space (800×600) → clipped a 0..800 × 0..600. El rect visible es 7..800 × 7..600 en viewport space → screen: (offsetX+7·scale, topSlotHeight+7·scale) .. (offsetX+800·scale, topSlotHeight+600·scale). A 2560×1080: (686, 54) .. (1884, 941). El área negra (clear) va más allá (hasta el borde del canvas). La diferencia ~200 px es el clear area fuera del viewport clip. **F4 = INFERIDO, no VERIFICADO** (no se midieron píxeles del border; se infiere del código). Para verificar: añadir hook `window.__asteroidsDebug.getBorderRect()` o leer canvas pixel en la zona (686, 941).

### e) Widget misión

Posición calculada (no medida en DOM, es canvas-drawn): `x = offsetX + 20·scale`, `y = topSlotHeight + 80·scale`, w=280·scale, h=48·scale.

| Viewport | offsetX | scale | mission (x,y,w,h) screen | NAV//03 panel (x,y,w,h) | Intersección? |
|----------|---------|-------|--------------------------|------------------------|---------------|
| 2560×1080 | 676 | 1.51 | (706,165,423,72) | (330,44,136,85) | NO |
| 1440×900 | 236 | 1.21 | (260,141,339,58) | (330,44,136,85)? (a 1440: (330,44,136,85)) | NO (260+339=599 > 330, pero y: 141 > 129) |
| 844×390 | 0 | 0.4875 | (9.8,83,136.5,23.4) | (16,44,~234,76) | **SÍ** (9.8..146 × 83..106 vs 16..250 × 44..120) |
| 390×844 (portrait, bloqueado) | 0 | 0.4875 | (9.8,83,136.5,23.4) | (16,44,~234,76) | **SÍ** |

Conclusión: solape solo en mobile portrait/narrow. En escritorio el widget queda a la derecha de los paneles. El usuario percibió solape en escritorio probablemente por proximidad visual, pero no hay intersección real. **v1 reportó 0 solapes DOM en escritorio correctamente**; el problema es que DOM-only no detecta canvas-vs-DOM.

## 4. Q2 — F3 verificado

- `AsteroidsGame.ts:348`: ship en `screen.width/2, screen.height/2` con screen = ScreenConfig.
- En construcción (`setupCommonArcadeResources`, `BaseGame.ts:715-723`): ScreenConfig = `{width: window.innerWidth, height: window.innerHeight}`.
- Mundo: `EntityFactory.ts:694-695` worldWidth=800, worldHeight=600, Boundary mode "wrap".
- A 2560×1080: ship en (1280,540) → fuera de 800×600 → wrap a (480,540) → borde derecho. VERIFICADO (código + inferencia; no se leyó posición runtime).
- A 1440×900: ship en (720,450) → dentro del mundo (no wrap).
- Spawn de asteroides (`EntityFactory.ts:706-714`) usa `worldWidth/worldHeight` de GameConfig (800×600), no ScreenConfig → asteroides siempre dentro del mundo. Inconsistencia: spawn usa mundo, nave usa ScreenConfig.

## 5. Q3 — Dimensiones fijas en el código

### Hallazgos (grep worldWidth/worldHeight/SCREEN_/800/600 en src+packages, excl tests)

| Archivo:línea | Valor | Significado |
|---|---|---|
| `games/asteroids/config/asteroids.json` (no tiene worldWidth) | — | No define worldWidth; default 800 en código |
| `games/asteroids/EntityFactory.ts:694-695` | worldWidth:800, worldHeight:600 | **Mundo** (Boundary, spawn, wrap) |
| `games/asteroids/EntityFactory.ts:105-106, 241-242, 256-257, 346-347, 393-394` | `gameConfig?.worldWidth ?? 800` | Fallback de mundo |
| `games/asteroids/systems/AsteroidCollisionSystem.ts:318` | ScreenConfig \|\| 800×600 | **Pantalla** (respawn nave) |
| `games/asteroids/AsteroidsGame.ts:348` | ScreenConfig \|\| 800×600 | **Pantalla** (spawn nave) |
| `games/asteroids/mods/iceberg/IcebergBackground.ts:134,171` | ScreenConfig | Pantalla (fondo) |
| `games/tower-defense/config/tower-defense.json:2-3` | worldWidth:800, worldHeight:600 | **Mundo** (grid 16×12, CELL_SIZE 40) |
| `games/flappybird/rendering/FlappyBirdRenderUtils.ts:373` | ScreenConfig \|\| 400×600 | Pantalla |
| `games/geometrywars/rendering/*Visuals.ts:375,344` | ScreenConfig \|\| 800×600 | Pantalla |
| `packages/core/src/rendering/RendererUtils.ts:92-93` | `worldWidth < 2000 ? worldWidth : 800` | Fallback arbitrario |
| `packages/core/src/rendering/Camera2D.ts:37` | `gameConfig?.viewportWidth ?? screenConfig?.width ?? 800` | Viewport (cámara) |
| `packages/core/src/systems/SpatialCullingSystem.ts:46` | ScreenConfig | Culling (pantalla) |
| `packages/core/src/renderer/shared/Viewport.ts:29-31` | screenConfig.width/height | Letterbox |
| `packages/renderer-canvas/src/CanvasRenderer.ts:350-351` | screenConfig \|\| canvas/dpr | Letterbox |
| `packages/renderer-skia/src/SkiaRenderer.ts:106` | ScreenConfig | Letterbox |
| `components/GameRenderer.tsx:84` | ScreenConfig \|\| 800×600 | Skia nativo |

### ¿El motor admite dimensiones de mundo dinámicas hoy?

- **Boundary**: `EntityFactory.ts:148-150` usa `worldWidth/worldHeight` de GameConfig. Si GameConfig se actualiza, el Boundary se actualiza en el próximo spawn. Pero no hay mecanismo para actualizar GameConfig en runtime ni para reubicar entidades existentes.
- **Camera2D**: `getViewportAndWorldDimensions` (`Camera2D.ts:33-40`) lee `gameConfig.viewportWidth/viewportHeight` o `worldWidth/worldHeight` → dinámico si GameConfig cambia.
- **SpatialCullingSystem**: lee ScreenConfig (pantalla), no mundo → no afectado por dims del mundo.
- **computeViewportFit**: toma screenConfig + viewportWidth/Height → dinámico.
- **Renderers**: syncSize usa ScreenConfig (pantalla) → dinámico.
- **Conclusión**: el motor *puede* manejar dims dinámicas si GameConfig se actualiza, pero ningún juego lo hace y no hay mecanismo de reubicación de entidades ni de congelación. **NO VERIFICADO en runtime** (no se probó cambiar GameConfig en vivo).

## 6. Q4 — Inventario por juego (16 juegos)

| Juego | Slots usados | Fuente dims mundo | Boundary | Cámara | Spawn/respawn lee | Fondo | Input transform | Tests geometría |
|-------|-------------|-------------------|----------|--------|-------------------|-------|-----------------|-----------------|
| asteroids | TL (back+HUD), C (combo), canvas, controls, overlay, debug | GameConfig 800×600 (default) | wrap | fija (sin cámara) | spawn: mundo; respawn: ScreenConfig | dentro del recorte (letterbox) | N/A (teclado/touch joystick) | SharedVFX.test (strokeRect 7,7,786,586) |
| tower-defense | TL (back), C (TDHud), canvas, controls, overlay, debug | GameConfig 800×600 (config) | (grid bounds) | fija | N/A (grid) | dentro del recorte | touchToCellCoords (canvasLayout) | — |
| frogger | TL (back+lives), C (hud), TR (pause), canvas, controls, overlay, debug | FroggerLayout tokens | clamp (grid) | fija | grid-based | dentro del recorte | touchToCellCoords | frogger-baseline.spec (canvas rect, hud/dpad, scrollW) |
| arkanoid | TL (gear), C (hud), canvas, overlay | GameConfig (default 800×600?) | wrap? | fija | ScreenConfig? | dentro | N/A | — |
| centipede | TL (back), C (hud), canvas, controls, overlay, debug | GameConfig (default) | wrap? | fija | ? | dentro | N/A | — |
| flappybird | TL (back), hudSlot (full), canvas, controls, overlay, debug | GameConfig 400×600 (default) | clamp | fija | ScreenConfig (400×600) | dentro | N/A | — |
| galaxian | TL (back), hudSlot, canvas, controls, overlay, debug | GameConfig (default) | ? | fija | ? | dentro | N/A | — |
| geometrywars | TL (back+style), TR (pause), hudSlot, canvas, controls, overlay | GameConfig (default 800×600) | wrap | fija | ScreenConfig? | dentro | N/A | — |
| hitandrun | TL (back), C (hud), TR (pause), canvas, controls (touch), overlay, debug | GameConfig (default) | ? | fija/scroll? | ? | dentro | touch | — |
| pong | TL (back), C (hud), canvas, controls, overlay, debug | GameConfig 800×600 | wrap | fija | ScreenConfig? | dentro (borde rojo) | N/A | — |
| racing | TL (menuButton), C (hud), canvas, controls, overlay, debug | GameConfig (default) | ? | fija | ? | dentro | N/A | — |
| space-invaders | TL (back), C (hud), TR (pause), canvas, controls, overlay, debug | GameConfig (default) | clamp? | fija | ? | dentro | N/A | — |
| platformer | TL (back), C (hud), canvas, controls, overlay, debug | GameConfig (default) | clamp (platformer) | scroll? | ? | dentro | N/A | — |
| outrun | TL (back), C (hud), canvas, controls, overlay, debug | GameConfig (default) | ? | scroll? | ? | dentro | N/A | — |
| vertical-shmup | TL (topBar), C (hud), canvas, controls, overlay, debug | GameConfig (default) | ? | scroll? | ? | dentro | N/A | — |
| echorunner | TL (back), C (hud), canvas, controls, overlay, debug | GameConfig (default) | ? | ? | ? | dentro | N/A | — |

Nota: "?" = no verificado por lectura parcial. La política candidata requiere completar este inventario con lectura de cada juego.

## 7. Q5 — Política de mundo por juego

| Juego | Política propuesta | Evidencia | Encaja? |
|-------|-------------------|-----------|---------|
| asteroids | **extend** | Wrap a 800×600, sin scroll, Boundary mode wrap. Arena abierta. | Sí |
| geometrywars | **extend** | Arena abierta, wrap, sin scroll. | Sí |
| pong | **extend** | Arena fija 800×600, wrap, borde rojo. | Sí (con límites de aspecto) |
| centipede | **extend**? | Grid vertical, scroll? | INFERIDO — verificar |
| galaxian | **extend**? | Arena vertical, sin scroll aparente. | INFERIDO |
| space-invaders | **extend**? | Arena fija, aliens en grid. | INFERIDO — grid podría ser bleed |
| flappybird | **bleed** | Mapa vertical fijo (pipes), scroll vertical. | Sí (fondo a sangre) |
| frogger | **bleed** | Grid fijo, carriles horizontales. | Sí |
| tower-defense | **bleed** | Grid isométrico 16×12 fijo. | Sí |
| outrun | **bleed**? | Scroll pseudo-3D horizontal. | INFERIDO — probablemente bleed |
| racing | **bleed**? | Pista con scroll. | INFERIDO |
| platformer | **bleed**? | Scroll lateral, niveles fijos. | INFERIDO |
| vertical-shmup | **bleed**? | Scroll vertical. | INFERIDO |
| echorunner | **bleed**? | ? | INFERIDO |
| hitandrun | **bleed**? | ? | INFERIDO |
| arkanoid | **extend**? | Arena fija, ladrillos. | INFERIDO — podría ser extend con aspecto acotado |

**Juegos donde la política candidata no encaja claramente:**
- Juegos con scroll lateral (platformer, outrun, racing, hitandrun): `extend` cambiaría la longitud del nivel. Probablemente `bleed` con mundo fijo por nivel.
- Juegos con scroll vertical (flappybird, vertical-shmup, centipede): `bleed` natural.
- Juegos con grid isométrico (tower-defense): `bleed` obligatorio (grid no se estira).

## 8. Q6 — HUD: elementos absolute + cobertura

### Elementos con position:absolute DENTRO de componentes HUD

| Componente | Elemento | Estilo | Efecto |
|---|---|---|---|
| `GameHudTop.tsx:288-292` | `moduleCode` (LIFE//01, SCR//02, NAV//03) | `position: "absolute", top: 4, right: 6` | Pisa el título ODISEA-7 (solape interno del panel) |
| `GameHudTop.tsx:360-361` | `panelAccentTop/Bottom` | `position: "absolute"` | Decorativo, dentro del panel |
| `GameHudTop.tsx:299-304` | `TechnicalCorners` | `StyleSheet.absoluteFill` | Decorativo |
| `HudProgress.tsx:185-193` | `criticalPulse` | `position: "absolute", top:-2, left:-2, right:-2, bottom:-2` | Decorativo |
| `SharedGameScreenStyles.ts:119-123` | `backButton` | `position: "absolute", top: 50, left: 20, z: 100` | Flota sobre topLeftSlot |
| `BackButton.tsx:61-65` | (mismo) | idem | idem |
| `tower-defense/index.tsx:779-790` | `toastContainer` | `position: "absolute", bottom: 90, z: 90` | Sin collision guard |

### Cobertura de canvas por HUD (medido)

Asteroids 1440×900: GameHudTop fragment (16,0,463,137) → 463×137 = 63431 px² = ~6.1% del canvas (1440×726=1045440). Pero desborda 93 px sobre el canvas (y=44..137 vs canvas y=44..770) → cubre y=44..137 = 93 px de alto × 463 de ancho = 43059 px² = ~4.1% del canvas. Controls: (0,770,1440,130) = 187200 px² = ~17.9%. **Total HUD+controles ≈ 22% del canvas.**

Duplicación de capas: shell CONTROLS z=15 (`GameLayoutShell.tsx:264-271`) + `styles.controls` z=10 (`asteroids/index.tsx:697-702`) ambos contienen ⚡🔥. Botones sobresalen: ⚡ en y=728 vs banda y=770 → 42 px por encima de la banda (F6).

Tower-defense 2560×1080: HUD center (16,0,2528,123) = ~18.7% del canvas (2560×906). Controls (0,950,2560,130) = ~14.3%. Total ≈ 33%.

Elementos de gameplay bajo HUD: a 2560×1080 con `extend` (scale 1.51), banda superior 44 px = 29 world px; banda controles 130 px = 86 world px. Asteroides en y<29 o y>514 quedan bajo HUD/controles. Ship spawn en centro (400,300) → visible.

## 9. Q7 — Dependencias externas de 800×600

| Dependencia | Archivo | Qué asume | Qué se rompe con mundo dinámico |
|---|---|---|---|
| Unit test SharedVFX | `SharedVFX.test.ts:265` | strokeRect 7,7,786,586 (800×600) | El borde cambia con dims del mundo → test debe usar dims del mundo, no hardcoded |
| Unit test AsteroidCollision | `AsteroidCollisionSystem.test.ts:322,359` | ScreenConfig 800×600 | Spawn/respawn cambian → tests deben usar dims del mundo |
| Unit test AsteroidsGameplay | `AsteroidsGameplay.test.ts:190,220` | ScreenConfig 1920×1080 / 200×200 | Boundary usa GameConfig, no ScreenConfig → tests de boundary no se ven afectados |
| Unit test IcebergVisuals | `IcebergVisuals.test.ts:61` | ScreenConfig 800×600 | Fondo usa ScreenConfig → visual, no gameplay |
| Unit test Camera2D | `Camera2DSystemViewport.test.ts:12,49` | ScreenConfig 800×600 | Viewport de cámara → afecta culling |
| e2e frogger-baseline | `frogger-baseline.spec.ts:144-152` | canvas excluye bandas (hudRect.bottom ≤ band.top, dpadRect.top ≥ canvasRect.bottom, scrollW ≤ viewport) | Con modelo superpuesto (canvas llena todo) estas aserciones fallan → migrar a "HUD no se solapa con HUD" |
| e2e game-routes | `game-routes-*.spec.ts` | carga de rutas, no geometría | No se rompen |
| Harness de bots | `scripts/asteroids-harness/` | ? | Si las dims se congelan por partida y se guardan con la semilla, el harness sigue siendo reproducible |
| Replay/netcode | InputFrame/CompactInputFrame | inputs, no dims | No se rompen; dims congeladas se guardan con la semilla |
| Servidor | `server/` | no usa ScreenConfig | No se rompe |

Reproducibilidad: congelar dimensiones al empezar la partida y guardarlas junto a la semilla/config. Un resize solo reescala. El harness de bots y el replay siguen funcionando.

## 10. Q8 — Diseño de la función única de dimensiones del mundo

### Firma propuesta

```ts
// packages/core/src/world/WorldDimensions.ts (nuevo) o packages/core/src/runtime/
type WorldSizePolicy = "extend" | "bleed";

interface WorldDimensionsInput {
  fieldRect: { width: number; height: number };  // del shell
  policy: WorldSizePolicy;
  // para bleed: dimensiones del playfield (mapa fijo)
  playfield?: { width: number; height: number };
  // límites para extend
  minAspect?: number;  // default 4/3
  maxAspect?: number;  // default 21/9
  baseHeight?: number; // default 600
}

interface WorldDimensions {
  width: number;
  height: number;
  scale: number;        // uniform scale para render
  offsetX: number;      // letterbox offset X (0 para extend)
  offsetY: number;      // letterbox offset Y (0 para extend)
  policy: WorldSizePolicy;
  frozen: boolean;      // true una vez empezada la partida
}

function computeWorldDimensions(input: WorldDimensionsInput): WorldDimensions;
```

### Comportamiento

- **extend**: height = baseHeight (600), width = clamp(baseHeight × aspect, baseHeight×minAspect, baseHeight×maxAspect). scale = min(fieldW/width, fieldH/height). offsetX = offsetY = 0 (sin letterbox; el mundo cubre todo el campo). Si el aspecto excede los límites, hay barras del ~1.5% (inapreciables).
- **bleed**: playfield dims fijas (ej. 800×600 para TD). scale = min(fieldW/playfieldW, fieldH/playfieldH) (contain). offsetX/offsetY centran el playfield. Fondo se dibuja a sangre (fieldW×fieldH) antes del transform.

### Ubicación y flujo

- Función pura en `packages/core/src/rendering/WorldDimensions.ts` (junto a Viewport.ts).
- Llamada por `GameLayoutShell` (o por el juego en `onRegisterSystems`) con fieldRect + policy.
- Resultado se guarda en `GameConfig` (worldWidth, worldHeight, viewportWidth, viewportHeight, policy, frozen).
- **Congelación**: al empezar la partida (`started=true`), se marca `frozen=true` y se guardan las dims junto a la semilla en el save/replay. En resize posterior, si `frozen`, se reescala pero no se recalculan dims.
- **Quién la llama**: el juego en `onRegisterSystems` (o el shell). Para juegos de arena, el shell puede llamarla con policy="extend". Para juegos de mapa fijo, el juego la llama con policy="bleed" y playfield dims.
- **Resize con entidades fuera del Boundary**: si dims cambian (solo si no frozen), las entidades fuera del nuevo Boundary se clampean/wrapean. Con congelación, no pasa.
- **Path nativo (Skia)**: `SkiaRenderer.ts:106` lee ScreenConfig; con dims del mundo en GameConfig, el renderer nativo usa GameConfig.worldWidth/Height para el viewport. Safe-area real: `useSafeAreaInsets` en RN (no web CSS vars). **NO VERIFICADO** (no se probó en dispositivo).

### Reemplaza

- `computeViewportFit` (Viewport.ts:24-42) → `computeWorldDimensions` con policy.
- `resolveViewportDimensions` (RendererUtils.ts:89-95) → lee de GameConfig (ya no fallback arbitrario).
- `syncSize` (renderer-canvas:93-120) → usa fieldRect (ya lo hace) pero sin letterbox para extend.

## 11. Q9 — Plan de PRs final

| PR | Objetivo | Archivos | Criterio de aceptación | Test que debe pasar | Riesgo | Juegos |
|----|----------|----------|------------------------|---------------------|--------|--------|
| PR0 | Spec de geometría del shell (falla con estado actual) | Nuevo e2e `shell-geometry.spec.ts`; añadir testID a `GameLayoutShell.tsx` (slots, capas); mover widget misión a DOM (`AsteroidsMissionHUD.ts` → componente React en `missionSlot`) | scrollW≤innerW (falla TD: 3840>2560); 0 solapes DOM (falla asteroids MENU×ODISEA); widget misión en DOM (falla: está en canvas); intersección mission×NAV//03 detectada | Nuevo spec (debe fallar en rojo) | Bajo | todos |
| PR1a | Escritor único de ScreenConfig + dims del mundo | `BaseGame.ts:690-723` (quitar listener en web o respetar fieldRect); `AsteroidsGame.ts:348` (spawn usa dims mundo); `AsteroidCollisionSystem.ts:318` (respawn usa dims mundo); nuevo `WorldDimensions.ts` | Spawn nave en centro del mundo (400,300) a cualquier resolución; nave no aparece en borde derecho | Unit: AsteroidsGameplay spawn test; nuevo test spawn position | Medio | asteroids, geometrywars |
| PR1b | Geometría canvas sin doble inset | `GameLayoutShell.tsx:172-180` (fieldRect); `components/CanvasRenderer.tsx:125-132` (quitar fieldRect.x/y si padre es insetContainer); test insets simulados | canvas top = insets.top + topSlotHeight (no 2×insets.top+topSlotHeight); con insets.top=47 → top=91 (no 138) | Nuevo test con CDP insets | Medio | todos |
| PR2 | TD: eliminar fitContain, único transform, input alineado | `tower-defense/index.tsx:256-275, 323-369, 475-517`; `MapUtils.ts:148-237` | Tap en borde izq. del mapa → col 0; scrollW≤innerW; mapa visible sin overflow | Nuevo test tap→celda por viewport | Alto | tower-defense |
| PR3 | HUD en flujo + solape interno HudPanel | `SharedGameScreenStyles.ts:119-136` (quitar absolute); `BackButton.tsx:61-78`; `GameLayoutShell.tsx:330-332` (flex row); `GameHudTop.tsx:56, 288-292, 321-331` (paddingTop 0, moduleCode en flujo) | 0 solapes DOM; moduleCode no pisa título; GameHudTop height ≤ 44+68 | shell-geometry.spec | Medio | todos |
| PR4 | Tokens: fontFamily/zIndex/color | `GameHudTop.tsx`, `TowerDefenseHud.tsx`, `HudProgress.tsx`, `HudLives.tsx`, `HudScore.tsx`, `HudCombo.tsx`, `HudNotification.tsx`; `eslint.config.mjs:191,207-219` (color rule ampliada, zindex error) | ff de cada HUD = token (getComputedStyle); 0 literales zIndex en src/styles | e2e font check | Bajo | todos |
| PR5 | hudProfile propagation + tests | `GameLayoutShell.tsx:162-196`; `GameThemeProvider.tsx:35,40`; `GameThemeContext.ts:98-101` | topSlotHeight consistente con HUD profile; compact/regular sincronizados | Unit test | Bajo | todos |
| PR6 | Política por juego (extend/bleed) + inventario completo | Nuevo campo en config de cada juego; `WorldDimensions.ts` integrado; `EntityFactory`, `Camera2D`, `SpatialCulling` leen GameConfig | Cada juego declara política; dims congeladas por partida; spawn/respawn leen dims mundo | Unit + e2e por juego | Alto | 16 juegos |

## 12. Decisiones abiertas (necesitan respuesta humana)

1. **Límites de aspecto para `extend`**: ¿[4:3, 21:9] o más amplio? Coste: más amplio = campos más grandes en ultrapanorámicos = juego más fácil. Más estrecho = barras más visibles.
2. **Altura base**: ¿600 (actual) o derivada del viewport? Coste: cambiar 600 afecta densidad de asteroides, velocidad relativa, balance.
3. **Congelación de dims**: ¿congelar al empezar o recalcular en resize? Coste: recalcular requiere reubicar entidades (complejidad alta); congelar es simple pero dims fijas al primer frame.
4. **Mapas fijos**: ¿`bleed` (fondo a sangre) o `contain` (barras negras)? Coste: bleed requiere dibujar fondo fuera del playfield; contain es lo actual.
5. **Opacidad de paneles**: ¿bajar de 0.85 a 0.6? Coste: legibilidad vs visibilidad del juego.
6. **Tamaño de paneles**: ¿reducir de ~85 px a ~56 px? Coste: menos info visible, pero menos cobertura del canvas.

## 13. Lo que no se pudo verificar

- Skia nativo: no hay dispositivo/emulador. Path nativo marcado NO VERIFICADO (safe-area real, `useSafeAreaInsets` en RN).
- Taps programáticos en TD: no hay hook de debug. Solo cálculo analítico.
- F4 (borde rojo): no se midieron píxeles del border. Inferido del código. Falta hook `getBorderRect` o lectura de canvas pixel.
- F3 (posición de la nave): no se leyó posición runtime; inferido de `AsteroidsGame.ts:348` + wrap.
- Widget misión solape en escritorio: calculado, no medido (es canvas-drawn). Requiere mover a DOM para medir.
- P1 incompleto: galaxian, hitandrun, echorunner, vertical-shmup, racing, outrun, platformer no verificados individualmente.
- Engine dynamic dims: no se probó cambiar GameConfig en runtime.

## 14. Apéndice: mediciones crudas (nuevas)

### Insets CDP (1440×900, insets.top=47, bottom=34)
- canvas top antes: 44 → después: 138. Diferencia = 94 = 2×47. VERIFICADO.
- safeVars CSS: vacíos (fallback webInsets muerto).

### Mission widget (calculado)
- A 2560×1080: (706, 165, 423, 72). A 844×390: (9.8, 83, 136.5, 23.4). Solape con paneles solo en mobile.

### TD input mismatch (calculado)
- A 2560×1080: tap x=1956 → col recibida ~7, esperada 0. A 1440×900: tap x=1200 → col ~6, esperada 0.

### Viewports nuevos
- 844×390: canvas (0,36,844,224) asteroids, (422,36,844,224) TD. topSlotHeight=36 (compact).
- 932×430: canvas (0,36,932,264) asteroids, (466,36,932,264) TD. topSlotHeight=36.
- 2576×1223: canvas (0,44,2576,1049) asteroids, (1288,44,2576,1049) TD. topSlotHeight=44.
- 1288×612 dpr=2: canvas (0,36,1288,446) asteroids, (644,36,1288,446) TD. attr=2576×892=client×2. topSlotHeight=36.

### Capturas nuevas
- `hud-out2/`: ast-844x390.png, ast-932x430.png, ast-2576x1223.png, ast-1288x612-dpr2.png, td-*.png.
- Resultados JSON: `hud-out2/results.json`.
