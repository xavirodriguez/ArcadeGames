# Build Matrix — 2026-12-12 (AGENT 5, Builds & Platform Verification, Fase 1)

**Commit probado (worktree):** `dd384f9037ae57d63a7adc70c370e8bcf6ab8a00`
(`docs(release): tracking update - B002 closed, Asteroids gate PASS, B003 partial`)
**Fecha/hora de ejecución:** 2026-12-12 ~23:46–23:58 CET (UTC 22:58)
**Método:** worktree temporal limpio en el SHA esperado, retirado tras capturar la evidencia.
Sin builds desde el árbol principal, sin commit/push/cambio de rama por este agente.

> **Discrepancia de HEAD detectada y registrada (no oculta):** al iniciar esta tarea el
> HEAD del repo principal ya no era `dd384f903`, sino `1ee934b63` ("fixes", 25 ficheros
> vertical-shmup/docs de la sesión concurrente, commiteado 23:44). Durante los builds
> el HEAD principal avanzó otra vez a `9861cf67d` (docs QA de otra sesión). Por eso el
> worktree se creó explícitamente en el SHA esperado `dd384f903` (HEAD esperado del
> encargo) y no en el HEAD móvil del principal: el diff `dd384f903..1ee934b63` no toca
> `app.config.ts`, rutas de los 3 productos ni configuración de build (solo
> `src/games/vertical-shmup/*` y docs de producción), pero los artefactos de abajo
> corresponden a `dd384f903`, no a `1ee934b63`/`9861cf67d`. El coordinador debe
> revalidar si integra sobre un HEAD posterior.

---

## AGENT 5b — Fix identidad/arranque directo web (Fase 1), 2026-12-13 ~00:50 CET

**HEAD al re-exportar:** `9861cf67db8ba299b1cb3782bc1201681a084d14` (rama `fix/3games`).
La evidencia inicial (§1–§6 siguientes) fue generada por AGENT 5 en `dd384f9037ae57d63a7adc70c370e8bcf6ab8a00`;
la evidencia de esta sección es del HEAD actual, en el árbol principal, **con el WIP concurrente
sin commitear de la sesión vertical-shmup presente** (no tocado por este agente; ver §7b «Aislamiento»).
El coordinador debe revalidar los exports sobre el árbol integrado/limpio antes del gate final.

### Matriz 3×3 nueva (post-fix)

| Producto | Web | Android | iOS |
|---|---|---|---|
| Asteroids (`asteroids`) | **PASS (subconjunto verificado: export, título servido+runtime, favicon, HTTP, redirect en navegador)** | **NOT VERIFIED** (BLOCKED: credenciales/dispositivo) | **NOT VERIFIED** (BLOCKED: credenciales/dispositivo) |
| Platformer (`platformer`) | **PASS (mismo subconjunto verificado)** | **NOT VERIFIED** (BLOCKED: credenciales/dispositivo) | **NOT VERIFIED** (BLOCKED: credenciales/dispositivo) |
| Micro Racers (`racing`) | **PASS (mismo subconjunto verificado)** | **NOT VERIFIED** (BLOCKED: credenciales/dispositivo) | **NOT VERIFIED** (BLOCKED: credenciales/dispositivo) |

El PASS web cubre únicamente: `expo export` exit 0 ×3, `<title>` servido correcto en `/` y `/<id>/`,
favicon servido derivado del PNG de cada juego, HTTP 200, y navegación `/` → `/<id>` con título
correcto en Chromium headless (Playwright, sin instalar nada). **No** cubre: cold-start en dispositivo,
paridad Canvas/Skia en runtime, ni builds EAS. Limitación declarada y no oculta: cada bundle sigue
conteniendo las 24 rutas del arcade (la redirección por `EXPO_PUBLIC_GAME_ID` es de runtime; no hay
pruning por juego del grafo de rutas).

### Cambios del fix (propiedad AGENT 5b)

1. **`src/app/+html.tsx` (nuevo):** documento raíz Expo Router (`html/head/body` + `ScrollViewStyleReset`)
   con `<title>` derivado de `process.env.EXPO_PUBLIC_GAME_ID` (mapa asteroids/platformer/racing →
   Asteroids/Platformer/Micro Racers; fallback `ArcadeKernel`). Hallazgo en navegador real: Expo inyecta
   además un `<title data-rh="true">` **vacío y primero** en el HTML estático, y el navegador usa el
   primer `<title>` → título efectivo `""` pese al segundo `<title>` correcto. Por eso el mismo título
   se registra también vía `expo-router/head` (`<Head><title>…`) dentro de `<body>`, lo que rellena el
   título helmet en todas las rutas sin tocar `_layout.tsx` (fuera de propiedad).
