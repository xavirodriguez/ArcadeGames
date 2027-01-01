# Changelog — ArcadeKernel

Todos los cambios notables de este proyecto se documentan en este archivo.

El formato se basa en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/),
y este proyecto se adhiere (pendiente de decisión del PO, véase la nota de
versionado) a [Semantic Versioning](https://semver.org/lang/es/).

> **Nota de método (verificable):** este changelog recoge el historial del
> proyecto sobre la rama `master` (última consolidación documental sobre
> `cf145bee`, 2027-01-01; base histórica inicial `01a5ac034` del 2026-07-27 y
> corte previo en `fix/3games` `82cdc3206`, 2026-12-12). No existen tags de
> release en el repositorio (`git tag` no devuelve ninguno), por lo que no se
> inventan versiones ni fechas de release: todo el trabajo posterior al último
> hito identificable se recoge en `Unreleased`.

## Versioning note — contradicción v1.0.0 (dry-run) vs v0.1.0 (alpha)

Existen dos documentos de release con versiones incompatibles. Este changelog
**no los reescribe ni elige uno por su cuenta**; registra el hecho y deja la
decisión al PO:

- `production/release/launch-checklist-2026-12-09.md` (generado el
  2026-12-09) declara `Version: 1.0.0` y `Target Launch: 2026-12-09
  (DRY RUN — not yet written to disk until confirmed)`. Es un checklist de
  ensayo (dry-run) con el veredicto «NOT READY», no una release publicada.
  Coincide con el campo `version` del workspace raíz (`package.json`,
  `app.json`), que es la versión del paquete privado `asteroides`, no un tag
  de release.
- `production/release/release-checklist-v0.1.0.md` declara `v0.1.0
  (Internal Alpha)`, rama `release/v0.1.0`, fecha tentativa 2026-12-20,
  estado `PLANNING`. Es un plan de alpha interna, posterior al dry-run de
  v1.0.0.

Qué significa cada una según los propios documentos: v1.0.0 es el objetivo
de un dry-run de lanzamiento que se declaró NOT READY; v0.1.0 es el objetivo
de una alpha interna en planificación. Ninguna corresponde a un tag real
(no hay tags) ni a un artefacto publicado identificado en el repo.

**Pendiente de decisión/aprobación del PO:** cuál es la fuente de verdad de
versión por producto (Asteroids, Platformer, Micro Racers son tres productos
independientes según `production/release/release-targets.json`). Hasta esa
decisión, las release notes por producto usan la sección `Unreleased` y este
changelog no asigna números de versión a releases.

## [Unreleased]

### 2026-12-13 — 2027-01-01

- **Changed (docs & architecture):** consolidación documental de ArcadeKernel
  (limpieza de duplicados, reconstrucción de índices de historias/épicas,
  unificación de `production/release/`, mapa central `docs/README.md` y
  registro ADR).
- **Added (content & engine):** completada la migración de contenido
  `arcade-esteroids` (`EP-010`: `shogun`, `streets` y niveles de `asteroids`),
  hardening de contratos de audio, replay (`ReplayEnvelopeV2`), trails Skia y
  auditoría de limpieza Knip (`#1347`).

### 2026-12-12

- **Fixed (core):** restaurada la resimulación determinista de rollback
  (`82cdc3206` — «fix(core): restore deterministic rollback resimulation»).
- **Fixed (3games):** unificados los transforms de viewport y cámara
  (`c6192a45a`), tras documentar el diagnóstico del contrato de renderizado
  PR-A (`1f79b3d72`, `9f5e6ee8b`).

### 2026-12-11

- **Added (release):** roadmap ejecutable de readiness de release y plan de
  tres productos independientes (`e727e0053`, `1f7478997`); ejemplos de gate
  alineados con los tres targets (`5350f74ed`).
- **Added (QA):** informe de sign-off de QA de sprint-001-foundation
  (`725e3d172`) y plan de QA de sprint-001 (`15089ce85`).
- **Merged:** PR #1270 y #1271 (`roadmap/release-readiness-2026-12`,
  `fix/polish-details`).

### 2026-12-09

- **Fixed (F0):** consolidación de GameplayFreeze, paridad de bootstrap,
  esquema de InputFrame y ring buffer de red (`6d0a05f0e`).
- **Merged:** PR #1265 (`fix/sound-asset`).

### 2026-12-07

- **Added (HUD):** `HudAlertRail` y conversión del header de
  `GameLayoutShell` a columna de flujo (`4ac004be2`); migración del HUD de
  misión de Asteroids a `HudAlertRail` (`945cc3e88`); `BackButton` en el
  slot superior derecho para los juegos piloto (`f5053ef7d`).
- **Added (core):** helper `getWorldSize` leyendo las dimensiones de
  `GameConfig` (`7391d48c3`) y su uso en spawn/respawn de Asteroids y
  Geometry Wars (`5541f57e6`, `473c3aa82`).
- **Merged:** PR #1258, #1261, #1263, #1264 (shell-geometry-hooks,
  HUD alert rail, world-size-spawn, platformer-camera).

### 2026-12-06

- **Added (core):** `SeededRandom` (Xoshiro128**) con snapshots
  `rngVersion` y migración del RNG del `World` (`e808a5e4f`, `7a80cbe1e`).
- **Fixed (racing):** la cámara sigue al jugador con look-ahead
  (`27391ea9c`).
- **Added (harness):** contabilidad de semillas fallidas y métricas de
  calidad de decisión con tests de regresión (`56b5da4e5`).

### 2026-12-05

- **Fixed (core):** `reclaimEntity`/`removeEntity` idempotentes para evitar
  doble release del pool de componentes (`6f324b74d`); la fragmentación de
  Asteroids reduce `splitCount` de 2 a 1 en el mismo commit.
- **Refactored (theme):** centralización de tokens HUD/overlay y eliminación
  de literales de color (`7073e7fe4`).

### 2026-12-01 a 2026-12-04

- **Added (motion/core):** helper compartido `smoothstep` normalizado y
  canales de escala visual componibles de Juice independientes de la escala
  base (`24714fb98`, `e337e302a`, `4319a2295`).
- **Fixed (outrun):** guarda ante estado de carrera ausente al reanudar
  (`68c3c6914`).
- **Added (CI):** selección conservadora de tests afectados (`9f5082a26`).

### 2026-11-30

- **Added (platformer):** setpieces distintivos de campaña
  (`244fe7756` y precedentes en la misma línea).
- **Fixed (hitandrun):** la animación de hurt se conserva durante el stagger
  (`f404b0404`).

### 2026-07-27 a 2026-11-29 (historial previo)

- El repositorio contiene 5110 commits desde el commit inicial
  `01a5ac034` («init», 2026-07-27). Este changelog nace en 2026-12-12 y no
  reescribe retroactivamente ese historial: las secciones anteriores se
  poblarán, si el PO lo decide, a partir de los propios mensajes de commit.
  Los hechos verificables de ese tramo incluyen la extracción de la lógica
  arcade fuera del core con registries de blueprints (`78fe49b16`,
  2026-07-28) y la documentación inicial del GDD del motor
  (`8d46410fe`, 2026-07-28).

[Unreleased]: https://github.com/xavirodriguez/ArcadeGames/commits/fix/3games
