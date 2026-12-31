# 00 — Cómo se hace un videojuego (y anatomía de uno) 🟢

## 1. ¿Qué es un videojuego?

Un videojuego es un **programa interactivo** que combina:

- **Estado**: datos que representan el mundo (posición del jugador, enemigos, puntuación).
- **Lógica**: reglas que transforman el estado según el tiempo y la entrada del jugador.
- **Presentación**: dibujar el estado en pantalla (gráficos, audio).
- **Entrada**: capturar lo que hace el jugador (teclas, ratón, touch).
- **Bucle**: repetir todo lo anterior 60 veces por segundo.

> Un juego NO es "gráficos + código". Es un **bucle de simulación** que produce gráficos como efecto secundario.

## 2. El bucle de juego (Game Loop)

```
while (running) {
  procesarEntrada();   // leer teclas/touch
  actualizar(dt);      // física, IA, reglas
  renderizar();        // dibujar frame
}
```

- `dt` = delta time (tiempo transcurrido desde el último frame).
- ArcadeKernel usa **timestep fijo** (1/60 s) para determinismo (ver módulo 04).

## 3. Arquitectura clásica vs ECS

### Clásica (orientada a objetos)
```
class GameObject { update(); draw(); }
class Player extends GameObject { ... }
class Enemy extends GameObject { ... }
```
Problema: herencia profunda, acoplamiento, difícil de serializar.

### ECS (Entity-Component-System) — lo que usa ArcadeKernel
- **Entidad**: solo un ID (ej. `entity_42`).
- **Componente**: datos puros (posición, velocidad, sprite).
- **Sistema**: lógica que procesa entidades con ciertos componentes.

Ventajas: composición, cache-friendly, serializable, determinista.

## 4. Capas de un juego profesional

| Capa | Qué hace | En ArcadeKernel |
|------|----------|-----------------|
| Simulación | Física, reglas, estado | `packages/core` (ECS) |
| Presentación | Render, audio, UI | `renderer-*`, `src/components` |
| Entrada | Capturar input | `input/`, touch controls |
| Red | Multiplayer | `network`, `server` |
| App | Menús, navegación | Expo Router (`app/`) |

## 5. Determinismo: la regla de oro

ArcadeKernel exige que la simulación sea **determinista**: mismos inputs + misma semilla = mismo resultado bit a bit. Esto permite:
- **Replays** (guardar solo inputs).
- **Rollback netcode** (rebobinar y re-simular).
- **Tests reproducibles**.

Regla: **nunca uses `Math.random()` para gameplay**. Usa `world.gameplayRandom`.

## 6. Cómo está organizado este repo

```
packages/core/        → motor ECS (plataforma-agnóstico)
packages/gameplay-kit/→ sistemas reutilizables (combate, spawns, loot)
packages/renderer-*/  → dibujado (Canvas web, Skia móvil)
packages/network*/    → netcode
src/games/           → 18 juegos (asteroids, pong, ...)
server/              → servidor Colyseus autoritativo
app/                 → rutas Expo
```

## 7. Tu primer contacto con el código

Abre `src/games/pong/`. Verás:
- `PongGame.ts` (extiende `BaseGame`).
- Sistemas registrados en `onRegisterSystems()`.
- Blueprints de entidades (pelota, paletas).

## Ejercicio 00

1. Ejecuta `pnpm install && pnpm start`, abre en web, juega a Pong.
2. Abre `src/games/pong/PongGame.ts` y localiza `onRegisterSystems`.
3. Lista los sistemas que se registran y su fase.

## Siguiente

→ `01-ecs-y-entidades.md`