2. **`src/app/index.tsx` (solo redirección):** si el env inlineado ∈ {asteroids, platformer, racing},
   el default export devuelve `<Redirect href="/<id>"/>` **antes** de montar el menú; la lectura del env
   es pura (sin hooks) y el componente del menú (`ArcadeHomeScreen`, antes `HomeScreen`) conserva intactos
   hooks, lista `GAMES` y estilos. Sin env → menú arcade sin cambios.
3. **`src/manifests/all-manifests.ts`:** helper `m()` acepta opción opcional `favicon`; se pasa solo en
   `asteroidsManifest`/`platformerManifest`/`racingManifest`
   (`./assets/icons/<id>-favicon.png`). El resto de juegos no declara `favicon` → fallback arcade actual.
   El tipo `GameIcons.favicon?` ya existía (`src/manifests/types.ts:38`): **sin cambio en tipos**.
4. **`app.config.ts`: sin cambios.** Verificado el cableado existente (`resolveIcon(manifest.icons.favicon, …)`
   en la rama por juego): `expo config --type public` muestra por juego
   `web.favicon = ./assets/icons/<id>-favicon.png` en los 3 targets, el fallback
   `./public/images/favicon.png` en `pong` (sin favicon declarado) y en la config arcade sin env.

### Comandos exactos de re-export (salida fuera del repo)

```sh
EXPO_PUBLIC_GAME_ID=asteroids  NODE_OPTIONS="--max-old-space-size=4096" pnpm exec expo export --platform web --clear --output-dir /private/var/folders/kk/7h0y8k011r5_njtmv0l2x_bc0000gn/T/opencode/dist-asteroids   # exit 0 (reintento; ver nota)
EXPO_PUBLIC_GAME_ID=platformer NODE_OPTIONS="--max-old-space-size=4096" pnpm exec expo export --platform web --clear --output-dir /private/var/folders/kk/7h0y8k011r5_njtmv0l2x_bc0000gn/T/opencode/dist-platformer # exit 0 (tras 1er intento fallido por WIP ajeno, ver nota)
EXPO_PUBLIC_GAME_ID=racing     NODE_OPTIONS="--max-old-space-size=4096" pnpm exec expo export --platform web --clear --output-dir /private/var/folders/kk/7h0y8k011r5_njtmv0l2x_bc0000gn/T/opencode/dist-racing      # exit 0
```

**Desviación `--clear` (necesaria, verificada):** sin `--clear`, los exports de platformer/racing
reutilizaron la caché de Metro del primer build y el bundle contenía el literal inlineado
`"asteroids"` en los tres (platformer/racing byte-idénticos, como en la evidencia AGENT 5) → la
redirección habría ido al juego equivocado. Esos primeros exports se descartaron; con `--clear` cada
bundle contiene su propio literal de env (ver tabla). **Nota de intentos:** el primer intento
`--clear` de asteroids salió con exit 1 (salida truncada a la cola) y el primer intento de platformer
exit 1 con causa raíz capturada en log: el WIP concurrente de vertical-shmup importaba
`../systems/StageWaveDirectorSystem`, aún inexistente en ese instante; el fichero fue creado por la
otra sesión instantes después y el reintento salió exit 0. Este agente no tocó ese WIP; los tamaños de
bundle reflejan el estado del WIP en cada instante (el dist de asteroids se generó antes de que
existiera `StageWaveDirectorSystem.ts`).

### Evidencia por juego (post-fix)

