# Engine Reference Library

> Populated by `/setup-engine` skill, consumed by `/create-architecture`

## Purpose
Version-pinned API references for the target engine/framework. Since Tiny Aster uses **custom TypeScript/React Native/Expo stack** (not Godot/Unity/Unreal), this documents our internal engine APIs.

## Structure
```
docs/engine-reference/
├── tiny-aster-core.md           # @tiny-aster/core public API
├── tiny-aster-gameplay-kit.md   # @tiny-aster/gameplay-kit systems
├── tiny-aster-network.md        # @tiny-aster/network contracts
├── tiny-aster-renderer-canvas.md
├── tiny-aster-renderer-skia.md
├── tiny-aster-react-native.md
├── tiny-aster-arcade-sound-kit.md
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
