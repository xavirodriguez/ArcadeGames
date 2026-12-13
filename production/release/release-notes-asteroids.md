# Notas de release — Asteroids

> **Versión: Unreleased.** No se asigna número de versión: la fuente de
> verdad de versión por producto está pendiente de decisión del PO (véase
> «Versioning note» en `CHANGELOG.md`). Estado del producto según
> `production/release/release-targets.json`: `NOT RELEASED`; plataformas web,
> Android e iOS: `NOT VERIFIED`.
>
> Funcionalidades listadas desde el código real en `src/games/asteroids`
> (rama `fix/3games`, HEAD `82cdc3206`, 2026-12-12).

## Funcionalidades

- Arcade espacial para un jugador (declarado offline:
  `usesNetwork: false` en `src/manifests/asteroids.ts:20`), con entrada
  táctil mediante overlay móvil (`src/app/asteroids/index.tsx`) y sistemas de
  input, colisión, estado de juego, colección magnética y de recursos y
  spawn seguro (`src/games/asteroids/systems/`).
- Dos mods visuales/jugables seleccionables: **classic** e **iceberg**
  (`src/games/asteroids/mods/classic/`, `mods/iceberg/`; registro en
  `mods/gameplayRegistry.ts` y `mods/registry.ts`).
- **12 mini-misiones** definidas en `src/games/asteroids/AsteroidsMissions.ts`
  (p. ej. Rey del Caos, Supervivencia Extrema, Contra el Reloj, Escudo
  Perfecto).
- Economía y mejoras: catálogo y aplicación de upgrades en
  `src/games/asteroids/economy/` (`UpgradeCatalog.ts`, `UpgradeApplier.ts`).
- Encuentros de historia en `src/games/asteroids/story/` (Kepler y ruta de
  escape).
- Perfil de jugador local (XP, nivel, cosméticos, estadísticas) y reto
  diario, mediante `PlayerProfileService` y `DailyChallengeBanner` en la
  pantalla del juego (`src/app/asteroids/index.tsx:67,730`); los datos se
  guardan en el dispositivo (véase `PRIVACY.md`).
- Retroalimentación visual con Juice (hit-stop e impactos) en los sistemas
  de colisión e input (mecanismo compartido
  `src/games/shared/rendering/JuiceOrchestrator.ts`, con nivel de juice y
  modo de baja estimulación).

## Limitaciones conocidas (verificables en el repo)

- Plataformas **NOT VERIFIED** y producto `NOT RELEASED` en
  `production/release/release-targets.json`.
- Iconos de la identidad de app no presentes en el repo
  (`iconsExist: false`, bloqueador B002 del manifest).
- `assetPolicy.status: UNKNOWN`: pendiente la auditoría de assets (B003).
- Localización declarada `en`/`es` con estado `UNKNOWN` en el manifest.
- Existe código multijugador (Colyseus) dormido en el módulo
  (`AsteroidsGame.ts`), pero el target de release lo declara offline; no es
  una funcionalidad del producto tal como está configurado.
