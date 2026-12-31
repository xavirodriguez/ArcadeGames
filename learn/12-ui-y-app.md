# 12 — UI y app (Expo/React Native) 🟢

## 1. App shell

Expo Router en `app/`. Pantallas: home, selección de juego, juego, settings.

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

1. Lee `app/` (rutas) y un componente de juego.
2. Traza cómo se monta `PongGame` en una pantalla.
3. Identifica dónde se inyecta el renderer (Canvas/Skia).

## Siguiente

→ `13-como-agregar-un-juego.md`
