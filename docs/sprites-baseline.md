# [sprites-v2] Baseline y Auditoría de Consumidores del Sistema de Sprites

## 1. Estado tras la migración declarativa (PR #1314)

- **Catálogo compartido:** 76 sheets en `SPRITE_SHEET_CATALOG`, importados desde `src/games/shared/sprites/generated/index.generated.ts`.
- **Fuentes:** 58 sheets ya gestionados por el pipeline existente y 18 definiciones manuales migradas a `assets/sprites/sources/**/config.json`.
- **Hit & Run:** 3 atlas separados en `HitRunSpriteAtlas.ts`; no se migran en esta tarea.
- **Total validado por `pnpm run sprites:validate`:** 79 sheets.
- **Las 18 definiciones manuales:** 13 `full-image` (11 props urbanos y 2 torres) y 5 con frames (Oni, Sea Dragon, Ghost Galleon, Lancero y Kuchisake-onna).
- **Compatibilidad:** `SpriteRegistryMigration.test.ts` compara ids, rutas, geometría lógica, anchors, rectángulos, duraciones y loop flags frente a una fixture del catálogo anterior.
- **Arte:** los 18 manifiestos referencian los PNG originales. No se copian ni se regeneran los binarios originales.
- **Estado de T3:** Canvas y Skia drawers solo consultan sus cachés; los consumidores precargan durante inicialización y conservan fallbacks.
- **Validación ejecutable:** `sprites:build -- --check`, `sprites:validate` y ESLint se ejecutan juntos mediante `pnpm run sprites:ci`.
- **Rama:** `feat/sprites-declarative-asteroids`; PR #1314 contra `master`.

---

## 2. Inventario y Clasificación de Consumidores (Fase 0.1)

### Clasificación de uso:
- **Core Contract:** Ya importa/usa `SpriteSheetDefinition` o contrato canónico de `@arcadekernel/core`.
- **Shared Helper:** Utiliza `createSpriteAnimator`, `updateSpriteAnimator`, `playAnimation` o `SpriteRegistry` desde `src/games/shared/sprites`.
- **Legacy Index-Based:** Utiliza `AnimatorComponent` / `AnimationSystem` con números enteros de frame en lugar de rects nombrados.
- **Drawer Only:** Solo invoca funciones de renderizado (`drawSpriteCanvas` / `drawSpriteSkia`) recibiendo un animator o config.

---

### Tabla Detallada de Consumidores