| Evidencia | asteroids | platformer | racing |
|---|---|---|---|
| Exit `expo export --clear` | 0 | 0 | 0 |
| `<title>` servido (ambos títulos en `/` y `/<id>/`) | `<title data-rh="true">Asteroids</title>` + `<title>Asteroids</title>` | `Platformer` en ambos | `Micro Racers` en ambos |
| MD5 / tamaño `index.html` | `16bce36df7ca36e52f83cb448d767f1d`, 18.483 B | `776b7e9443f2b5c43f58ad17b20c7467`, 18.485 B | `55c2fae8f1fff4bc000bb2c9f95cf884`, 18.489 B |
| HTTP (`python3 -m http.server` + curl) | `/`, `/asteroids/`, `/favicon.ico` → 200; 1er título servido = `Asteroids` | idem, `Platformer` | idem, `Micro Racers` |
| Favicon servido (`/favicon.ico`, 14.510 B en los 3) | MD5 `17efb42a84deedf113b2323cd894b048` | MD5 `9627efdf612390ed31fe228cbf252dba` | MD5 `b3855410fc09257f2d6236f5dfadf9ae` |
| Fuente `assets/icons/<id>-favicon.png` | 2.178 B, MD5 `9c2a04fe5143e011ffccbad313bc7a81` | 344 B, MD5 `473d178d722ad3d8fb241add65207e7e` | 311 B, MD5 `0d6eff38c876b4c1b7b78b410c230054` |
| Equivalencia favicon | PNG 48×48 → ICO: píxeles **idénticos** (PIL, comparación exacta píxel a píxel src vs ico) | idéntico | idéntico |
| Bundle entry | `entry-01819ca3…js`, 7.976.103 B, env inlineado `"asteroids"` | `entry-bc9b016d…js`, 7.986.494 B, `"platformer"` | `entry-3376f358…js`, 7.985.655 B, `"racing"` |
| Artefacto total | 139.732.757 B, 271 ficheros | 139.743.190 B, 271 ficheros | 139.742.453 B, 271 ficheros |
| Rutas estáticas | 24 (limitación declarada: sin pruning por juego) | 24 | 24 |

- El MD5 del `favicon.ico` servido difiere del PNG fuente solo por el contenedor ICO (Expo convierte
  PNG→ICO); la equivalencia se verificó a nivel de píxel (48×48, igualdad exacta), no solo por MD5.
  El `favicon.png` en raíz del dist (621.769 B, idéntico en los 3) **no** es el enlazado
  (`<link rel="icon" href="/favicon.ico"/>`): se declara como residuo sin referencia de icono.
- `diff -qr dist-platformer dist-racing`: difieren (entries, favicon.ico, títulos/HTML, CSS hashes);
  los artefactos ya no son byte-idénticos. Igual para asteroids frente a ambos.
- **Navegador real (Chromium headless vía `@playwright/test` ya presente; navegadores preinstalados,
  nada instalado):** por cada dist se sirvió con `python3 -m http.server`, `goto /` →
  título inicial correcto (nombre del juego, no vacío), `waitForURL **/<id>` OK,
  URL final `/<id>`, título final correcto, **0 pageerrors**. Antes del fix de helmet, esta misma
  prueba mostraba título `""` y (por la caché sin `--clear`) redirect a `/asteroids` desde el dist
  de racing: ambas causas quedaron corregidas y reverificadas.

### Checks ejecutados por AGENT 5b

| Comando | Resultado |
|---|---|
| `pnpm run typecheck:app` | **PASS** (exit 0, sin errores) |
| `pnpm run release:validate` | **PASS** (`release-targets: OK (3 targets …)`) |
| `pnpm run release:gate` | **FAIL exit 1 — preexistente ajeno:** `required-assets assetPolicy.status=UNKNOWN` en platformer y racing (B003 en `release-targets.json`); todos los demás checks PASS, incluidos `icons` con favicon por juego |
| `pnpm run docs:check` | **PASS** (7/7 tests node + consistency check OK) |
| `pnpm exec jest --config src/games/shared/jest.config.cjs --runInBand src/games/shared/__tests__/ReleaseUIHygiene.test.ts` | **PASS** 3/3 |
| `pnpm run check:agent-guardrails` | **FAIL exit 1 — duplicación +10 (1361→1371) ajena probada:** ejecutado de nuevo con mis 3 ficheros revertidos temporalmente (patch guardado y restaurado) → mismo 1371/+10 idéntico; aportación de este fix = 0 líneas duplicadas. Coincide con el WIP concurrente de vertical-shmup en el árbol |

**Bloqueadores restantes (sin cambio):** navegador/dispositivo real nativo y EAS (sin credenciales),
`release:gate` en rojo por B003 (assets platformer/racing), ratchet de duplicación en rojo por WIP
vertical-shmup concurrente, bundle web con las 24 rutas (sin pruning por producto) y revalidación de
exports sobre árbol integrado limpio por el coordinador.

