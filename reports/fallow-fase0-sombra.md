# Fase 0 — Medición en sombra con Fallow

**Fecha:** 15 Dec 2026  
**Objetivo:** medir sin tocar código ni bloquear CI.  
**Resultado:** todo ejecutado en modo sombra (lectura-only), ningún archivo modificado.

---

## 1. fallow list — superficie del proyecto

```
Found 791 entry points
Discovered 9 workspaces
```

| Workspace | Paquete | Ruta |
|-----------|---------|------|
| @arcadekernel/arcade-sound-kit | packages/arcade-sound-kit | DSP/generación de audio |
| @arcadekernel/core | packages/core | ECS engine |
| @arcadekernel/gameplay-kit | packages/gameplay-kit | Sistemas arcade reutilizables |
| @arcadekernel/network | packages/network | Netcode / predicción |
| @arcadekernel/network-colyseus | packages/network-colyseus | Adaptador Colyseus |
| @arcadekernel/react-native | packages/react-native | Hooks/puentes React |
| @arcadekernel/renderer-canvas | packages/renderer-canvas | Renderer Web Canvas2D |
| @arcadekernel/renderer-skia | packages/renderer-skia | Renderer nativo Skia |
| asteroides-server | server | Headless Colyseus |

**Observación clave:** 791 entry points es una superficie grande; los falsos positivos de "unused" vendrán de file-route de Expo Router, tests, e2e y sprites generados. Hay que configurar `ignorePatterns` y `publicPackages` antes de actuar sobre dead-code.

---

## 2. fallow dead-code --unused-files

```
✗ 111 files
```

Ejemplos de archivos no alcanzables desde ningún entry point:
- `components/GameUI.tsx`, `components/ParticleSystem.tsx`, `components/theme-provider.tsx`
- `constants/AssetPaths.ts`, `constants/Colors.ts`, `lib/utils.ts`
- `packages/arcade-sound-kit/examples/shmup-cues.js`
- `packages/arcade-sound-kit/src/core/auditConfig.ts`
- `design/balance/vertical-shmup/economy-model.mjs`, `score-model.mjs`
- … y 101 más (`--format json` para listado completo)

**Veredicto sombra:** hay candidato real a limpieza, pero **no actuar todavía**. Primero Fase 1 (config con `ignorePatterns`/`publicPackages` y boundaries) para evitar falsos positivos en entry points de Expo Router, paquetes públicos y tests.

---

## 3. fallow health --hotspots --targets

```
✓ 1042 above threshold · 17750 analyzed
```

### Hotspots por churn/complejidad
Archivos con alta rotación de commits y alta complejidad (candidatos a refactor prioritario). Se ven ficheros de tests con mucho churn (estrés, replays, plataformas), `ArcadeKernel.ts`, `EntitySyncEngine.ts`, `ReplayRecorder.ts`, y varias capas de renderizado compartido.

### Change coupling oculto (127 pares)
Ficheros que cambian juntos sin importarse entre sí — señal de lógica duplicada o dependencia implícita. Ejemplos destacados (porcentaje de acoplamiento):
- 100% `HyperspaceButton.tsx` ↔ `ShootButton.tsx`
- 100% `FlappyBirdEncounter.ts` ↔ `PlatformerEncounter.ts`
- 100% `ResourceHUD.tsx` ↔ `EvidenceNode.tsx`
- 100% `FlappyBirdRoom.ts` ↔ `PongRoom.ts` (server)
- 93% `CanvasSpriteDrawer.ts` ↔ `SkiaSpriteDrawer.ts` (duplicación intencional por backend)
- 83% `AsteroidsCanvasVisuals.ts` ↔ `AsteroidsSkiaVisuals.ts`
- 72% `SpaceInvadersCanvasVisuals.ts` ↔ `SpaceInvadersSkiaVisuals.ts`
- 60% `OutrunCanvasVisuals.ts` ↔ `OutrunSkiaVisuals.ts`

**Interpretación:** muchos pares son las parejas Canvas/Skia de un mismo juego — duplicación intencional por paridad de backend, no un bug. Otros (story UI, game encounters) sugieren lógica compartida no factorizada.

### Refactoring targets (294)
- 22 low effort · 212 medium · 60 high
- Ejemplos de bajo esfuerzo y alta confianza:
  - `src/manifests/all-manifests.ts` — 19 exports sin uso (100% dead)
  - `src/manifests/manifests.ts` — 3 exports sin uso
  - `src/utils/SeedUtils.ts` — 4 exports sin uso
  - `src/games/centipede/CentipedeArcadeAdapter.ts` — 3 exports sin uso
  - `src/games/hitandrun/story/HitAndRunEncounter.ts` — 3 exports sin uso
  - `src/games/hitandrun/fantasy/FantasyWeaponCatalog.ts` — 3 exports sin uso
  - `src/games/hitandrun/rendering/theme/neutralBackdropPainter.ts` — 3 exports sin uso

**Veredicto sombra:** objetivos de bajo esfuerzo existen, pero aplicar el gate `unused-exports: error` ahora mismo generaría falso-positivo sobre APIs públicas de los 8 paquetes (nadie los importa desde el monorepo pero sí son su producto). Config primero.

---

## 4. fallow audit --base main

`Error: could not create a temporary worktree for base ref 'main'` — la rama `main` no existe localmente. En sombra esto es neutro: no hay diff que auditar, nada que bloquear. Cuando se añada CI, este comando dará valor en PRs contra la rama base real.

---

## Resumen Fase 0

| Comando | Estado | Hallazgo principal |
|---------|--------|--------------------|
| `fallow list` | ✅ | 791 entry points, 9 workspaces mapeados |
| `dead-code --unused-files` | ✅ (código 1) | 111 archivos no alcanzables; hay limpieza candidata |
| `health --hotspots --targets` | ✅ | 1042 sobre umbral de 17750; 294 refactoring targets; 127 pares de change coupling |
| `audit --base main` | ⚠️ sin rama main | Neutro en sombra; útil en CI contra la rama base real |

### Recomendación para pasar a Fase 1
Crear `.fallowrc.jsonc` con:
1. `publicPackages`: los 8 paquetes `@arcadekernel/*` para que sus exports públicos no marquen como unused.
2. `ignorePatterns`: `dist`, `compiled-js`, `temp`, `etc`, sprites generados (`src/registry/*.generated`, `src/games/shared/sprites/generated/*`), tests/e2e si se desea.
3. `boundaries.zones`/`rules`: `core` sin deps de RN/Expo/Colyseus/Skia; `gameplay-kit`/`network` solo → `core`; `server` sin UI/RN/Skia.

Sin este config, Fase 2 (dead-code con ratchet) tendría demasiado ruido para ser usable.

¿Procedo con la Fase 1 (config + boundaries)?
