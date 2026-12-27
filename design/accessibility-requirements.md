# Requisitos de accesibilidad — ArcadeKernel (Asteroids, Platformer, Micro Racers)

> Documento de requisitos con estado honesto por criterio: **verificado**
> (mecanismo real en código, con ruta), **parcial** (existe el mecanismo pero
> no se ha verificado su uso efectivo en los tres targets) o **pendiente**
> (requisito a cumplir/verificar; no se afirma como cumplido).
> Verificado sobre la rama `fix/3games` (HEAD `82cdc3206`, 2026-12-12).

## Nivel comprometido

Compromiso objetivo: **WCAG 2.2 nivel AA** para la interfaz de juego de los
tres productos en web, Android e iOS, con la salvedad de que hoy solo puede
declararse «verificado» lo marcado como tal más abajo. Las plataformas de los
tres targets figuran como «NOT VERIFIED» en
`production/release/release-targets.json`, así que ningún criterio se da por
cerrado en dispositivo real hasta ejecutar la matriz de verificación.

## Criterios medibles y estado

| # | Criterio (medible) | Estado | Evidencia / mecanismo real |
| --- | --- | --- | --- |
| A1 | Objetivos táctiles ≥ 48×48 px (sin hitSlop) | **Verificado** en componentes de control compartidos | `src/components/controls/ActionButton.tsx:50-51`, `TouchActionButton.tsx:78,178-179`, `TouchHoldButton.tsx:50,135-136`, `GestureActionButton.tsx:61,146-147` (`Math.max(48, size)`, `minWidth/minHeight: 48`). Usados por los targets: Platformer (`src/app/platformer/index.tsx:1081,1109,1137`), Micro Racers (`src/app/racing/index.tsx:271,293,307`). Asteroids usa `MobileControlsOverlay` (`src/app/asteroids/index.tsx:19`): **verificar** que sus botones concretos cumplen 48 px |
| A2 | Etiquetas accesibles en controles interactivos (`accessibilityLabel`/`accessibilityRole`) | **Verificado** en componentes | `TouchActionButton.tsx:146-147`, `TouchHoldButton.tsx:107-108`, `GestureActionButton.tsx:116-117`, `TouchVirtualJoystick.tsx:213-214` (`adjustable`), `VirtualJoystick.tsx:214-215`; tests en `src/components/controls/__tests__/`. Pendiente: auditoría de que cada pantalla de los 3 juegos pasa etiquetas concretas |
| A3 | Reducción de estimulación visual (destellos, shake, partículas) | **Verificado** el mecanismo; **parcial** su exposición en UI | `src/games/shared/rendering/JuiceOrchestrator.ts`: `setJuiceLevel(level, lowStimulationMode)` (línea 409) limita el nivel a 0–1.5 y `level === 0` activa baja estimulación (411-412); suprime shake y telegraphs (285, 299) y reduce opacidad a 0.4 en ese modo (235). Cableado en Asteroids (`AsteroidCollisionSystem`, `AsteroidInputSystem`) y Platformer (`PlatformerStompSystem`, `PlatformerGame`). Racing: sin evidencia de cableado directo localizada → verificar |
| A4 | Respeto de «reducir movimiento» y contraste alto donde el tema lo soporta | **Parcial** | `src/games/shared/rendering/sumi-e/SumiEPerformance.ts`: `resolveSumiERenderSettings` (88-101) desactiva mist/partículas/parallax con `reduceMotion` y sube `alphaScale` a 1.25 con `highContrast`; `contrastColors` (141) define par tinta/papel de alto contraste. Es el tema sumi-e de Platformer; no se ha verificado que la preferencia del sistema se propague a los tres juegos |
| A5 | Contraste de texto/UI ≥ 4.5:1 (AA) y ≥ 3:1 en texto grande e iconos | **Pendiente — requisito a verificar, no cumplido** | No hay medición de contraste en el repo para los temas de los tres juegos. Medir cada tema (`classic`/`iceberg` en Asteroids, `classic`/`sumi-e` en Platformer, `classic` en Micro Racers) y registrar ratios antes de declarar AA |
| A6 | No depender del color como único canal de información | **Pendiente** | Sin auditoría específica localizada. Requisito: comprobar zonas de superficie en Micro Racers (`RacingSurfaceSystem`: grip/speed por zona) y estados en Asteroids/Platformer tengan refuerzo de forma/texto/movimiento |
| A7 | Texto escalable con el ajuste del sistema y sin recorte | **Pendiente** | No se encontró lectura de `fontScale`/`allowFontScaling` en src/components/controls ni en los targets. Verificar a 200% en web/móvil |
| A8 | Alternativas de entrada: teclado/mando operativos además de táctil | **Pendiente** | Los sistemas de entrada de los targets (`AsteroidInputSystem`, `PlatformerInputSystem`, `RacingInputSystem`) no muestran uso de `Keyboard`/`Gamepad` en el código inspeccionado; la entrada verificada es táctil (controls) más el `TouchInputState` compartido. Verificar si la capa común (`packages/core/src/input/`) los expone por juego |
| A9 | Remapeo de controles | **Pendiente** | No existe remapeo por el jugador en el código inspeccionado (los hits de «remap» son la zona muerta del joystick y paletas). Requisito futuro; no prometer en tienda |
| A10 | Avisos de destellos/fotosensibilidad (umbral WCAG 2.3.1) | **Pendiente** | Existe `JuiceOrchestrator` con telegraphs y shake; sin auditoría de flashes ni límites. Mitigado parcialmente por A3 si el ajuste llega a UI |
| A11 | Foco visible y navegación por teclado en web | **Pendiente** | Sin verificación en navegador localizada para los tres targets |

## Matriz por plataforma

| Criterio | Web | Android | iOS |
| --- | --- | --- | --- |
| A1 tamaños táctiles | Verificado (componentes) / parcial (Asteroids) | Verificado (componentes) / parcial (Asteroids) | Verificado (componentes) / parcial (Asteroids) |
| A2 etiquetas a11y | Parcial | Parcial | Parcial |
| A3 baja estimulación | Parcial | Parcial | Parcial |
| A4 reducir mov. / alto contraste | Pendiente | Pendiente | Pendiente |
| A5 contraste medido | Pendiente | Pendiente | Pendiente |
| A6 información no solo-color | Pendiente | Pendiente | Pendiente |
| A7 escalado de texto | Pendiente | Pendiente | Pendiente |
| A8 teclado/mando | Pendiente | N/A candidato | N/A candidato |
| A9 remapeo | Pendiente (no implementado) | Pendiente (no implementado) | Pendiente (no implementado) |
| A10 fotosensibilidad | Pendiente | Pendiente | Pendiente |
| A11 foco web | Pendiente | N/A | N/A |

«Verificado (componentes)» significa que el mecanismo existe y está probado
en tests de componentes; no equivale a verificado en dispositivo, coherente
con el estado «NOT VERIFIED» de plataformas en `release-targets.json`.

## Plan de verificación mínimo (antes de declarar AA)

1. Medir contraste de cada tema (A5) y adjuntar ratios.
2. Pasar los tres juegos con lector de pantalla (VoiceOver/TalkBack/web) y
   registrar A2 por pantalla.
3. Probar A7 al 200% y A1 en Asteroids (overlay móvil).
4. Confirmar que el ajuste A3/A4 es alcanzable desde la UI de cada juego y
   que respeta la preferencia del sistema operativo.
5. Auditar A6 y A10 con gameplay real en las tres plataformas.