| Paquete / Juego | Archivo | Líneas aprox. | Símbolos Utilizados | Tipo de Uso | Modo (ECS vs Memoria) | Preload / Registry |
|---|---|---|---|---|---|---|
| **Core** | `packages/core/src/assets/SpriteSheetDefinition.ts` | 1-85 | `SpriteSheetDefinition`, `calculateSpriteDestinationRect` | Core Contract | N/A (Contrato / helper puro) | N/A |
| **Core** | `packages/core/src/ecs/CoreComponents.ts` | 442-458, 1406 | `AnimatorComponent` | Legacy Index-Based | ECS Component | N/A |
| **Core** | `packages/core/src/systems/AnimationSystem.ts` | 1-76 | `AnimationSystem`, `AnimatorComponent` | Legacy Index-Based | ECS System | N/A |
| **Core** | `packages/core/tests/SpriteSheetDefinition.test.ts` | 1-84 | `SpriteSheetDefinition`, `calculateSpriteDestinationRect` | Core Contract | Unit Test | N/A |
| **Shared Sprites** | `src/games/shared/sprites/SpriteTypes.ts` | 1-60 | `SpriteAnimatorComponent`, `SpriteSheetDef`, `SpriteAnimationDef`, `SpriteFrameRect` | Shared Helper / Core Contract | TypeScript Types | N/A |
| **Shared Sprites** | `src/games/shared/sprites/SpriteRegistry.ts` | Registry + import de `generated/index.generated.ts` | `SpriteRegistry`, `SPRITE_SHEET_CATALOG` (76 defs) | Shared Helper | In-memory singleton | Catálogo generado |
| **Shared Sprites** | `src/games/shared/sprites/SpriteAnimator.ts` | 1-135 | `createSpriteAnimator`, `updateSpriteAnimator`, `playAnimation`, `getCurrentFrameRect` | Shared Helper | Helper puro | Depende de `SpriteRegistry` |
| **Shared Sprites** | `src/games/shared/sprites/SpriteDrawer.ts` | 1-450 | `drawSpriteCanvas`, `drawSpriteSkia`, `preloadSpriteSheetCanvas`, `preloadSpriteSheetSkia` | Shared Helper / Drawer | Drawer puro | `SpriteRegistry` + image caches |
| **Shared Sprites** | `src/games/shared/sprites/AssetLoaderAdapter.ts` | 1-75 | `loadSpriteSheetWithAssetLoader`, `SpriteRegistry` | Shared Helper | Adapter | Adapta ECS `AssetLoader` a `SpriteRegistry` |
| **Shared Sprites** | `src/games/shared/sprites/LanceroSpriteVisuals.ts` | 1-100 | `createSpriteAnimator`, `updateSpriteAnimator`, `drawSpriteCanvas`, `drawSpriteSkia` | Shared Helper / Drawer Only | In-memory `WeakMap` por world | Depende de `SpriteRegistry.init()` |
| **Shared Sprites** | `src/games/shared/rendering/visual-composition/CanvasVisualSceneRenderer.ts` | 8, 39, 53 | `SpriteAnimatorComponent`, `drawSpriteCanvas`, `SpriteRegistry` | Shared Helper / Drawer Only | In-memory animator temporal | Depende de `SpriteRegistry.has()` |
| **Shared Sprites** | `src/games/shared/rendering/visual-composition/SkiaVisualSceneRenderer.ts` | 9, 38, 52 | `SpriteAnimatorComponent`, `drawSpriteSkia`, `SpriteRegistry` | Shared Helper / Drawer Only | In-memory animator temporal | Depende de `SpriteRegistry.has()` |
| **Hit&Run** | `src/games/hitandrun/rendering/SamuraiAnimationSystems.ts` | 150-230 | `HitRunSpriteAnimatorPlaybackSystem`, `SpriteRegistry` | Shared Helper (Custom ECS System) | ECS System sobre `SpriteAnimator` y sincroniza a `Sprite` | `SpriteRegistry` |
| **Hit&Run** | `src/games/hitandrun/rendering/SamuraiAnimationSystems.ts` | 1-140 | `AnimationSystem` (legacy registration) | Legacy Index-Based | ECS System | `AssetLoader` legacy |
| **Hit&Run** | `src/games/hitandrun/HitAndRunGame.ts` | 110, 185, 347 | `SpriteRegistry.init()`, `registerHitRunSamuraiAnimationSystems` | Shared Helper / Legacy | Boot / System registration | `SpriteRegistry.init()` + `AssetLoader` |
| **Hit&Run** | `src/games/hitandrun/waves/HitRunEnemyPool.ts` | 236, 239 | `createSpriteAnimator`, `SpriteAnimator` component | Shared Helper | ECS Component | Depende de `SpriteRegistry` |
| **Hit&Run** | `src/games/hitandrun/rendering/HitRunSpriteAtlas.ts` | 1-120 | `HIT_RUN_CHARACTER_SPRITE_SHEETS`, `createLegacyAtlasAnimations` | Legacy & Shared Bridge | Helper | Preload via `AssetLoader` |
| **Space Invaders** | `src/games/space-invaders/rendering/SeaDragonVisuals.ts` | ShapeDrawers Canvas/Skia | `createSpriteAnimator`, `updateSpriteAnimator`, `drawSpriteCanvas`, `drawSpriteSkia` | Shared Helper / Drawer Only | In-memory animator en State Map | Precarga compartida desde NauticalTheme; fallback procedural |
| **Space Invaders** | `src/games/space-invaders/rendering/GhostGalleonVisuals.ts` | ShapeDrawers Canvas/Skia | `createSpriteAnimator`, `updateSpriteAnimator`, `drawSpriteCanvas`, `drawSpriteSkia` | Shared Helper / Drawer Only | In-memory animator en State Map | Precarga compartida desde NauticalTheme; fallback procedural |
| **Space Invaders** | `src/games/space-invaders/__tests__/SeaDragonSprite.test.ts` | 1-170 | `SpriteRegistry`, `playAnimation`, `updateSpriteAnimator` | Shared Helper | Tests de animación y timing | `SpriteRegistry.init()` |
| **Tower Defense** | `src/games/tower-defense/TowerDefenseGame.ts` | 28, 166 | `SpriteRegistry.init()` | Shared Helper | Boot / Lifecycle | `SpriteRegistry.init()` |
| **Tower Defense** | `src/games/tower-defense/rendering/TowerDefenseCanvasVisuals.ts` | 31, 35, 36, 273, 289 | `createSpriteAnimator`, `drawSpriteCanvas` | Shared Helper / Drawer Only | Static in-memory instances (`TOWER_BASIC_SPRITE`, `TOWER_SNIPER_SPRITE`) | Depende de `SpriteRegistry.init()` |
| **Tower Defense** | `src/games/tower-defense/rendering/TowerDefenseSkiaVisuals.ts` | 8, 28, 29, 294, 310 | `createSpriteAnimator`, `drawSpriteSkia` | Shared Helper / Drawer Only | Static in-memory instances | Depende de `SpriteRegistry.init()` |
| **Echo Runner** | `src/games/echorunner/EchoRunnerGame.ts` | 76, 255, 338 | `SpriteRegistry.init()`, `createSpriteAnimator("oni_red", "idle")` | Shared Helper | Prototype ECS / state | `SpriteRegistry.init()` |
| **Echo Runner** | `src/games/echorunner/systems/EchoRunnerSpriteSystem.ts` | 8, 23, 27, 88 | `createSpriteAnimator`, `SpriteAnimatorComponent` | Shared Helper | ECS Component | `SpriteRegistry` |
| **Echo Runner** | `src/games/echorunner/rendering/EchoRunnerCanvasVisuals.ts` | 14, 16, 316, 322 | `SpriteAnimatorComponent`, `drawSpriteCanvas` | Shared Helper / Drawer Only | ECS / State | `SpriteRegistry` |
| **Echo Runner** | `src/games/echorunner/rendering/EchoRunnerSkiaVisuals.ts` | 16, 18, 317, 322 | `SpriteAnimatorComponent`, `drawSpriteSkia` | Shared Helper / Drawer Only | ECS / State | `SpriteRegistry` |
| **Asteroids** | `src/games/asteroids/AsteroidsGame.ts` | 24, 250 | `AnimationSystem` | Legacy Index-Based | ECS System | `AssetLoader` |
| **Platformer** | `src/games/platformer/PlatformerGame.ts` | 17, 281 | `AnimationSystem` | Legacy Index-Based | ECS System | `AssetLoader` |