---

## Matriz 3×3 (evidencia original AGENT 5 en dd384f903 — histórica)

| Producto | Web | Android | iOS |
|---|---|---|---|
| Asteroids (`asteroids`) | **FAIL (título/identidad) · export PASS** | **NOT VERIFIED** (BLOCKED: credenciales/dispositivo) | **NOT VERIFIED** (BLOCKED: credenciales/dispositivo) |
| Platformer (`platformer`) | **FAIL (título/identidad) · export PASS** | **NOT VERIFIED** (BLOCKED: credenciales/dispositivo) | **NOT VERIFIED** (BLOCKED: credenciales/dispositivo) |
| Micro Racers (`racing`) | **FAIL (título/identidad) · export PASS** | **NOT VERIFIED** (BLOCKED: credenciales/dispositivo) | **NOT VERIFIED** (BLOCKED: credenciales/dispositivo) |

Lectura honesta de la celda web: el mecanismo de export **sí** funciona (exit 0, HTTP 200,
bundle > 0, referencias existentes), pero el criterio de aceptación del encargo
("el `<title>` corresponde al producto") **falla en los tres**: el título servido es vacío
en `/` y en `/<id>/`. Por eso la celda no es PASS. Tampoco es un PASS encubierto de
dispositivo: cold-start real y paridad Canvas/Skia en runtime son **NOT VERIFIED**
(ver §5); los tests de paridad de la suite Jest ya verde aportan solo evidencia estática
parcial y no se re-ejecutaron en este encargo de builds.

## 1. Entorno y comandos exactos

- Instalación (en el worktree, store pnpm reutilizado, sin dependencias nuevas):
  `pnpm install --frozen-lockfile` → completado ("Done in 1m 53s using pnpm v10.30.3";
  aviso `Ignored build scripts: sharp@0.34.5`, sin efecto en los exports).
- Expo: `pnpm exec expo --version` → `57.0.31` (exit 0).
  Flags validados con `pnpm exec expo export --help` (`--platform`, `--output-dir` existen).
- Builds web independientes y secuenciales (una por juego, desde el worktree):

  ```sh
  EXPO_PUBLIC_GAME_ID=asteroids  NODE_OPTIONS="--max-old-space-size=4096" pnpm exec expo export --platform web --output-dir dist-asteroids   # exit 0
  EXPO_PUBLIC_GAME_ID=platformer NODE_OPTIONS="--max-old-space-size=4096" pnpm exec expo export --platform web --output-dir dist-platformer  # exit 0
  EXPO_PUBLIC_GAME_ID=racing     NODE_OPTIONS="--max-old-space-size=4096" pnpm exec expo export --platform web --output-dir dist-racing      # exit 0
  ```

- Identidad Expo previa a los builds (`EXPO_PUBLIC_GAME_ID=<id> pnpm exec expo config --type public`, salida sin ANSI):
  asteroids → name `Asteroids`, slug `asteroids`, scheme `tinyaster-asteroids`, package/bundle `com.ensable.asteroids`, `extra.gameId=asteroids`;
  platformer → `Platformer`/`platformer`/`tinyaster-platformer`/`com.ensable.platformer`;
  racing → `Micro Racers`/`racing`/`tinyaster-racing`/`com.ensable.racing`.
  En los tres, `web.favicon` resuelve a `./public/images/favicon.png` (fallback arcade):
  ningún manifest define `favicon` (solo existe el campo opcional en `src/manifests/types.ts:38`),
  pese a existir `assets/icons/<id>-favicon.png` en disco.
  Los iconos nativos por juego sí resuelven (`assets/icons/<id>.png` existen, verificados en disco).

## 2. Evidencia por celda web

