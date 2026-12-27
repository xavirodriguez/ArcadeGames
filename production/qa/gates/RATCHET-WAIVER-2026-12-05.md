# Ratchet Waiver — 2026-12-05

**Proyecto:** ArcadeKernel / Vertical Shmup  
**QA Lead:** (pendiente de firma)  
**Technical Director:** (pendiente de firma)  
**Estado:** Borrador (pendiente de aprobación TD)

---

## Alcance

Excepciones formales para los fallos de ratchet que **no son atribuibles al Vertical Shmup** y no bloquean M0 del vshmup, siempre que se cumpla la condición de no-regresión.

## Condición de no-regresión (verificable)

Las PRs del vertical-shmup **no añadirán entradas nuevas** a ningún ratchet (typecast, duplication, color-literals). Se verifica con:
```
pnpm run check:ratchet && pnpm run check:duplication && pnpm run check:color-literals
```
sobre los archivos del shmup; cualquier incremento en esos archivos invalida el waiver.

## Entradas waivered

| ID | Ratchet | Archivo(s) | Causa conocida | Impacto vshmup | Riesgo aceptado | Owner | Vencimiento | Firma TD |
|---|---|---|---|---|---|---|---|---|
| W-001 | typecast | `packages/core/src/renderer/shared/SpriteUtils.ts` | Cast `as any` en acceso a componente Render | Ninguno (core compartido, no shmup) | Bajo — solo tipado | renderer maintainer | 2026-12-12 | |
| W-002 | typecast | `src/games/space-invaders/presentation/SpaceInvadersHud.tsx` | Cast `as any` en getSingleton GameState | Ninguno (juego ajeno) | Bajo | space-invaders maintainer | 2026-12-12 | |
| W-003 | typecast | `scripts/asteroids-harness/__tests__/bots.test.ts` | Cast `as unknown` en test harness | Ninguno (harness de asteroids) | Bajo | tools maintainer | 2026-12-12 | |
| W-004 | typecast | `scripts/outrun-calibration.ts` | 3× `as any` | Ninguno (outrun) | Bajo | outrun maintainer | 2026-12-12 | |
| W-005 | typecast | `src/app/asteroids/index.tsx` | 3× `as any` sobre baseline 1 | Ninguno (app asteroids) | Bajo | app maintainer | 2026-12-12 | |
| W-006 | duplication | `src/games/asteroids/mods/iceberg/IcebergBackground.ts` | 13 líneas duplicadas | Ninguno (asteroids) | Bajo | asteroids maintainer | 2026-12-12 | |
| W-007 | duplication | `src/games/centipede/EntityFactory.ts` | 13 líneas duplicadas | Ninguno (centipede) | Bajo | centipede maintainer | 2026-12-12 | |
| W-008 | color-literals | `src/games/arkanoid/presentation/ArkanoidHud.tsx` | 3 colores hardcoded | Ninguno (arkanoid) | Bajo | arkanoid maintainer | 2026-12-12 | |
| W-009 | color-literals | `src/games/frogger/presentation/FroggerHud.tsx` | 2 colores sobre baseline | Ninguno (frogger) | Bajo | frogger maintainer | 2026-12-12 | |
| W-010 | color-literals | `src/games/space-invaders/presentation/SpaceInvadersHud.tsx` | 19 colores hardcoded | Ninguno (space-invaders) | Bajo | space-invaders maintainer | 2026-12-12 | |
| W-011 | color-literals | `src/games/tower-defense/presentation/TowerDefenseHud.tsx` | 2 colores hardcoded | Ninguno (tower-defense) | Bajo | tower-defense maintainer | 2026-12-12 | |

## No waiverables

- Regresión nueva de determinismo.  
- Funcionalidad esencial del juego (spawn, colisión, scoring, replay).  

## Compromiso de resolución

Cada owner debe resolver su entrada antes del vencimiento (2026-12-12) mediante PR con reducción de deuda, no relajando baselines sin revisión.

---

*Documento generado por QA Lead. Pendiente de firma del Technical Director para ser válido.*