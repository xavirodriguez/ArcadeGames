# Informe: fallo del refactor del HUD (GameLayoutShell)

Generado por investigación estática + medición runtime con Playwright/Chrome contra producción (`https://asteroides-server.vercel.app`). Solo lectura; no se modificó código.

## 1. Resumen ejecutivo (≤10 líneas)

- Sí pude medir en runtime: Playwright + Google Chrome del sistema, 8 casos (asteroids + tower-defense × 4 viewports), todos exitosos. Capturas en `/tmp/.../hud-out/`.
- Los ~667 px de desplazamiento lateral en Asteroids NO son doble offset: son el letterbox del motor (`computeViewportFit`, offset medido ≈ 700 px). El doble offset (`insets.top` aplicado dos veces) es real pero solo se manifiesta con safe-area insets ≠ 0 (móvil), no en escritorio.
- Los solapes medidos en DOM: Asteroids (MENU × ODISEA-7 y LIFE//01 × ODISEA-7 en todos los viewports; a 390×844 además el widget de misión canvas cae bajo el panel ODISEA-7); Tower-defense solo a 390×844 (MENU × ENEMIGOS). En desktop TD el problema es el canvas desplazado (scrollWidth 3840 > 2560), no solapes.
- `ScreenConfig` tiene 2 escritores activos por juego en web (BaseGame en construcción + listener de resize; React CanvasRenderer en mount/resize). En steady state gana el efecto React (medido: attr == client×dpr); en resize hay ventana transitoria con dims de ventana.
- `fieldRect` final es propiedad de `GameLayoutShell` (único productor); consumidor directo: `components/CanvasRenderer.tsx`. Pero `ScreenConfig` (derivado) es leído por 11+ archivos en src + core.
- Elementos HUD fuera del sistema de slots: `backButton` (position:absolute top:50 left:20 z:100) montado dentro de topLeftSlot pero posicionado absoluto; mission HUD dibujado en canvas (no DOM); zIndex literales en estilos; toastContainer TD (absolute bottom:90 z:90).
- `hudProfile` del shell nunca se propaga a `GameThemeContext` → topSlotHeight (36/44) puede diferir del profile que usan los HUD (siempre "regular" salvo initial).
- `no-hardcoded-zindex` es solo "warn" y la regla de color solo cubre `src/games/**/rendering`. No hay testID en el shell → no hay spec genérico de geometría para el shell.

### Estado de las mediciones

- Ejecutadas: 8/8 casos OK. App de producción cargó en < 60 s por caso. Capturas: `asteroids-{390x844,1440x900,2560x1080,2560x1080-zoom110}.png` y equivalentes TD en `/tmp/.../hud-out/`.
- Lo que no se pudo medir: comportamiento nativo (Skia) — no hay dispositivo/emulador disponible; safe-area insets reales en móvil (simulados: en web desktop los vars `--safe-area-inset-*` están vacíos, insets=0 medido); taps programáticos en TD (solo cálculo analítico con rects medidos).
- Contradicciones entre fuentes: H2 sugería "no explica ~300 px"; los ~667 px reales son letterbox del motor, no doble inset. H6 decía "centerHudSlot se estira a todo el ancho" — confirmado. H3 listaba `GamePresentationShell` como escritor activo — es falso en runtime (ningún juego la instancia; solo tests).

## 2. Hipótesis previas H1–H8

| H | Veredicto | Evidencia |
|---|-----------|-----------|
| H1. `topSlotHeight` (36/44) y `bottomSlotHeight` (130) constantes; `fieldRect` en coords de ventana | CONFIRMADA | `GameLayoutShell.tsx:168-169` (`const topSlotHeight = hudProfile === "compact" ? 36 : 44; const bottomSlotHeight = 130`); `fieldRect` 172-180 (`x = insets.left; y = insets.top + topSlotHeight; …`). Medido canvas top=44 con insets 0. |
| H2. `insetContainer` ya desplaza por insets y `CanvasRenderer` vuelve a posicionar con `left/top=fieldRect.x/y` → doble offset; en escritorio insets ~0 no explica ~300 px | CONFIRMADA (matizada) | `GameLayoutShell.tsx:212-220` (insetContainer top/left/right/bottom = insets); `components/CanvasRenderer.tsx:125-132` (`left: fieldRect.x, top: fieldRect.y`). Doble offset real = `2*insets.top + topSlotHeight`; con insets 0 → 44 (medido). Los ~667 px son `computeViewportFit` (offsetX medido ≈ 700 px en screenshot), no doble inset. |
| H3. `ScreenConfig` tiene varios escritores | CONFIRMADA (matizada) | Escritores activos: `BaseGame.ts:690-693` (`handleScreenResize` → `setResource("ScreenConfig", {width:window.innerWidth,height:window.innerHeight,…})`) vía `setupCommonArcadeResources` (715-723) llamado en construcción (p.ej. `AsteroidsGame.ts:195`), más listener de resize (698-700); `components/CanvasRenderer.tsx:113-120` (setResource con fieldRect). `GamePresentationShell.ts:123-126` existe pero ningún juego lo instancia (solo tests). Consumidor que reescribe el buffer: `packages/renderer-canvas/src/CanvasRenderer.ts:93-120` (`syncSize`), llamado en `renderWorld` 345-348. Medido: attr == client×dpr en steady state → gana el efecto React. |
| H4. `backButton` absolute top:50 left:20 aunque se monta en topLeftSlot | CONFIRMADA | `SharedGameScreenStyles.ts:119-136` y `BackButton.tsx:61-78`: `position: "absolute", top: 50, left: 20, zIndex: 100`. Medido solape MENU×ODISEA-7 en todos los viewports de asteroids. |
| H5. `GameHudTop`: paneles minHeight 68 + padding en banda de 44; paddingTop duplicado | CONFIRMADA | `GameHudTop.tsx:56` (`paddingTop = tokens.hud.interaction.minimumHitTarget` = 44, `hudTokens.ts:55`); `GameHudTop.tsx:321-331` (`hudPanel minHeight: 68`, paddingVertical 8). Medido: barra completa 137 px (fragment 16,0,463,137) dentro de banda de 44 → desborda 93 px sobre el canvas; paneles empiezan en y=44 (medido). El paddingTop 44 no duplica insets (insetContainer ya desplaza por insets.top y el slot está en top 0), sino que la banda de 44 se consume por completo por el padding, dejando los paneles fuera. |
| H6. TD: fitContain manual + computeViewportFit + autoposición = doble letterbox; centerHudSlot se estira a todo el ancho | CONFIRMADA (cuantificada) | `tower-defense/index.tsx:256-275` (canvasLayout + fitContain), 264-275 (`handleContainerLayout`), 475-517 (canvasContainer/canvasTouchArea/TouchableOpacity/CanvasRenderer). Medido canvas (1280,44,2560,906) en 2560×1080 con scrollW=3840; touchArea (560,0,1440,1080); mapa en x=1956 (76,4%). Input: `touchToCellCoords` usa canvasLayout 1440×1080 con origen en el target del toque. `headerSlotsLayer` 319-329 + centerSlotContainer flex:1 → HUD (16,0,2528,123) ancho completo; ORO x=634, VIDAS x=1895. |
| H7. `HudProgress` sin fontFamily; `TowerDefenseHud` literal "monospace"; typography define Courier New | CONFIRMADA | `HudProgress.tsx:83,171-173` (label Text sin fontFamily) → medido CONSTRUCCIÓN = `-apple-system, system-ui, …`. `TowerDefenseHud.tsx:140,147` ("monospace"); `HudScore.tsx:86,92`, `HudCombo.tsx:95,101`, `HudNotification.tsx:129,140`, `GameHudTop.tsx` ("monospace"/"sans-serif-condensed") literales. `theme/typography.ts:5-17`: web data = "Courier New, monospace", display = "Arial Narrow, sans-serif". Medido: ORO/VIDAS = "monospace, monospace", ODISEA-7 = "sans-serif-condensed". |
| H8. `no-hardcoded-zindex` solo "warn"; solo frogger-baseline y outrun miden geometría | CONFIRMADA (matizada) | `eslint.config.mjs:207-219`: regla warn, files `src/app/**`, `src/components/**`. `e2e/frogger-baseline.spec.ts` mide geometría (boundingBox/scrollWidth). `e2e/outrun-baseline.spec.ts` NO mide rects (grep vacío) — la hipótesis exageraba. No existe collision guard de toasts en e2e (grep "toast" vacío; solo `overlapsBand` en frogger-baseline para hud/dpad vs banda del canvas). testID solo en frogger (`FroggerHud.tsx:82,98,162,181`, `frogger/index.tsx:503-504`) y vfx-lab. |

## 3. Hallazgos nuevos

| ID | Sev. | Estado | Evidencia | Juegos |
|----|------|--------|-----------|--------|
| F1 | Bloqueante | VERIFICADO | TD canvas (1280,44,2560,906) @2560 con scrollW=3840; map starts x=1956=76,4% (screenshot). `MapUtils.ts:148-237` (touchToCellCoords con canvasWidth=canvasLayout) vs render en canvas wrapper. | tower-defense |
| F2 | Bloqueante | VERIFICADO | Solape MENU(61,65,43×14) × ODISEA-7(42,53,87×17) medido en los 4 viewports; LIFE//01(112,49)×ODISEA-7. A 390×844 el widget misión canvas (20,80) cae bajo panel ODISEA-7 y scrollW=479. | asteroids |
| F3 | Alta | VERIFICADO (código) | `AsteroidsGame.ts:348` spawn en `ScreenConfig.width/2,height/2` (en construcción = window dims, p.ej. 1280,540) mientras mundo es 800×600 (`EntityFactory.ts:105,148-150`, wrap "mode":"wrap"); respawn `AsteroidCollisionSystem.ts:318` también ScreenConfig. | asteroids, geometrywars |
| F4 | Alta | VERIFICADO (código) | Borde rojo = `SharedVFX.ts:933-942` `strokeRect(7,7,w−14,h−14)` con w,h de `ScreenConfig` (`SharedVFXInternal.ts:306`), dibujado como background effect dentro del letterbox (clip a 800×600). Borde en 7..793, clip en 0..800 → hasta 7 px + radio fuera de la línea. | asteroids, pong, arkanoid |
| F5 | Media | VERIFICADO (código) | `GameLayoutShell.tsx:162-196` tiene `hudProfile` propio; `GameThemeProvider.tsx:35,40` initialHudProfile="regular" y `setHudProfile` nunca se invoca desde el shell (`GameThemeContext.ts:98-101` lee GameThemeContext). | todos |
| F6 | Media | VERIFICADO | Controles de asteroids sobresalen: ⚡ (1327,728,56×56) vs banda (0,770,1440,130) medido; duplicación de capas z=15 (shell CONTROLS) y z=10 (`asteroids/index.tsx:701`). | asteroids |
| F7 | Media | VERIFICADO | `OrientationGuard.tsx:32-46,72-83`: overlay z=9999 opaque en portrait; medido en screenshot 390×844; HUD desborda bajo el overlay (scrollW=479). | todos (móvil) |
| F8 | Baja | VERIFICADO | zindex warn (`eslint.config.mjs:207-219`); literales zIndex en `asteroids/index.tsx:695,701`, `pong/index.tsx:414,421` (100/1000), `platformer`, `hitandrun`, `centipede`, `frogger:347`, `geometrywars:266` (style top override). `SharedGameScreenStyles.ts:123,149` y `BackButton.tsx:65` escapan (src/styles no cubierto). | todos |
| F9 | Baja | VERIFICADO | overlay layer (`GameLayoutShell.tsx:281-285`) y debug (287-292) usan `styles.layerFill` (absoluteFill) → cubren toda el área inset, no fieldRect (medido z=2000 2560×1080, z=9999 2560×1080). | todos |

## 4. Secciones por parte

### P0. Medición en runtime

Tabla resumen (valores medidos con getBoundingClientRect; dpr=1 salvo zoom110):

| Juego | Viewport | canvas (l,t,w,h) | attr w×h | scrollW | Overlaps DOM medidos |
|-------|----------|-------------------|----------|---------|----------------------|
| asteroids | 390×844 | 0,44,390,670 | 390×670 | 479 | MENU×ODISEA-7, LIFE//01×ODISEA-7, misión canvas bajo panel |
| asteroids | 1440×900 | 0,44,1440,726 | 1440×726 | 1440 | MENU×ODISEA-7, LIFE//01×ODISEA-7 |
| asteroids | 2560×1080 | 0,44,2560,906 | 2560×906 | 2560 | MENU×ODISEA-7, LIFE//01×ODISEA-7 |
| asteroids | 2560×1080 (zoom110) | 0,44,2327,808 | 2560×889 | 2327 | MENU×ODISEA-7, LIFE//01×ODISEA-7 |
| tower-defense | 390×844 | 195,319.8,390,670 | 390×670 | 585 | MENU×ENEMIGOS |
| tower-defense | 1440×900 | 720,44,1440,726 | 1440×726 | 2160 | (ninguno) |
| tower-defense | 2560×1080 | 1280,44,2560,906 | 2560×906 | 3840 | (ninguno) |
| tower-defense | 2560×1080 (zoom110) | 1163.5,44,2327,808 | 2560×889 | 3490 | (ninguno) |

safe-area vars en producción web: vacíos (insets=0) en todos los casos. Canvas attr == client×dpr en todos los casos (steady state: ScreenConfig=fieldRect).

### P1. Inventario de HUD por juego

Slots usados por juego (16 juegos en `src/app/*`). `hudSlot` llena toda el área inset (layer HUD_SURFACE, absoluteFill).

| Juego | topLeftSlot | centerHudSlot | topRightSlot | hudSlot | controlsSlot | Notas |
|-------|-------------|---------------|--------------|---------|--------------|-------|
| asteroids | BackButton (absolute) + GameHudTop (3 paneles) | HudCombo | — | — | joystick + 2 botones | Solape medido |
| tower-defense | BackButton | TowerDefenseHud (full width) | — | — | TowerDefenseControls | Canvas desplazado |
| frogger | BackButton + FroggerHudLives | FroggerHudCenter | FroggerHudPause | — | FroggerTouchControls | testID hud/controls/dpad |
| arkanoid | gearButton (TouchableOpacity) | ArkanoidHud | — | — | — | — |
| centipede | BackButton | CentipedeHud | — | — | — | — |
| flappybird | BackButton | — | — | FlappyBirdUI (full field) | — | hudSlot cubre canvas |
| galaxian | BackButton | — | — | SpaceInvadersUI? | — | hudSlot |
| geometrywars | BackButton (style top override) | — | Pause | hudSlot (GeometryWarsHUD) | — | style top Math.max(insets.top,20) |
| hitandrun | BackButton | HitRunHud | PauseButton | — | touch (si isTouchDevice) | — |
| pong | BackButton | PongHud | — | — | PongControls | overlay z 1000 |
| racing | menuButton (estilo propio) | RacingHud | — | — | — | — |
| space-invaders | BackButton | SpaceInvadersHud | PauseButton | — | — | — |
| platformer | BackButton | PlatformerHud | — | — | — | — |
| outrun | BackButton | OutrunHud | — | — | OutrunTouchControls | — |
| vertical-shmup | View(topBar) con BackButton + pause | ShmupHud | — | — | — | — |
| echorunner | BackButton | EchoRunnerHud | — | — | — | — |

Widget de amenaza ("Rey del Caos"): `src/games/asteroids/rendering/AsteroidsMissionHUD.ts` → `createCanvasMissionHUD()` con default `{x:20, y:80, width:280, height:48}` (`SharedMissionHUD.ts:29-34`). Se registra como background effect `"mission_hud"` en `AsteroidsRendererManager.ts:62` (canvas) y `:99` (skia). Se dibuja dentro del letterbox en viewport coords → en pantalla en (offsetX+20*scale, topSlotHeight+80*scale). `resolveMissionHudModel` produce statusText "🎯 REY DEL CAOS" y progressStr "x.xs / 5s" (targetTimer 5, `AsteroidsMissions.ts:17-18`). El texto "THREAT" y las barras son del panel NAV//03 de `GameHudTop` (DOM), no del widget canvas. El solape percibido en mobile (390×844) es canvas widget (20,80) bajo el panel ODISEA-7.

### P2. Solapes en Asteroids

Pares con rectángulos medidos (1440×900):
- MENU (36,50,93.2×44) vs ODISEA-7 (42,53,86.8×17): intersección x 42..89, y 53..70. Mecanismo: backButton absolute top:50 left:20 z:100 dentro de topLeftSlot; GameHudTop en flujo con paddingTop 44 → panel empieza en y=44; el botón flota encima.
- LIFE//01 (112,49,40×8) vs ODISEA-7 (42,53,86.8×17): intersección x 112..128.8, y 53..57. El moduleCode absolute top:4 right:6 del HudPanel sale del panel y pisa el texto ODISEA-7.
- A 390×844: además el widget misión canvas (≈10..146, 83..106) cae bajo el panel ODISEA-7 (16..~250, 44..~120) → "EL ... CAOS" recortado.
- H5 rastreo: paddingTop de GameHudTop viene de `tokens.hud.interaction.minimumHitTarget` (`GameHudTop.tsx:56`) = 44 (`hudTokens.ts:55`). Este valor coincide exactamente con `topSlotHeight` (44) del shell → el padding consume toda la banda y los paneles (minHeight 68) desbordan 93 px sobre el canvas. No es duplicación de insets: el insetContainer ya desplaza por `insets.top` y el slot está en top 0 del layer.

### P3. Geometría del canvas

- H1/H2 verificadas (ver sección 2). Simulación móvil: con insets.top=47 (notch), canvas top = 47 + (47+44) = 138 → doble offset de 47 px vertical; left = 47 (una vez, porque fieldRect.x=insets.left y el insetContainer ya aplica left=insets.left → doble también en X: 2*insets.left). Medido en escritorio: insets=0 → canvas top=44, left=0 (sin doble offset visible).
- El desplazamiento lateral de ~667 px en Asteroids es el letterbox: `computeViewportFit` (`Viewport.ts:24-42`) con screenConfig=fieldRect (2560×906) y viewport 800×600 → scale=min(3.2,1.51)=1.51, offsetX=(2560−1208)/2=684. Medido en screenshot borde rojo en x≈700 (dentro del error de ojo).
- Borde rojo: `SharedVFX.ts:933-942` `strokeRect(7,7,width−14,height−14)` con width/height de ScreenConfig, dibujado como background effect dentro del letterbox (clip a 0..viewport). Asteroides wrappean a 800×600 (`mode:"wrap"`) → se dibujan hasta el clip (0..800) mientras el borde está en 7..793 → hasta 7 px + radio fuera de la línea roja.
- H1 constantes: topSlotHeight 36/44, bottomSlotHeight 130 (`GameLayoutShell.tsx:168-169`).

### P4. ScreenConfig

Escritores por juego (web):
1. `BaseGame.ts:690-693` vía `setupCommonArcadeResources` (`AsteroidsGame.ts:195`, `SpaceInvadersGame.ts:113`, `GeometryWarsGame.ts:141`, `GalaxianGame.ts:102`, `HitAndRunGame.ts:374`, `PlatformerArcadeGame.ts:170`) → `{width: window.innerWidth, height: window.innerHeight, pixelRatio: dpr}` + listener de resize (698-700).
2. `components/CanvasRenderer.tsx:113-120` → `{width: fieldRect.width, height: fieldRect.height, pixelRatio: dpr}` en mount y cuando cambia fieldRect/dpr.
3. `GamePresentationShell.ts:123-126` existe pero ningún juego lo instancia (solo tests) → NO activo en producción.
Consumidor que además reescribe el buffer: `packages/renderer-canvas/src/CanvasRenderer.ts:93-120` (`syncSize`), llamado en `renderWorld` 345-348 cuando `screenConfig !== lastScreenConfig`.
Orden de ejecución: construcción del juego (listener registrado) → montaje del shell → montaje de CanvasRenderer → efecto React escribe fieldRect. En resize: listener BaseGame dispara primero (síncrono, window dims) → React re-render → efecto CanvasRenderer sobrescribe con fieldRect. Steady state medido: attr == client×dpr → gana el efecto React. Ventana transitoria con dims de ventana en cada resize/zoom.
Lectores en src: `AsteroidsGame.ts:348`, `AsteroidCollisionSystem.ts:318`, `IcebergBackground.ts:134,171`, `FlappyBirdRenderUtils.ts:373`, `GeometryWarsCanvasVisuals.ts:375`, `GeometryWarsSkiaVisuals.ts:344`, `GeometryWarsGameStateSystem.ts:94`, `SharedVFXInternal.ts:306`, `PlatformerSharedVisualUtils.ts:430`, `components/GameRenderer.tsx:84`. Core: `Camera2D.ts:35`, `SpatialCullingSystem.ts:46`, `renderer-canvas CanvasRenderer.ts:345`, `renderer-skia SkiaRenderer.ts:106`, `World.ts:1074-1076` (valida shape `{width,height}`). `World` valida el shape en runtime (test `ecs.test.ts:232-237`).

### P5. tower-defense

Cadena real de Views/transformaciones (medido 2560×1080):
- `insetContainer` (0,0,2560,1080) → `CANVAS Layer` absoluteFill (0,0,2560,1080) → `canvasContainer` (0,0,2560,1080) [flex:1 w/h 100%, onLayout da 2560×1080] → `handleContainerLayout` → `fitContain(2560,1080,800,600)` = 1440×1080 → `canvasTouchArea` (560,0,1440,1080) centrado.
- Dentro, `TouchableOpacity` (flex:1, w=0,h=1080) centrado → su box queda en (1280,0,0,1080) (centro del padre).
- `CanvasRenderer` absolute `left:fieldRect.x=0, top:fieldRect.y=44` relativo al TouchableOpacity → wrapper (1280,44,2560,906). Canvas element attr 2560×906.
- Render: `computeViewportFit(ScreenConfig=fieldRect 2560×906, viewport 800×600)` → scale=1.51, offsetX=676 → mapa en screen x=1280+676=1956 (76,4%), sale por la derecha (hasta 3164). Medido scrollW=3840.
- Input: `handleCanvasPosition` usa `touchToCellCoords(locationX, locationY, canvasLayout.width=1440, canvasLayout.height=1080, config, layout)` con `layout={stepX:40, stepY:40, offsetX:80, offsetY:40}` (`tower-defense/index.tsx:326-339`). `touchToCellCoords` (`MapUtils.ts:148-237`) calcula `screenX = touchX / (1440/800) = touchX*0.5556`. Pero el render mapea world→screen como `screen = 1280 + 676 + world*1.51`. Inversa correcta: `world = (touchX−1280−676)/1.51 = touchX*0.662 − 448`. Discrepancia total: un tap en el borde izquierdo del mapa (touchX=1956) se interpreta como worldX=375.6 → col≈7 en vez de col 0. Mismatch verificado analíticamente con los rects medidos (no se hicieron clicks programáticos).
- HUD: `centerHudSlot` = `TowerDefenseHud` con container width 100% y rows space-between → ORO(634,0) / VIDAS(1895,2.5) / ENEMIGOS(615,52) / OLA(1902,52) repartidos por todo el ancho (medido), sin relación con el canvas offset. CONSTRUCCIÓN (`HudProgress` label) ff=-apple-system (sin fontFamily, `HudProgress.tsx:83,171-173`). MENU (36,50,88×50) vs ENEMIGOS (73,52,60.8×13) se solapan a 390×844.
- Toast: `toastContainer` absolute bottom:90 z:90 (`tower-defense/index.tsx:779-790`), sin collision guard.

### P6. Impacto del modelo superpuesto (canvas ocupa todo el campo)

- Dependientes de `topSlotHeight`/`bottomSlotHeight`/`fieldRect`: solo `GameLayoutShell.tsx` y `components/CanvasRenderer.tsx` (grep). Pero `ScreenConfig` (derivado de fieldRect) lo leen 11+ archivos (ver P4).
- Si `fieldRect` = área completa dentro de insets: canvas llena todo; mundo fijo 800×600 → letterbox mapea el mundo a toda el área. Banda superior de 44 px cubre world y < 44/scale; banda de controles 130 px cubre y > 600 − 130/scale. A 2560×1080: scale=1.8 → top 24.4 world px y bottom 72 world px quedan bajo HUD/controles. Ship spawns en centro (400,300) → visible. Asteroides wrappean todo 800×600 → los de y<24 o y>528 quedan tapados. TD: grid Y offset 40, rows 12×40=480 → celdas de las filas 0-1 y 10-11 bajo HUD/controles.
- Opacidad actual de paneles: `hudBackground` = `rgba(10,14,39,0.85)` (`hudTokens.ts:50`) → 85% opaco; `notificationBackground` 0.92 (`hudTokens.ts:75`).
- Controles táctiles que reservan espacio: Frogger e2e asume que el canvas excluye bandas (`frogger-baseline.spec.ts:144-152`: `hudRect.bottom ≤ band.top`, `dpadRect.top ≥ canvasRect.bottom`, `scrollWidth ≤ viewport`). Con modelo superpuesto esas aserciones fallan → deben migrarse a "HUD no se solapa con HUD, canvas puede estar bajo HUD".
- Spawn de nave en Asteroids usa ScreenConfig (centro) → con fieldRect completo el centro sigue en (400,300) del mundo → sin cambio de gameplay, pero la zona visible cambia.

### P7. Tokens y tipografía

- `HudProgress.tsx:83,171-173`: label sin fontFamily → sans por defecto (medido CONSTRUCCIÓN).
- `HudLives.tsx:92-96`: overflow sin fontFamily.
- `HudScore.tsx:86,92`, `HudCombo.tsx:95,101`, `HudNotification.tsx:129,140`, `TowerDefenseHud.tsx:140,147`, `GameHudTop` (monospace/sans-serif-condensed): literales "monospace"/"sans-serif-condensed" en vez de `typography.game`/`typography.fonts.display` (`theme/typography.ts:5-17`: web data = "Courier New, monospace", display = "Arial Narrow, sans-serif").
- Colores: hud components usan tokens (sin hex directos en `src/components/ui/hud`). `SharedGameScreenStyles.ts:117,129` y `BackButton.tsx:71` usan rgba literales, pero la regla de color solo cubre `src/games/**/rendering` (`eslint.config.mjs:191`) → escapan.
- zIndex: `SharedGameScreenStyles.ts:123,149` (100/1000) y `BackButton.tsx:65` (100) escapan de la regla (src/styles no cubierto); el resto en src/app+src/components son "warn".

### P8. Verificación existente

- Tests que miden layout: solo `e2e/frogger-baseline.spec.ts` (canvas rect, hud/dpad rects, scrollWidth, playfieldBand). `e2e/outrun-baseline.spec.ts` NO mide rects. `e2e/games.spec.ts` no mide geometría.
- No existe collision guard de toasts (grep "toast" en e2e vacío; solo `overlapsBand` en frogger-baseline para hud/dpad vs banda).
- `no-hardcoded-zindex` = warn (`eslint.config.mjs:207-219`); literales abundan.
- Spec genérico propuesto (sin escribirlo): data-testid necesarios en el shell: `shell-inset-container`, `shell-canvas-layer`, `shell-header-layer`, `shell-controls-layer`, `shell-mission-layer`, `shell-overlay-layer`, `slot-top-left`, `slot-center`, `slot-top-right`, `slot-canvas`, `slot-controls`, `slot-mission`. Invariantes: (a) canvas dentro del viewport (left≥0, right≤innerWidth, top≥0, bottom≤innerHeight); (b) scrollWidth ≤ innerWidth; (c) ningún par de elementos HUD (topLeft/topRight/center/mission) con rects intersectantes; (d) controls no se solapan con mission; (e) fuente de cada HUD = token (getComputedStyle fontFamily coincide con el token esperado). Debe fallar con el estado actual.

### P9. Diseño de zonas en flujo

Estructura propuesta sobre el shell actual: capa superpuesta con fila superior de tres zonas (columnas flex con gap y maxWidth en %), carril de avisos bajo la fila superior para amenazas y toasts, zona de controles abajo; ningún elemento declara coordenadas. El botón de retroceso (icono 44×44) va en la columna izquierda de la fila superior; el widget de amenaza ("Rey del Caos") va en el carril de avisos bajo la fila superior (o en topLeftSlot junto al botón, según juego).

Alternativas:
1. **Migración mínima (bajo riesgo)**: quitar `position: "absolute"` de `backButton`/`BackButton` y del `top:50 left:20`, dejarlos en flujo dentro de topLeftSlot; añadir `flexDirection: "row", gap, alignItems: "center"` a `topLeftSlotContainer`; GameHudTop con `paddingTop: 0` y `minHeight` auto. Archivos: `SharedGameScreenStyles.ts:119-136`, `BackButton.tsx:61-78`, `GameLayoutShell.tsx:330-332`, `GameHudTop.tsx:56,321-331`. Riesgo: bajo; orden: primero.
2. **Zonas declarativas (riesgo medio)**: nuevo componente `HudTopRow` con 3 columnas (left 44px back + panel, center flex, right auto) y `HudAlertRail` debajo; los juegos dejan de pasar fragmentos a topLeftSlot y usan props dedicadas. Mover mission HUD de canvas a `missionSlot` (DOM) para que sea medible. Archivos: nuevo `src/components/ui/hud/HudTopRow.tsx`, `GameLayoutShell.tsx` (missionSlot ya existe), `AsteroidsMissionHUD.ts` → DOM, `SharedMissionHUD.ts` (extraer componente React). Riesgo: medio (cambia render de misión).
3. **fieldRect = área completa (riesgo alto, depende de 1 y 2)**: canvas llena todo el inset; HUD superpuesto; eliminar topSlotHeight/bottomSlotHeight del fieldRect (o hacerlos 0); migrar Frogger e2e aserciones; verificar que spawn/respawn (ScreenConfig) sigan coherentes con el mundo 800×600. Archivos: `GameLayoutShell.tsx:167-180`, `components/CanvasRenderer.tsx:113-132`, `e2e/frogger-baseline.spec.ts`, `FroggerLayout.ts`. Riesgo: alto; orden: último.

## 5. Contradicciones entre fuentes y no verificado

- H2 decía "no explica ~300 px en escritorio" — correcto: los ~667 px son letterbox del motor (`computeViewportFit`), no doble inset. La mezcla de TD y asteroids en el enunciado era confusa.
- H3 listaba `GamePresentationShell` como escritor activo — falso en runtime (ningún juego la instancia; solo tests).
- H6 decía "centerHudSlot se estira a todo el ancho" — confirmado con medición (HUD 16,0,2528,123).
- H8 decía "outrun miden geometría" — falso; solo frogger-baseline mide rects.
- No verificado: comportamiento nativo Skia (no hay emulador); safe-area insets reales en móvil (simulados aritméticamente); taps programáticos en TD (solo cálculo analítico con rects medidos); el texto "recortado" del widget de misión se infiere de la geometría a 390×844 (no se midió el canvas pixel a pixel).
- Si dos fuentes se contradicen: se señaló arriba en vez de elegir.

## 6. Orden recomendado de PRs (dependencias)

1. **PR0 (primero, debe fallar con el estado actual)**: spec genérico de geometría del shell (P8) con los testID propuestos. Falla: scrollW=3840>2560 (TD), solape MENU×ODISEA (asteroids),_fuente sin token.
2. **PR1**: unificar ScreenConfig (único escritor = CanvasRenderer; quitar listener de BaseGame en web o hacer que respete fieldRect) + canvas sin doble inset (quitar fieldRect.x/y del containerStyle cuando el padre ya es el insetContainer). Depende de PR0.
3. **PR2**: TD — eliminar fitContain DOM + canvasLayout; canvas llena fieldRect; input usando el mismo transform (computeViewportFit) que el render. Depende de PR1.
4. **PR3**: HUD en flujo — alternativa 1 (quitar absolute del backButton, paddingTop 0 en GameHudTop, fila en topLeftSlotContainer) + migrar mission HUD de canvas a missionSlot (alternativa 2). Depende de PR0.
5. **PR4**: tokens — fontFamily/zIndex/color → tokens; elevar no-hardcoded-zindex a error; ampliar regla de color a src/styles y src/components/ui. Depende de PR3.
6. **PR5**: propagación hudProfile shell→GameThemeContext + tests de regresión. Depende de PR3.

## 7. Apéndice: mediciones crudas

### asteroids 2560×1080
- inner=2560×1080, dpr=1, scrollW=2560, safeVars vacíos.
- canvas: l=0,t=44,w=2560,h=906, attr=2560×906, client=2560×906.
- ancestors: d0 canvas wrapper (0,44,2560,906) absolute z=0; d1 (0,0,2560,1080) absolute z=0; d2 (0,0,2560,1080) absolute z=0 text="← MENULIFE//01ODISEA-7…"; d3-d7 (0,0,2560,1080) relative.
- labeled: MENU (61,65,43.2×14) ff="Courier New"; LIFE//01 (112,49,40×8) ff=monospace; ODISEA (42,53,86.8×17) ff=sans-serif-condensed; PILOT (42,102,104×18) ff=monospace; SCR//02 (282.5,49,35×8); SCORE_MATCH (198,58.5,93.5×13) ff=sans-serif-condensed; NAV//03 (424,49,35×8); SECTOR (354.8,77,98.1×18); THREAT (373.4,103,33.6×9).
- positioned: z=100 header (0,0,2560,44) text="← MENULIFE//01…"; z=100 MENU button (36,50,93.2×44) bg rgba(0,240,255,0.15); z=15 controls (0,950,2560,130) text="⚡🔥"; z=10 controls (0,950,2560,130) text="⚡🔥"; z=2000 overlay (0,0,2560,1080) text="00"; z=9999 debug (0,0,2560,1080).
- overlapPairs: [["MENU","← MENU","ODISEA","ODISEA-7"],["LIFE//01","LIFE//01","ODISEA","ODISEA-7"]].

### asteroids 1440×900
- canvas (0,44,1440,726). GameHudTop fragment (16,0,463,137); paneles: LIFE//01 (29,44,130×85), SCR//02 (165,44,159.5×85), NAV//03 (330,44,135.5×85); THREAT (373.4,99,33.6×9). controls: z=15 y z=10 (0,770,1440,130); ⚡ (1327,728,56×56), 🔥 (1327,804,56×56). overlapPairs idénticos.

### asteroids 390×844
- canvas (0,44,390,670), scrollW=479. NAV//03 en x=424 > 390 (overflow horizontal). OrientationGuard overlay z=9999 opaque (screenshot).

### asteroids zoom110
- inner=2327×982, dpr=1.1, canvas client (2327,808), attr 2560×889 = client×1.1 ✓.

### tower-defense 2560×1080
- canvas (1280,44,2560,906), scrollW=3840. ancestors: d0 (1280,44,2560,906); d1 (1280,0,0,1080); d2 (560,0,1440,1080); d3 (0,0,2560,1080); d4-d7 (0,0,2560,1080).
- labeled: MENU (61,59,38×32) ff=Courier New; ORO (634.6,0,22.8×13) ff=monospace; VIDAS (1895,2.5,38×13); ENEMIGOS (615.6,52,60.8×13); OLA (1902.6,52,22.8×13); CONSTRUCCIÓN (24,104,89.9×13) ff=-apple-system.
- positioned: z=100 header (0,0,2560,44); z=100 MENU (36,50,88×50); z=0 HUD container (16,0,2528,123); z=15 controls (0,950,2560,130); z=2000 overlay (0,0,2560,1080); z=9999 debug (0,0,2560,1080).
- HUD rows: topRow ORO(634.6,0) VIDAS(1895,2.5); middleRow ENEMIGOS(615.6,52) OLA(1902.6,52); bottomRow CONSTRUCCIÓN(24,104) + progress track.
- overlapPairs: [] (desktop). scrollW=3840.

### tower-defense 1440×900
- canvas (720,44,1440,726), scrollW=2160. ORO (354.6,0), VIDAS (1055,2.5), ENEMIGOS (335.6,52), OLA (1062.6,52), CONSTRUCCIÓN (24,104). MENU (61,59,38×32). controls (0,770,1440,130).

### tower-defense 390×844
- canvas (195,319.8,390,670), scrollW=585. ORO (92.1,0), VIDAS (267.5,2.5), ENEMIGOS (73.1,52), OLA (275.1,52), CONSTRUCCIÓN (24,104). overlapPairs: [["MENU","← MENU","ENEMIGOS","ENEMIGOS"]].

### tower-defense zoom110
- inner=2327×982, dpr=1.1, canvas (1163.5,44,2327,808), attr 2560×889, scrollW=3490. ORO (576.3,0), VIDAS (1720.2,2.5), ENEMIGOS (557.3,52), OLA (1727.8,52), CONSTRUCCIÓN (24,104).

### Frogger (referencia de asunciones)
- `e2e/frogger-baseline.spec.ts:144-152`: asume canvas excluye bandas (hudRect.bottom ≤ band.top, dpadRect.top ≥ canvasRect.bottom, scrollWidth ≤ viewport). `FroggerLayout.ts:23`: getHudReservedBottom = 130 (regular). Estas aserciones fallarán con modelo superpuesto.

### Capturas
- `asteroids-390x844.png`, `asteroids-1440x900.png`, `asteroids-2560x1080.png`, `asteroids-2560x1080-zoom110.png`
- `tower-defense-390x844.png`, `tower-defense-1440x900.png`, `tower-defense-2560x1080.png`, `tower-defense-2560x1080-zoom110.png`
- Directorio: `/private/var/folders/kk/7h0y8k011r5_njtmv0l2x_bc0000gn/T/opencode/hud-out/`
- Resultados JSON: mismo directorio, `results.json`.

## 8. Correcciones y ampliaciones tras revisión del usuario

### 8.1 Correcciones de lectura

- **PaddingTop 44 de `GameHudTop`**: no duplica insets (confirmado). Coincide con la altura del botón de retroceso (44). Mi lectura inferida: dos parches para el mismo problema (panel bajado 44 px para esquivar el botón; botón absoluto en top:50, justo dentro del panel) y ninguno acierta. `GameHudTop.tsx:56`, `SharedGameScreenStyles.ts:120-122`.
- **~667 px de desplazamiento**: centrado (letterbox), no desplazado a la derecha. Offset medido ≈ 684 px. Confirmado.
- **F4 (borde rojo)**: la afirmación "hasta 7 px" es incorrecta. La captura muestra el marco rojo acabando en y≈797 mientras el área negra sigue hasta ≈1003, con asteroides entre medias (~200 px de diferencia). El agente leyó código (`SharedVFX.ts:933-942` strokeRect 7,7,w−14,h−14 con w,h de ScreenConfig) sin medir píxeles. **Falta volcar en runtime las dimensiones reales con que se dibuja el borde** (añadir medición de canvas pixel o hook de debug). Marcar F4 como INFERIDO, no VERIFICADO, hasta medir.

### 8.2 Lo nuevo y lo que más pesa

1. **Widget "Rey del Caos" en canvas**: se dibuja en (20,80) del mundo, escalado. En 2560×1080 el borde izquierdo del letterbox cae en x≈667, dentro de la franja de paneles → widget bajo NAV//03. Ocurrirá en cualquier ancho donde el offset del letterbox sea menor que el ancho del HUD. El spec de intersecciones propuesto solo mide DOM → no lo vería. **Mover el widget al `missionSlot` es requisito previo del test, no mejora opcional.** PR0 debe incluirlo.
2. **Tercer solape interno**: `LIFE//01` es un `moduleCode` absoluto dentro de `HudPanel` (`GameHudTop.tsx:288-292`, `styles.moduleCode` position absolute top:4 right:6) y pisa el título ODISEA-7. Es un choque interno del panel; las zonas en flujo solo resuelven choques entre elementos. Añadir a PR3.
3. **Input de tower-defense roto (analítico)**: tap en borde izquierdo del mapa (x=1956) → columna ~7. Arreglar solo el render deja un juego que se ve bien y no responde donde tocas. Causa concreta: el canvas se ancla a un `TouchableOpacity` de ancho 0 centrado en (1280,44), no al `insetContainer`. PR2 no se da por terminado sin test tap→celda con el mismo transform del render.
4. **Nave nace en `ScreenConfig/2`** (F3): en construcción vale el tamaño de la ventana; a 2560 de ancho x=1280, fuera del mundo 800×600. Inferencia de código, no ejecutada, pero encaja con la captura (nave pegada al borde derecho). Esto justifica el escritor único de `ScreenConfig` mejor que el estado estable, porque el valor transitorio sí causa daño.

### 8.3 Huecos de medición

- 390×844 es vertical y está bloqueado por `OrientationGuard`. Falta **844×390** (móvil real apaisado). Con 390 de alto, las bandas de 44 y 130 dejan 216 px de campo → ahí es donde el modelo superpuesto cambia más. Añadir a mediciones.
- Añadir también 932×430 (móvil landscape típico).
- Insets de móvil se simularon con aritmética, no con valores reales. Añadir medición con `--safe-area-inset-*` reales o emulación de device con notch.
- P1 tiene huecos: galaxian "SpaceInvadersUI?" y condicionales sin resolver. Completar inventario.

### 8.4 Política de "llenar la pantalla" por tipo de juego

**Juegos de arena con wrap (Asteroids, Geometry Wars, Pong...):** tres opciones:
- *Cover (recortar)*: mala idea en Asteroids — el wrap ocurre en el borde del mundo, que quedaría fuera de pantalla.
- **Mundo que sigue al aspect ratio (recomendada)**: altura lógica fija (600) y anchura derivada `ancho = 600 × aspecto`. Boundary, spawn y borde rojo salen de esas dimensiones; escala uniforme, sin barras.
- *Mundo = píxeles de ventana*: dificultad/densidad cambian con cada monitor — no recomendada.

Con la recomendada hay que fijar límites: mínimo 4:3 (800 de ancho), máximo 21:9 (1400). El 2560×1080 (aspecto 2.37) queda con barras del 1.5%, inapreciables. Un móvil apaisado 844×390 daría ~1300×600. Sin límite superior, un ultrapanorámico duplica el campo y el juego se vuelve más fácil.

Cautelas:
- **Congelar dimensiones al empezar la partida**: si el mundo cambia en cada resize, hay que reubicar entidades fuera del Boundary. Congelándolas, un resize solo reescala. Permite guardar dimensiones junto a la semilla; un harness de bots reproducible las necesita fijas.
- **Spawn y respawn leen dimensiones del mundo**, no `ScreenConfig` (bug F3).

**Juegos con mapa fijo (tower-defense, y probablemente Frogger, outrun, platformer):** un grid isométrico de 12 filas no se estira. Lo que sí llena la pantalla es el **fondo**: el mapa se encaja con `contain` y el fondo (estrellas, nebulosa) se dibuja a sangre en todo el canvas. En pantallas anchas el HUD cae sobre ese fondo sin tapar mapa; en estrechas flota sobre el mapa. Para TD implica eliminar el `fitContain` del wrapper y usar un único transform, el mismo para render e input.

No sé qué política encaja en cada juego. El reporte no lo cubre → añadir un campo por juego (`extend` o `bleed`) y decidirlo con un inventario.

**Consecuencia:** el HUD ya no podrá apoyarse en barras negras. Siempre se dibuja sobre juego. Por eso importan dos cosas que el reporte dejó como detalles: bajar el 0.85 de opacidad de los paneles y reducir su tamaño (hoy ~85 px de alto cada uno).

### 8.5 Cambios al plan de PRs

- **PR0**: spec de geometría añade: (a) contenido del mundo cubre el canvas (gancho de debug tipo `getWorldRect`, como el de Frogger); (b) widget de misión está en el DOM (no en canvas); (c) solape interno de `HudPanel` (LIFE//01 × ODISEA-7). Mover el widget de misión al DOM es requisito previo — sin eso el spec pasa en verde con el solape visible.
- **PR1a**: `ScreenConfig` con un único escritor + función única que, a partir de `fieldRect` y la política del juego (`extend`/`bleed`), calcula las dimensiones del mundo. Sustituye al `computeViewportFit` con letterbox. Spawn/respawn/Boundary/borde rojo pasan a leer esas dimensiones (cambia gameplay → tests propios). Esto es lo que arregla F3.
- **PR1b**: geometría del canvas (quitar doble inset), con test de insets simulados (en escritorio no se ve).
- **PR2**: TD — eliminar `fitContain` del wrapper, único transform para render e input, test tap→celda contra el mismo transform.
- **PR3**: HUD en flujo — quitar `absolute` del backButton, paddingTop 0 en GameHudTop, fila en topLeftSlotContainer, **más solape interno de `HudPanel`** (moduleCode absolute). Mover mission HUD de canvas a missionSlot.
- **PR4**: tokens (fontFamily/zIndex/color) + elevar no-hardcoded-zindex a error + ampliar regla de color a src/styles y src/components/ui.
- **PR5**: propagación hudProfile shell→GameThemeContext + tests de regresión.

### 8.6 Inventario pendiente (no cubierto por el reporte)

Añadir por juego: política `extend` (mundo sigue aspecto, arena) o `bleed` (mapa fijo, fondo a sangre), dimensiones base, congelación por partida. Juegos a clasificar: asteroids, geometrywars, pong, centipede, galaxian, space-invaders, flappybird, frogger, outrun, platformer, racing, vertical-shmup, echorunner, hitandrun, arkanoid, tower-defense.

### 8.7 Mediciones adicionales requeridas

- 844×390 y 932×430 (móvil landscape real).
- Insets reales de móvil (notch) en vez de aritmética.
- Volcado de las dimensiones reales con que se dibuja el borde rojo (canvas pixel o hook de debug) para resolver F4.
- Taps programáticos en TD: tap en (1956, y) → verificar celda recibida vs esperada.
- Captura del widget de misión a 390×844 con el offset real para confirmar el solape con NAV//03.
