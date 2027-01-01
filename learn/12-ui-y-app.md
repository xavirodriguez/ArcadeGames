# 12 — UI y app (Expo/React Native) 🟢

## 1. App shell

Expo Router en `src/app/`. Incluye `_layout.tsx`, `+html.tsx`, el selector principal `index.tsx`, una ruta por juego (`src/app/<game>/index.tsx`, p. ej. `asteroids`, `pong`, `shogun`, `streets`, `vertical-shmup`, `tower-defense`) y utilidades (`campaign`, `sound-lab`, `vfx-lab`, `webaudio-harness`).

## 2. useGame hook

`packages/react-native/src/useGame.ts` (o similar) conecta el ciclo de vida de React con el `World`:
- Crea instancia del juego.
- Llama `init/start` al montar.
- `destroy` al desmontar.
- Expone estado para UI (score, vidas).

## 3. Providers

`packages/react-native/` expone providers para tema, assets, audio.

## 4. HUD

Componentes React superpuestos sobre el canvas/skia. Reciben datos vía eventos o polling del world.

## 5. Localización (ADR-026)

La localización es **app-owned**: los paquetes de simulación no importan diccionarios. Ver `docs/architecture/ADR-026-app-owned-localization.md`. Ejecutar `pnpm run check:i18n-contract`.

## Ejercicio 12

1. Lee `src/app/` (rutas) y un componente de juego bajo `src/games/`.
2. Traza cómo se monta `PongGame` en una pantalla.
3. Identifica dónde se inyecta el renderer (Canvas/Skia).

## Siguiente

→ `13-como-agregar-un-juego.md`