| Evidencia | asteroids | platformer | racing |
|---|---|---|---|
| Exit `expo export` | 0 | 0 | 0 |
| `dist-<id>/index.html` | existe, 18.450 B | existe, 18.450 B | existe, 18.450 B |
| MD5 de `index.html` y de `<id>/index.html` | ambos `b44a82a4d8fb646b897ae25f1653b8ef` (idénticos entre rutas) | ambos `8f3b5851dc175f6ad9238885eeb37efd` | ambos `8f3b5851dc175f6ad9238885eeb37efd` |
| Título servido (`<title>`) | `<title data-rh="true"></title>` → **vacío** | vacío | vacío |
| HTTP `GET /` (python http.server + curl) | 200 (curl `http_code=200`) | 200 | 200 |
| HTTP `GET /<id>/` | 200 | 200 | 200 |
| HTTP `GET /favicon.ico` | 200 | 200 | 200 |
| Bundle JS principal (`entry-*.js`) | 7.959.198 B | 7.958.377 B | 7.958.377 B |
| Otros JS | Crypto 10.406 B; index 123.307 B | Crypto 10.412 B; index 123.307 B | Crypto 10.412 B; index 123.307 B |
| CSS global | 50.842 B | 50.882 B | 50.882 B |
| Tamaño total del artefacto | 139.715.054 B (133,24 MiB), 271 ficheros | 139.714.279 B (133,24 MiB), 271 ficheros | 139.714.279 B (133,24 MiB), 271 ficheros |
| Rutas estáticas exportadas | 24 (las del arcade completo, incl. `/`, `/asteroids`, `/platformer`, `/racing`, …) | 24 (mismas) | 24 (mismas) |
| Referencias del `index.html` | `/favicon.ico`, CSS y JS del entry: **existen** en la salida (favicon.ico 14.510 B) | existen | existen |
| Otros assets en raíz del dist | `favicon.png` 621.769 B, `icon.png` 275.777 B, `splash.png` 1.395.051 B, `canvaskit.wasm` 8.076.553 B (idénticos en los tres) | idénticos | idénticos |

Smoke HTTP ejecutado por artefacto: servidor `python3 -m http.server <puerto>` (8761/8762/8763)
levantado dentro de cada `dist-<id>` en el worktree, `curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:<puerto>/`
→ `200` en los tres, más extracción del `<title>` servido (vacío, ver tabla); servidor detenido tras cada caso.
No se ejecutó navegador real: la hidratación JS/CanvasKit en cliente y cualquier título
runtime posterior quedan **NOT VERIFIED**.

## 3. Hallazgos de identidad web (causa del FAIL de título/identidad)

1. **Título vacío en todas las rutas.** El HTML estático contiene literalmente
   `<title data-rh="true"></title>` tanto en `/` como en `/<id>/`. Ningún producto se
   anuncia en el título servido. La verificación por título del encargo no puede darse por PASS.
2. **`EXPO_PUBLIC_GAME_ID` no filtra rutas ni arranque directo en web.** Los tres exports
   contienen las 24 rutas del arcade; `/` sirve el menú arcade
   (`src/app/index.tsx` = `HomeScreen`, `src/app/_layout.tsx` con `Stack.Screen name="index"` title "Arcade").
   No hay uso de `EXPO_PUBLIC_GAME_ID`/`extra.gameId` en `_layout.tsx`/`index.tsx` para redirigir
   al juego del producto (verificado por grep en el worktree). El juego sí es alcanzable en
   `/<id>/`, pero el artefacto raíz **no** abre directamente el juego: arranque directo desde `/`
   = **no verificado/falla por diseño actual**, no PASS.
3. **Platformer y Racing producen artefactos byte-idénticos.** `diff -qr dist-platformer dist-racing`
   sin diferencias; mismo MD5 de `index.html`, mismos hashes/tamaños de entry y CSS.
   El dist de Asteroids difiere solo en hashes/tamaños mínimos del primer build en frío
   (entry 7.959.198 vs 7.958.377 B; CSS 50.842 vs 50.882 B; su log muestra 2 avisos Babel
   `FrameTimeStats` que no bloquearon el exit 0). Es decir: en web, a fecha de `dd384f903`,
   "un build por juego" no produce tres productos web distinguibles.
4. **Favicon/icono web no son por juego.** `web.favicon` cae al fallback arcade (ver §1) y
   `dist-<id>/icon.png` es byte-idéntico en los tres (MD5 `5d4ea76ffa8a7cd6725373b36d8891cc`),
   distinto de `assets/icons/<id>.png`. No hay referencias rotas (favicon.ico referenciado existe),
   pero la identidad visual web es la del arcade, no la de cada producto.
5. Sin referencias rotas evidentes en el `index.html` de ningún dist (favicon, CSS y JS existen).

## 4. Android / iOS (EAS) — NOT VERIFIED / BLOCKED

No se ejecutó ningún build remoto (requieren credenciales Expo/servicios externos; en el
entorno no hay `EXPO_TOKEN`). Perfiles reales en `eas.json`: `development`, `preview`,
`production` (con `autoIncrement` y `channel: production`). Comandos que habría que ejecutar:

