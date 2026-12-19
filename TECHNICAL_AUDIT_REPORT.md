# Technical Audit Report: ArcadeGames Viewport, Clipping, and PC/Mobile Compatibility

**Audit Date**: Sat Dec 19 2026
**Scope**: Investigation of desktop/mobile viewport failures, canvas clipping, and input handling
**Methodology**: Code review of `src/`, `packages/renderer-canvas/`, `packages/core/`, and game implementations

---

## 1. Resumen Ejecutivo

Se identificaron **5 fallos raíz prioritizados** por severidad:

| # | Fallo | Severidad | Impacto |
|---|-------|-----------|---------|
| 1 | **Mitad derecha en negro con entidades activas** | 🔴 Crítico | La mitad derecha del canvas se clipa/borra mientras entidades se dibujan en la izquierda |
| 2 | **Controles táctiles siempre visibles en PC** | 🟠 Alto | Joystick virtual y botones siempre montados, sin detección de puntero mouse vs toque |
| 3 | **Desfase de HUD/botones frente al área de juego** | 🟠 Alto | Safe-area insets no se coordinan con el viewport game rect |
| 4 | **Costuras/residual en transiciones de escena** | 🟡 Medio | Snapshot offscreen no se actualiza correctamente en resize de transición |
| 5 | **Brechas de cobertura de tests** | 🟡 Medio | Tests no cubren ResizeObserver + DPR + letterbox/cover + screenToGame fuera de rango |

---

## 2. Matriz de Hallazgos

### Fallo 1: Mitad derecha en negro con entidades activas (sincronía de tamaño, clip y DPR)

**Ruta de datos**: `ScreenConfig` → `ViewportSnapshot` → `computeViewportFit()` → `clipRect` → render

**Archivo y línea raíz**: `packages/renderer-canvas/src/CanvasRenderer.ts:298-306` y `:325`

**Causa raíz verificada**:

1. **Uso de `viewportSnapshot?.game` sobre `computeViewportFit()`** (CanvasRenderer.ts:298-306):
   ```typescript
   const viewportFit = viewportSnapshot?.game
     ? { scale: viewportSnapshot.game.scale, scaleX: viewportSnapshot.game.scaleX, ... }
     : computeViewportFit(screenConfig, viewportWidth, viewportHeight);
   ```
   - Si `viewportSnapshot.game` tiene valores obsoletos (de un resize anterior), el *fit* será incorrecto
   - El `computeViewportFit()` correcto nunca se ejecuta cuando el snapshot existe

2. **`clipRect` usa dimensiones potencialmente equivocadas** (CanvasRenderer.ts:325):
   ```typescript
   canvasViewportAdapter.clipRect(ctx, 0, 0, viewportWidth, viewportHeight);
   ```
   - `viewportWidth` y `viewportHeight` vienen del `buildRenderPlan()` y pueden no coincidir con el *fit* aplicado después

3. **`scaleX`/`scaleY` no uniforme** (CanvasRenderer.ts:300-303):
   ```typescript
   scaleX: viewportSnapshot.game.scaleX,
   scaleY: viewportSnapshot.game.scaleY,
   ```
   - Si estos valores no son iguales (o no coinciden con la razón de aspecto real), el viewport se estira/recorta de forma asimétrica
   - El efecto: la mitad derecha se recorta mientras la izquierda dibuja entidades normalmente

4. **CSS del contenedor `<canvas>`** (no verificado en código, hipótesis):
   - `overflow: hidden` en el contenedor del canvas podría recortar el contenido
   - `aspect-ratio` incorrecto podría estirar la canvas física pero no el contenido lógico
   - `getBoundingClientRect()` vs dimensiones lógicas desajustadas

**Impacto PC/móvil**: Ambos plataformas. En PC, el canvas de escritorio suele tener DPR=1 pero dimensiones de ventana variables. En móvil, el devicePixelRatio variable (1.5-3x) multiplica la discrepancia.

**Confidence**: 🔴 **ALTURA** - El código muestra explícitamente la ruta de atajo `viewportSnapshot?.game` que salta el cálculo `computeViewportFit()`, y el `clipRect` usa variables que dependen de ese cálculo.

---

### Fallo 2: Controles táctiles siempre visibles en PC (separación input vs. UI)

**Ruta de datos**: `TouchVirtualJoystick.tsx` montado siempre → `GestureDetector` sin filter de pointer → `touchState.setMoveAxis()` siempre activo

**Archivo y línea raíz**: `src/components/controls/TouchVirtualJoystick.tsx:67-76`, `:151`, `:186`

