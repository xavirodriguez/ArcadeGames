# @arcadekernel/react-native

React Native and Expo bindings for **ArcadeKernel**, bridging `@arcadekernel/core` (and `@arcadekernel/network-colyseus`) into idiomatic React hooks, providers, audio adapters, and native platform services.

## Installation

```bash
pnpm add @arcadekernel/react-native @arcadekernel/core react react-native expo-audio expo-keep-awake
```

## What lives here

- **Hooks (`src/hooks/`)**:
  - `useGame` — mounts and unmounts a `BaseGame` instance tied to the React Native component lifecycle.
  - `useGameLoop` — drives the fixed-timestep loop from a React component.
  - `useWorld` — exposes the ECS `World` instance to React for reads and subscriptions.
- **Providers (`src/providers/`)**:
  - `GameServicesProvider` — React context provider exposing shared services (audio, input, config) to game screens.
- **Audio & asset adapters (`src/audio/`)**:
  - `ExpoAudioPlayer` — `IAudioPlayer` implementation backed by `expo-audio`.
  - `NativeAssetProvider` — resolves native audio and asset sources (`AssetSource`).
  - `nativeAudioManifest` — manifest helpers for bundled mobile audio assets.
- **Native platform adapters (`src/platform/NativePlatformAdapters.ts`)**:
  - `createAsyncStorageAdapter` — wraps `AsyncStorageLike` into `@arcadekernel/core/platform` `AsyncKeyValueStorageAdapter`.
  - `createNativeAppLifecycleAdapter` — wraps React Native `AppState` / `AccessibilityInfo` (`reducedMotion`) into `AppLifecycleAdapter`.
  - `createNativeHapticsAdapter` — wraps `expo-haptics` into semantic `HapticsAdapter`.

## Peer dependencies

Requires `react` (`>=18`), `react-native` (`*`), `expo-audio` (`^57.0.0`), and `expo-keep-awake` (`^57.0.0`) provided by the consuming application.

## Scripts

```bash
pnpm --filter=@arcadekernel/react-native build
pnpm --filter=@arcadekernel/react-native typecheck
pnpm --filter=@arcadekernel/react-native lint
```
