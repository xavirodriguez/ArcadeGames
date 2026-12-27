# Política de privacidad — ArcadeKernel

> **DRAFT — pendiente de revisión y aprobación humana.** Este documento
> describe únicamente hechos verificables en el código inspeccionado en la
> rama `fix/3games` (HEAD `82cdc3206`, 2026-12-12). No es un documento legal
> aprobado ni ha sido revisado por un asesor jurídico. Todo lo que no pudo
> respaldarse con evidencia de búsqueda se marca como «sin verificar».

## 1. Alcance

ArcadeKernel es una colección de juegos arcade. Los tres productos de release
(Asteroids, Platformer y Micro Racers, véase
`production/release/release-targets.json`) declaran `usesNetwork: false`:
Asteroids en `src/manifests/asteroids.ts:20` y Platformer/Micro Racers por el
valor por defecto `false` del helper en `src/manifests/all-manifests.ts:29`
(`opts.usesNetwork ?? false`; el único manifest con red es Pong,
`all-manifests.ts:45`). Micro Racers lo declara además de forma explícita en
`release-targets.json` (`usesNetwork: false`, «single-player vs IA
únicamente»).

Matiz verificado: el código de Asteroids contiene una ruta multijugador
optativa (`isMultiplayer`, por defecto `false` en
`src/games/asteroids/AsteroidsGame.ts:165`, y transporte
`AsteroidsSnapshotIngressTransport` en la misma clase) y el repo contiene un
servidor Colyseus (`server/`, salas en `server/src/*Room.ts`). Esa ruta está
**apagada por defecto** y **no forma parte de los tres targets declarados
offline**. Si una futura release habilitara red, esta política debería
revisarse antes de publicar.

## 2. Datos tratados (verificado en código)

Los tres productos guardan datos **solo en el dispositivo**, mediante
`@react-native-async-storage/async-storage` (dependencia presente en
`package.json`). No se encontró en el código inspeccionado ninguna llamada
que transmita estos datos a un servidor para los tres targets.

| Dato | Dónde (evidencia) | Cuándo |
| --- | --- | --- |
| Perfil de jugador: `playerId` (UUID v4 generado en el dispositivo), nombre visible (máx. 20 caracteres, editable por el jugador), XP, nivel, paletas/estelas desbloqueadas y activas, estadísticas acumuladas (asteroides destruidos, tiempo de juego, etc.), logros y progreso de historia | `src/services/PlayerProfileService.ts` (clave `player:profile`, línea 34; esquema Zod líneas 14-32; UUID vía `src/utils/uuid.ts`) | Asteroids (`src/app/asteroids/index.tsx:67`) y Platformer (`src/app/platformer/index.tsx:136`) cargan/actualizan el perfil vía `PlayerProfileService` |
| Reto diario local (juego, fecha UTC `YYYYMMDD`, puntuación, semilla, contador) | `src/services/DailyChallengeService.ts` (clave `daily:<gameId>:<fecha>`); banner en `src/app/asteroids/index.tsx:730` | Asteroids |
| …otros servicios de `src/services/` con la misma mecánica (idioma `settings:locale`, mute de audio `settings:audio_muted`, mutadores `settings:mutators_enabled`, persistencia genérica y puntuaciones máximas en `src/hooks/useHighScore.ts`) existen en el paquete de la app | `src/services/*.ts` (imports de `AsyncStorage`, no de red) | Verificado como código presente; su uso por cada target concreto se indica donde hay evidencia de import en la entrada del target |
| Micro Racers | Sin evidencia de import de `PlayerProfileService` ni de los servicios anteriores en `src/app/racing/` (verificado por búsqueda) | «Sin verificar» si persiste estado por otra vía compartida |

## 3. Red

- Los tres targets declaran `usesNetwork: false` (evidencia en §1). No se
  encontraron llamadas `fetch(` ni clientes HTTP en
  `src/games/asteroids`, `src/games/platformer`, `src/games/racing` ni en las
  entradas `src/app/{asteroids,platformer,racing}` (búsqueda verificable;
  únicos hits de «Colyseus» en el target: comentario y transporte dormido de
  Asteroids, y un test `AsteroidsMultiplayer.test.ts`).
- **Configuración declarada de plataforma (sin verificar en runtime):**
  `app.json` declara `updates.enabled: true` con
  `checkAutomatically: ON_LOAD` (expo-updates) y el plugin
  `expo-secure-store`. En el código inspeccionado de `src/` y `packages/` no
  se encontró **ningún uso** de `SecureStore` (la única mención es la lista
  de plugins en `app.config.ts:53`) ni llamadas a la API de `expo-updates`.
  Por tanto: no se afirma cifrado de guardados, y el posible contacto con
  infraestructura Expo/EAS en tiempo de ejecución queda **sin verificar**
  hasta ejecutar un build.

## 4. Telemetría y analytics de terceros

- **No se encontró telemetría de terceros en el código inspeccionado.**
  Evidencia: búsqueda de `sentry|posthog|amplitude|mixpanel|firebase|
  crashlytics|segment|analytics` en todos los `package.json`
  (raíz, `packages/*`, `server/`) sin resultados (exit 1), y en
  `src/`, `packages/`, `server/`, `app.config.ts`, `app.json` sin imports de
  SDKs de analytics/crash-reporting (los únicos hits de «amplitude» son
  variables matemáticas de animación, p. ej.
  `src/games/racing/aiPersonality.ts`).
- Las menciones a Sentry/PostHog en
  `production/releases/launch-checklist-2026-12-09.md` (§1, §5) y en
  `production/release/release-checklist-v0.1.0.md` (Store & Legal,
  Infrastructure) son ítems **sin marcar** de checklists de planificación, no
  integraciones existentes.

## 5. Servicios de terceros

- Expo/EAS: el proyecto usa Expo (`app.json`, `app.config.ts`, dependencias
  `expo-*` en `package.json`) y declara proyecto EAS
  (véase `extra.eas.projectId` en `app.json` y las notas por target en
  `release-targets.json`). Qué datos intercambia Expo/EAS con el cliente en
  runtime para estos targets: **sin verificar** (no ejecutado).
- Publicar esta política en una URL accesible y enlazarla desde las fichas de
  tienda sigue siendo un ítem abierto en ambos checklists de release.

## 6. Tus derechos y control

- Los datos del §2 residen en tu dispositivo y puedes borrarlos desinstalando
  la app o borrando sus datos desde los ajustes del sistema (mecanismo del
  sistema operativo; esta app no ofrece una pantalla de borrado verificada en
  el código de los targets inspeccionados).
- El `playerId` es un UUID aleatorio generado localmente (`src/utils/uuid.ts`,
  Web Crypto / `expo-crypto`); no hay evidencia de que se use para identificar
  al jugador ante terceros en estos targets, pero esta afirmación queda
  limitada a lo inspeccionado.

## 7. Pendiente de revisión humana

- Revisión legal (GDPR/CCPA y equivalentes) antes de cualquier publicación.
- Verificación en runtime de expo-updates/EAS y de si se envía el perfil.
- Confirmar si el nombre visible se muestra en algún contexto compartido.
- Decisión sobre la ruta multijugador dormida de Asteroids: debe quedar
  fuera de los artefactos de release o esta política debe reescribirse.

*Última revisión del borrador: 2026-12-12 · Estado: DRAFT.*