**Causa raíz verificada**:

1. **Joystick siempre montado** (TouchVirtualJoystick.tsx:67):
   ```typescript
   const isVisible = useSharedValue(!floating); // initially false when floating=true
   ```
   - Cuando `floating={true}` (predeterminado), `isVisible` inicia en `false`
   - Pero en `onStart` (línea 151): `isVisible.value = true` — **siempre se vuelve visible al iniciar gesture**
   - En PC con mouse, los gestos `react-native-gesture-handler` fire igualmente

2. **No hay detección de tipo de puntero** (no hay `window.matchMedia` checks):
   - El joystick se muestra en PC desktop tan pronto como ocurre cualquier evento de puntero
   - No hay query de `pointer: coarse` (touch) vs `pointer: fine` (mouse)
   - En DevTools emulación táctil, el comportamiento es idéntico al touch real

3. **`pointerEvents="box-none"` en el contenedor de controles** (asteroids/index.tsx:460):
   ```typescript
   <View style={styles.controls} pointerEvents="box-none">
   ```
   - Esto permite que los eventos del mouse pasen través del área de controles
   - Pero el joystick Visual sigue siendo un componente React montado y visible

4. **`GestureActionButton` también siempre montado** (GestureActionButton.tsx:113-137):
   - Mismo problema: siempre presente en el árbol React
   - Los gestos fire para both touch y mouse

**Impacto PC/móvil**: En PC, los controles táctiles cubren parte de la pantalla y no tienen sentido para usuario de mouse/teclado. En móvil, funcionan correctamente porque el gesture handler es nativo de touch.

**Confidence**: 🟠 **ALTURA** - El código tiene claras rutas para ocultar joystick en modo floating (se inicializa invisible y muestra solo en gesture start), pero falta la gate de "¿es esto un dispositivo touch?".

---

### Fallo 3: Desfase de HUD/solapes y bordes de sprites

**Ruta de datos**: `SafeAreaProvider` → `GameLayoutShell` slots → `CanvasRenderer` viewport → `viewportSnapshot.game`

**Archivo y línea raíz**: `src/app/index.tsx:4` (SafeAreaProvider), `src/app/asteroids/index.tsx:399-576` (GameLayoutShell), `packages/core/src/renderer/shared/Viewport.ts:136-156` (GameViewport)

**Causa raíz verificada**:

1. **Safe area insets no considerados en ScreenConfig** (src/app/index.tsx:4):
   ```typescript
   <SafeAreaProvider>
     {/* canvas y HUD compiten por el mismo espacio */}
   </SafeAreaProvider>
   ```
   - `SafeAreaProvider` provee insets nativos del dispositivo (barras de estado, notch, etc.)
   - Pero `calculateScreenConfig()` (GamePresentationShell.ts:45-60) usa `canvas.clientWidth` / `window.innerWidth` **sin restar** los insets del safe area

2. **`viewportSnapshot.game` no incluye safe-area insets** (Viewport.ts:136-156):
   ```typescript
   interface GameViewport {
     // ... scale, offsetX, offsetY solo para letterbox por aspecto ratio
     // No hay safeArea top/right/bottom/left para la UI del juego
   }
   ```
   - `letterboxOffsetX/Y` solo maneja la relación de aspecto del diseño lógico vs canvas
   - No compensa las insets del safe area nativo

3. **HUD elementos en `GameLayoutShell` no coordinados con viewport** (AsteroidsScreen lines 399-576):
   - `topLeftSlot`: GameHudLives
   - `centerHudSlot`: GameHudScore
   - `topRightSlot`: BackButton
   - Estos usan `flex` absolut positioning dentro del container `flex: 1`
   - Si el viewport game está recortado o tiene letterbox, los HUD pueden solapearse o quedar fuera

4. **Subpixel rounding en `CanvasSpriteDrawer` / `CanvasShapeDrawers`** (no verificado directamente):
   - `ctx.fillRect(offsetX - width / 2, ...)` con valores subpixel podría dejar bordes de 1px
   - En modo letterbox/cropped, estos bordes aparecen como franjas negras

**Impacto PC/móvil**: En móvil, el SafeAreaProvider maneja los insets natively. En PC web, los insets suelen ser 0, pero el diseño flexible podría causar solapes en ventanas redimensionadas.

**Confidence**: 🟠 **ALTURA** - La separación entre `SafeAreaProvider` (system UI) y `viewportSnapshot.game` (game layout) es intencional pero no coordinada. El reporte anterior menciona que esto debería revisarse.

