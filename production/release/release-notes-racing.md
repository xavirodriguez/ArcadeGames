# Notas de release — Micro Racers (`racing`)

> **Versión: Unreleased.** No se asigna número de versión: la fuente de
> verdad de versión por producto está pendiente de decisión del PO (véase
> «Versioning note» en `CHANGELOG.md`). Estado del producto según
> `production/release/release-targets.json`: `NOT RELEASED`; plataformas web,
> Android e iOS: `NOT VERIFIED`.
>
> Funcionalidades listadas desde el código real en `src/games/racing`
> (rama `fix/3games`, HEAD `82cdc3206`, 2026-12-12). El manifest declara
> explícitamente `usesNetwork: false` («single-player vs IA únicamente»).

## Funcionalidades

- Carreras arcade para un jugador contra IA, offline
  (`usesNetwork: false` en `production/release/release-targets.json` y valor
  por defecto del manifest en `src/manifests/all-manifests.ts:29`).
- **6 circuitos** definidos en `src/games/racing/config/tracks/`
  (Breakfast Table Dash, Billiard Table Championship, Cosmic Nebula Grand
  Prix, Garden Circuit, Desk Labyrinth, Space Speedway), con waypoints,
  muros, zonas de superficie y obstáculos por circuito
  (`TrackSpec` parseado en `src/games/racing/RacingGame.ts`).
- Carreras por vueltas: **3 vueltas por defecto** (`TOTAL_LAPS: 3` en
  `src/games/racing/config/racing.json`), cuenta atrás, cronometraje de
  vuelta y mejor vuelta (`RacingState`/`Lap` en `EntityFactory.ts`, sistema
  `LapSystem`).
- Sistemas de gameplay: input de conducción, IA de vehículos con
  personalidades por dificultad (`aiPersonality.ts`, `VehicleAISystem`),
  colisiones, muros, superficies/zonas con modificadores de agarre y
  velocidad (`RacingSurfaceSystem`) y partículas
  (`src/games/racing/systems/`).
- Cámara que sigue al jugador con look-ahead (fix verificado el 2026-12-06,
  commit `27391ea9c`).
- Controles táctiles en la pantalla del juego: joystick virtual y botones de
  acción/marcha ≥ 48 px (`src/app/racing/index.tsx:271,293,307`).

## Limitaciones conocidas (verificables en el repo)

- Plataformas **NOT VERIFIED** y producto `NOT RELEASED` en
  `production/release/release-targets.json`.
- Iconos de la identidad de app no presentes en el repo
  (`iconsExist: false`, bloqueador B002 del manifest).
- `assetPolicy.status: UNKNOWN`: no hay assets específicos de Micro Racers en
  `design/assets/asset-manifest.md` (pendiente de auditoría, B003).
- Localización declarada `en`/`es` con estado `UNKNOWN` en el manifest.
- Sin `easProjectId` asignado en el manifest de release (`null`).
- El multijugador head-to-head está fuera de alcance para esta release
  según la nota del manifest; el sistema `HeadToHeadStateSystem` existe en
  el código pero no forma parte del producto configurado offline.
- No se encontró cableado directo del nivel de juice/modo de baja
  estimulación en este módulo (a diferencia de Asteroids/Platformer);
  pendiente de verificar (véase `design/accessibility-requirements.md`, A3).