```sh
EXPO_PUBLIC_GAME_ID=asteroids  pnpm exec eas build --profile production --platform android
EXPO_PUBLIC_GAME_ID=asteroids  pnpm exec eas build --profile production --platform ios
EXPO_PUBLIC_GAME_ID=platformer pnpm exec eas build --profile production --platform android
EXPO_PUBLIC_GAME_ID=platformer pnpm exec eas build --profile production --platform ios
EXPO_PUBLIC_GAME_ID=racing     pnpm exec eas build --profile production --platform android
EXPO_PUBLIC_GAME_ID=racing     pnpm exec eas build --profile production --platform ios
```

Bloqueos adicionales ya documentados en `production/release/expo-audit-2026-12-11.md` §3/§6
y vigentes en `dd384f903`: platformer y racing tienen `easProjectId: null` en
`release-targets.json` y ningún manifest define `easProjectId`, por lo que
`app.config.ts:176` cae al proyecto arcade compartido `73fa3f33-9fb8-472b-a676-868aaac4e963`
para los tres (B-EAS-1: sin proyectos EAS por producto, el aislamiento OTA no está verificado).
Las seis celdas Android/iOS quedan **NOT VERIFIED**, nunca PASS.

## 5. Limitaciones — qué quedó NOT VERIFIED y por qué

- **Cold-start en dispositivo real: NOT VERIFIED.** Sin dispositivos Android/iOS en este entorno.
- **Paridad Canvas/Skia en runtime: NOT VERIFIED.** Sin ejecución en dispositivo/navegador;
  los tests de paridad de la suite Jest (ya verde según el coordinador; no re-ejecutados aquí)
  son solo evidencia estática parcial, no un PASS de dispositivo.
- **Título/arranque tras hidratación JS en navegador: NOT VERIFIED.** Solo se verificó el
  HTML servido estáticamente por HTTP (título vacío). No se afirma nada sobre un posible
  título runtime posterior a la hidratación.
- **Builds nativos EAS y envío a tiendas: NOT VERIFIED/BLOCKED** (sin credenciales; ver §4).
- **Jest / `pnpm run ci` / guardrails: no ejecutados en este encargo** (alcance AGENT 5 =
  builds de plataforma; no se modificó código en el worktree). No se declara ningún PASS de suite.
- La auditoría de assets y la de Expo del 2026-12-11 describen iconos ausentes (B002) que en
  `dd384f903` ya existen para identidad nativa; se citan solo como contexto histórico.

## 6. Aislamiento y limpieza

- Worktree temporal: `/private/var/folders/kk/7h0y8k011r5_njtmv0l2x_bc0000gn/T/opencode/build-wt`
  en `dd384f903`; todo build/render ocurrió dentro. Retirado con
  `git worktree remove --force <ruta>` (exit 0; `git worktree list` vuelve a mostrar solo el
  repo principal). Los `dist-*` (untracked en el worktree) desaparecen con él; sus tamaños/
  hashes están capturados en §2.
- `git status --short` inicial del principal (al empezar, ~23:45): **limpio, 0 líneas**
  (HEAD ya en `1ee934b63`, ver discrepancia arriba).
- `git status --short` al retirar el worktree (2026-12-12 23:59:53 CET, HEAD `9861cf67d`):
  4 ficheros modificados ajenos de la sesión concurrente vertical-shmup, con mtimes
  23:58:08–23:58:26, **no tocados por este agente** (todo mi trabajo fue en el worktree):

  ```
   M src/games/vertical-shmup/__tests__/VerticalShmupStageFlow.test.ts
   M src/games/vertical-shmup/scenes/ShmupGameScene.ts
   M src/games/vertical-shmup/systems/StageRuntimeSystem.ts
   M src/games/vertical-shmup/types/ShmupStageSchema.ts
  ```

  Es decir: el WIP ajeno **no quedó byte-idéntico** porque la otra sesión siguió trabajando
  y commiteando en el principal durante mis builds (HEAD `dd384f903` → `1ee934b63` →
  `9861cf67d`); este agente no editó, stageó, revirtió ni commiteó ninguno de esos ficheros.
  El único fichero nuevo propio en el principal es este informe:
  `production/release/build-matrix-2026-12.md` (untracked, para integración del coordinador).
