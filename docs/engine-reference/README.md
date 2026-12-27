# Engine Reference Library

> Populated by `/setup-engine` skill, consumed by `/create-architecture`

## Purpose
Version-pinned API references for the target engine/framework. Since ArcadeKernel uses **custom TypeScript/React Native/Expo stack** (not Godot/Unity/Unreal), this documents our internal engine APIs.

## Structure
```
docs/engine-reference/
├── arcadekernel-core.md           # @arcadekernel/core public API
├── arcadekernel-gameplay-kit.md   # @arcadekernel/gameplay-kit systems
├── arcadekernel-network.md        # @arcadekernel/network contracts
├── arcadekernel-renderer-canvas.md
├── arcadekernel-renderer-skia.md
├── arcadekernel-react-native.md
├── arcadekernel-arcade-sound-kit.md
├── expo-sdk-57.md               # Pinned Expo version
├── react-native-0.86.md         # Pinned RN version
├── skia-2.6.md                  # Pinned Skia version
└── colyseus-0.17.md             # Pinned Colyseus version
```

## Generation
```bash
# Auto-generate from TypeScript exports
pnpm run docs:extract
pnpm run docs:generate
```

## Version Pinning
All versions pinned in `package.json` and `AGENTS.md`. Upgrade = new ADR + `/setup-engine` re-run.