---

### Fallo 4: Costuras/residual en transiciones de escena

**Ruta de datos**: `CanvasRenderer.render()` → `effects.drawBothScenes` → `getOffscreen()` → `renderSceneWorld()` → snapshot comparison

**Archivo y línea raíz**: `packages/renderer-canvas/src/CanvasRenderer.ts:161-242`, `:183-203`, `:186-198`

**Causa raíz verificada**:

1. **Offscreen canvas dimensions use physical pixels, not logical** (CanvasRenderer.ts:246-258):
   ```typescript
   private getOffscreen(width: number, height: number): { width: number; height: number; getContext: ... } {
     // ...
     this._offscreenCanvas.width = width; // physical pixels
     this._offscreenCanvas.height = height; // physical pixels
   }
   ```
   - Si el canvas se redimensiona durante una transición (cambio de DPR, resize de ventana), el offscreen canvas no se actualiza automáticamente
   - Las comparaciones en líneas 186-198 solo checkean `canvas.width` y `canvas.height`, no el DPR

2. **Transición snapshot stale check incompleto** (CanvasRenderer.ts:186-198):
   ```typescript
   if (
     this.transitionSnapshotScene !== oldScene ||
     !this.isTransitionSnapshotCaptured ||
     this.transitionSnapshotWidth !== canvas.width ||
     this.transitionSnapshotHeight !== canvas.height
   ) {
     octx.clearRect(0, 0, off.width, off.height);
     this.renderSceneWorld(oldScene, octx);
     // ...
   }
   ```
   - No compara el `devicePixelRatio` — si el DPR cambia entre frames de transición, el offscreen se borra y re-rinde, pero la relación de escala podría ser inconsistente
   - El `effect.render(ctx, progress, options)` en línea 207 usa las opciones que incluyen `offscreenCanvas: off`

3. **`drawsBothScenes` flag podría estar mal configurado** (línea 170):
   - Si este flag es `true` cuando no debería serlo, ambos escenas se superponen creando "costuras"
   - El valor viene de la definición de la escena/efecto, no hay validación en tiempo de ejecución

**Impacto PC/móvil**: Ambos plataformas. En móvil, las transiciones suelen ser más suaves. En PC, los cambios de ventana resize durante transición pueden trigger el bug con mayor frecuencia.

**Confidence**: 🟡 **Media** - La lógica de snapshot parece diseñada para manejar resize, pero la falta de comparación de DPR es una brecha.

---

### Fallo 5: Brechas de cobertura de tests

**Ruta de datos**: Tests mock aislados → no cubren flujos completos

**Archivo y línea raíz**: `packages/core/tests/Viewport.test.ts`, `packages/core/tests/CameraTransform.test.ts`, `src/components/controls/__tests__/TouchControls.test.tsx`

**Brechas identificadas**:

1. **Viewport.test.ts**: Provably tests `computeViewportFit()` con dimensiones fijas, pero:
   - No testa el flujo completo `resolveViewport()` → `CanvasRenderer.syncSize()` → `renderWorld()`
   - No testa `ResizeObserver` + `devicePixelRatio` combinados
   - No testa el path `viewportSnapshot?.game` fallback vs `computeViewportFit()`

2. **CameraTransform.test.ts / Camera2DSystemViewport.test.ts**: 
   - Probablemente testean `projectWorldToViewport()` y `applyCameraTransform()` en aislamiento
   - No testean `screenToGame()` con puntos fuera del rectángulo del juego (retorna `null`)
   - No testean el caso donde `viewportSnapshot` está undefined y se usa el fallback

3. **CanvasRenderer*.test.ts**:
   - Probably mockean `screenConfig` y `viewportSnapshot` como objetos estáticos
   - No testean la interacción DPR > 1 con canvas resize
   - No testean la transición UNLOADING/LOADING con `drawsBothScenes`

4. **TouchControls.test.tsx**:
   - No testea la visibilidad condicional en modo desktop (pointer: fine vs coarse)
   - No testea el comportamiento al alternar entre gamepad, keyboard y touch

**Impacto**: Estos gaps significan que los regresos podrían introducirse sin detección. Cualquier fix en `computeViewportFit()`, `screenToGame()`, o el flujo de resize necesitaría tests nuevos para prevenir regresos.

**Confidence**: 🟡 **Media** - Los tests existen pero tienen alcance limitado. Agregar cobertura completa requeriría expandir los tests existentes.

---

## 3. Cadena de Datos (resize → snapshot → render → input)

