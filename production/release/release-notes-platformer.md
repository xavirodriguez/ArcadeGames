# Notas de release — Platformer

> **Versión: Unreleased.** No se asigna número de versión: la fuente de
> verdad de versión por producto está pendiente de decisión del PO (véase
> «Versioning note» en `CHANGELOG.md`). Estado del producto según
> `production/release/release-targets.json`: `NOT RELEASED`; plataformas web,
> Android e iOS: `NOT VERIFIED`.
>
> Funcionalidades listadas desde el código real en `src/games/platformer`
> (rama `fix/3games`, HEAD `82cdc3206`, 2026-12-12). Identidad declarada
> offline por el valor por defecto de `src/manifests/all-manifests.ts:29`.

## Funcionalidades

- Plataformas en 2D para un jugador con progresión por niveles: nivel de
  incorporación (onboarding) y campaña de 4 niveles, más el conjunto
  «locomotion» (`src/games/platformer/levels/LevelCatalog.ts`,
  `level-onboarding.json`, `level-01…04.json`, `locomotion-campaign.json`).
- Mecánicas implementadas como sistemas dedicados
  (`src/games/platformer/systems/`): dash, salto en pared (wall jump),
  stomp sobre enemigos, daño, meta de nivel (`PlatformerGoalSystem`) y
  segmentos de onboarding con pistas (`OnboardingHintSystem`,
  `OnboardingSegmentSystem`).
- Setpieces distintivos de campaña añadidos en la línea de trabajo de
  niveles 02-04 (commits `244fe7756` y siguientes, 2026-11-30).
- Dos temas visuales («mods»): **classic** y **sumi-e**
  (`src/games/platformer/mods/classic/ClassicTheme.ts`,
  `mods/sumi-e/SumiETheme.ts`). El tema sumi-e dispone de ajustes de
  movimiento reducido y alto contraste a nivel de motor de render
  (`src/games/shared/rendering/sumi-e/SumiEPerformance.ts`; véase
  `design/accessibility-requirements.md`, criterio A4).
- Controles táctiles directos en la pantalla del juego: zonas de arrastre y
  botones de acción ≥ 48 px (`src/app/platformer/index.tsx:1081,1109,1137`).
- Perfil de jugador local compartido (nombre visible editable, XP, cosméticos
  y estadísticas) vía `PlayerProfileService`
  (`src/app/platformer/index.tsx:136,143`); datos guardados en el dispositivo
  (véase `PRIVACY.md`).

## Limitaciones conocidas (verificables en el repo)

- Plataformas **NOT VERIFIED** y producto `NOT RELEASED` en
  `production/release/release-targets.json`.
- GDD pendiente: el manifest declara `gddStatus: PENDIENTE — a cargo de
  game-designer` y `gddVersion: null` para este producto.
- Iconos de la identidad de app no presentes en el repo
  (`iconsExist: false`, bloqueador B002 del manifest).
- `assetPolicy.status: UNKNOWN`: los assets de Platformer en
  `design/assets/asset-manifest.md` figuran como `Needed` (no aprobados).
- Localización declarada `en`/`es` con estado `UNKNOWN` en el manifest.
- Sin `easProjectId` asignado en el manifest de release (`null`).
