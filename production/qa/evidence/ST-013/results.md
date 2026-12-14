# ST-013 — Evidencia: verificación WebAudio en navegador real

> **Historia:** ST-013 (Browser-level WebAudio restart and disposal verification)
> **Fecha:** 2026-12-13 · **Spec:** `e2e/basegame-webaudio-lifecycle.spec.ts` · **Harness:** `src/app/webaudio-harness/index.tsx` (ruta dev; API `window.__webaudioHarness` solo con `EXPO_PUBLIC_E2E_HOOKS=true`)

## Escenario ejecutado (Chromium real, `WebAudioPlayer` real, sin modificar producto)

1. Carga de la ruta harness → monta un `BaseGame` mínimo (headless, sin override de `destroy()` — contrato ST-010) dueño de un `WebAudioPlayer` real inyectado.
2. Click real en «Enable audio» (gesto de usuario) + flag `--autoplay-policy=no-user-gesture-required` solo en esta spec (`test.use({ launchOptions })`).
3. `loadSfx("st013-blip", "/st013-blip.wav")`: fetch interceptado por `page.route` con WAV PCM sintetizado (0,3 s, 880 Hz) y contador de fetches; decodificación contada por el probe.
4. `playSfx` → `restart()` → `playSfx` → `destroy()` → intento de reproducción posterior.

## Tres señales independientes (AC-02)

| Señal | Instrumento | Resultado |
|---|---|---|
| Contexto | `player.ctx.state` vía evaluate (propiedad runtime tras erase de tipos) | `running` tras unlock; el mismo contexto capturado pasa a `closed` tras `destroy()` |
| Caché/buffer | Probe `addInitScript`: wrap de `AudioContext`, `decodeAudioData`, `createBufferSource().start` + listener `ended`; contador de fetch en el handler de ruta | 1 fetch, 1 decode antes de restart; **sin cambios tras restart** (AC-03) |
| Reproducción efectiva | Contadores `bufferSourceStarts`/`bufferSourceEnds` del probe | start+ended tras la 1ª reproducción y otra vez tras `restart()`; **0 starts nuevos** en el intento posterior a `destroy()` |

Sin warnings `[WebAudioPlayer]` capturados en ninguna corrida (load/decode/play limpios).

## Resultado por AC

| AC | Resultado |
|---|---|
| AC-01 escenario E2E en Chromium (load→play→restart→play) | ✅ Spec verde (3 corridas locales: 17,2 s / 12,4 s / 13,1 s) |
| AC-02 tres señales distinguibles | ✅ Tabla anterior: estado de contexto, decode/fetch contados, start+ended de fuente |
| AC-03 caché sobrevive al restart | ✅ fetch=1 y decode=1 antes y después de `restart()`; la 2ª reproducción reutiliza el buffer |
| AC-04 `destroy()` cierra el contexto y nada suena después | ✅ `targetCtx.state === "closed"` tras destroy; intento posterior sin nuevos `start` |
| AC-05 estabilidad | ✅ 3/3 pasadas locales consecutivas sin flakes (autoplay vía gesto real + flag acotado a la spec). Nueva entrada `webaudio-lifecycle` en la matriz de `.github/workflows/e2e.yml` para corridas repetidas en CI por PR |

## Observaciones registradas (no findings del producto)

- Tras `destroy()`, `playSFX` ejecuta `resumeContext()` que crea perezosamente un **nuevo** `AudioContext` (visible en el probe), pero con la caché vacía no arranca ninguna fuente: no suena nada. Es el comportamiento actual del producto; AC-04 se verifica por ausencia de reproducción, no por ausencia de contexto nuevo. Si una futura historia quiere endurecerlo (player terminal tras dispose), ahí está el punto exacto.
- `BaseGame.audio` es público, lo que permitió al harness exponer el player sin modificar `WebAudioPlayer`. El `ctx` privado se lee en la spec vía evaluate (erase de tipos en runtime).
- Primera corrida con warning benigno de caché de Metro (`Unable to deserialize cloned data… falling back to a full crawl`); sin relación con la spec.

## Checks ejecutados

- `pnpm exec playwright test e2e/basegame-webaudio-lifecycle.spec.ts` ×3 → 3/3 passed.
- `pnpm run typecheck:app` → limpio (harness + spec incluidos; resuelto el conflicto de `declare global` entre ambos mediante cast local en la spec).
- `pnpm run check:agent-guardrails` y `pnpm run docs:check` en verde (ver commit).