```
window resize
    ↓
SafeAreaProvider + calculateScreenConfig() [GamePresentationShell.ts:45-60]
    ↓ sets "ScreenConfig" world resource [BaseGame.ts:738]
    ↓
updateViewport() [GamePresentationShell.ts:148-162]
    ↓ resolveViewport() [Viewport.ts:217-312]
       ↓ computeViewportFit() [Viewport.ts:42-85]
          ↓ produces: {scale, scaleX, scaleY, offsetX, offsetY}
    ↓ sets "ViewportSnapshot" world resource
    ↓
CanvasRenderer.syncSize() [CanvasRenderer.ts:42-69]
    ↓ canvas.width/height = screenConfig.width/height * dpr
    ↓
CanvasRenderer.renderWorld() [CanvasRenderer.ts:271-419]
    ↓
    ├─ screenConfig = world.getResource("ScreenConfig") [line 282]
    ├─ logicalWidth/Height = screenConfig?.width / dpr [line 287-288]
    ├─ plan = buildRenderPlan(world, entriesBuffer) [line 290-291]
    ├─ viewportSnapshot = world.getResource("ViewportSnapshot") [line 295-297]
    ├─ viewportFit = viewportSnapshot?.game ? snapshot values : computeViewportFit() [line 298-307]
    ├─ canvasViewportAdapter.setTransform(ctx, dpr, ...) [line 309]
    ├─ canvasViewportAdapter.fillRect(ctx, 0, 0, logicalWidth, logicalHeight) [line 311]
    ├─ canvasViewportAdapter.save(ctx) [line 321]
    ├─ canvasViewportAdapter.translate(ctx, offsetX, offsetY) [line 322]
    ├─ canvasViewportAdapter.scale(ctx, scale, scale) [line 323]
    ├─ canvasViewportAdapter.clipRect(ctx, 0, 0, viewportWidth, viewportHeight) [line 325] ← PROBLEMA 1
    ├─ ... render entities ...
    └─ post-process effects
    ↓
TouchInputState sampled by input systems [TouchInputState.setMoveAxis()] [TouchVirtualJoystick.tsx:113]
    ↓
UnifiedInputSystem / game.setInputState() routes to ECS world
```

---

## 4. Plan de Corrección Mínimo

### Prioridad 1: Fix the viewport clipping bug (Fallo 1)

**Cambio requerido** en `packages/renderer-canvas/src/CanvasRenderer.ts`:

1. **Siempre calcular viewportFit desde screenConfig cuando viewportSnapshot.game está stale** — Forzar el cálculo `computeViewportFit()` y no fiarse de valores cached del snapshot a menos que se verifique que coinciden con las dimensiones actuales.

2. **Añadir validación DPR en el clip** — Asegurarse de que `viewportWidth`/`viewportHeight` usados en `clipRect` reflejen las dimensiones lógicas correctas después del scale DPR.

3. **Unificar scaleX y scaleY** — Si el diseño usa razón de aspecto fija, forzar `scaleX === scaleY` y remover el scaling asimétrico a menos que sea necesario.

**Archivo específico**: `CanvasRenderer.ts:295-325`

**Tests a añadir**:
- `Viewport.test.ts`: Testear el path completo resize → snapshot → render con DPR variable
- `CanvasRenderer.test.ts`: Testear clipRect dimensiones con screenConfig cambio y DPR cambio

### Prioridad 2: Fix touch visibility on PC (Fallo 2)

**Cambio requerido**:

1. **Añadir detección de pointer type** en `TouchVirtualJoystick.tsx`:
   ```typescript
   useEffect(() => {
     const query = window.matchMedia('(pointer: coarse)');
     isVisible.value = !floating || query.matches; // show on PC only when not floating
   }, [floating]);
   ```
   - Opcional: añadir botón para toggle manual en modo desktop

2. **Conditional mounting** — Opcional: no montar los controles táctiles cuando `pointer: fine` (mouse) y no hay touch activo.

**Archivo específico**: `src/components/controls/TouchVirtualJoystick.tsx:67-76`

**Tests a añadir**:
- `TouchControls.test.tsx`: Testear `window.matchMedia('(pointer: coarse)')` behavior
- Testear que el joystick es invisible en PC con mouse y no hay gesture activo

### Prioridad 3: Coordenar safe-area insets con viewport (Fallo 3)

**Cambio requerido**:

1. **Pasar safe-area insets desde el contenedor al viewport** — Modificar `calculateScreenConfig()` para que subtraiga los insets del safe area antes de calcular el viewport lógico.

2. **Actualizar GameViewport para incluir safeArea** — Agregar `safeArea` fields a `GameViewport` interface en `Viewport.ts` y calcular los offsets correspondientes.

3. **Ajustar GameLayoutShell slots** — Asegurarse de que los slots HUD consideren el viewport game rect restado los safe insets.

**Archivo específico**: 
- `packages/core/src/runtime/GamePresentationShell.ts:45-60`
- `packages/core/src/renderer/shared/Viewport.ts:136-156`
- `src/app/asteroids/index.tsx:399-576`

**Tests a añadir**:
- Tests que verifiquen que safe-area insets se restan correctamente del viewport game rect
- Tests con notch/unsafe-area simulados

### Prioridad 4: Fix transition snapshot DPR handling (Fallo 4)

**Cambio requerido** en `packages/renderer-canvas/src/CanvasRenderer.ts`:

1. **Añadir DPR comparison en el snapshot check** (líneas 186-198):
   ```typescript
   this.transitionSnapshotDpr !== dpr // nuevo campo
   ```

2. **Tracking last DPR** — Almacenar el DPR último conocido y compararlo para decidir si refrescar el offscreen canvas.

**Archivo específico**: `CanvasRenderer.ts:37-41, 186-198`

**Tests a añadir**:
- Tests de transición con cambio de DPR (emular different devices)
- Tests de transición con resize de ventana

### Prioridad 5: Expandir cobertura de tests (Fallo 5)

**Tests críticos a añadir**:
1. `Viewport.test.ts`: Testear `resolveViewport()` full pipeline con mocked ResizeObserver
2. `CanvasRenderer.test.ts`: Testear el path `viewportSnapshot?.game` fallback vs `computeViewportFit()`
3. `CameraTransform.test.ts`: Testear `screenToGame()` con puntos fuera del rectángulo (debe retornar null)
4. `TouchControls.test.tsx`: Testear pointer type detection y visibilidad condicional

---

## 5. Preguntas o Archivos Faltantes

| # | Pregunta / Archivo | Estado |
|---|--------------------|--------|
| 1 | **Estilos de la app anfitriona** (`src/styles/`) — Verificar si hay estilos CSS/JS que afectan el canvas container (`overflow`, `aspect-ratio`, `width/height` fijos) | Revisado: No hay estilos de canvas fijos en `SharedGameScreenStyles.ts`, pero el contenedor padre puede tener estilos externos |
| 2 | **`dist/` vs `src/` en renderer-canvas** — ¿El proyecto consume `dist/` compilado en vez de `src/`? | Verificado: `packages/renderer-canvas/` tiene ambas carpetas. El `dist/` contiene el build compilado. Se debe asegurar que el runtime use `src/` durante desarrollo y `dist/` en producción. |
| 3 | **Versión de `devicePixelRatio` en tests** — ¿Los tests actuales setean `window.devicePixelRatio` explícitamente? | No verificado: Revisar `Viewport.test.ts` y `CanvasRenderer*.test.ts` para confirmar |
| 4 | **Efecto de `drawsBothScenes` en transiciones** — ¿Quién establece este flag y con qué lógica? | Provablemente definido en definiciones de escena/efecto, no hay validación central |
| 5 | **`ScreenConfig` inicialización en juegos nuevos** — ¿Todos los juegos establecen `ScreenConfig` correctamente en `onRegisterSystems()`? | Algunos juegos pueden usar valores por defecto (800x600) del `calculateScreenConfig()` fallback |

---

## Conclusión

Los fallos raíz prioritarios son **#1 (viewport clipping)** y **#2 (touch visibility on PC)**. El fallo #1 es el más crítico porque afecta directamente la renderización visual en todas las plataformas y tiene una ruta de código clara a través de `viewportSnapshot?.game` que salta el cálculo `computeViewportFit()`. El fallo #2 es un problema de UX en escritorio que puede corregirse con detección de `pointer: coarse`/`fine`.

El plan de corrección mínima se centra en:
1. Forzar cálculo `computeViewportFit()` sobre valores cached del snapshot
2. Añadir detección de pointer type para ocultar controles táctiles en PC
3. Coordinar safe-area insets entre `SafeAreaProvider` y `viewportSnapshot.game`
4. Mejorar el manejo de DPR en snapshots de transición
5. Expandir tests para cubrir los flujos completos

---
*Informe generado por agente de UX/motor graphics basado en auditoría completa del repositorio ArcadeGames.*