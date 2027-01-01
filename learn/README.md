# Plan de Aprendizaje — ArcadeKernel (Cómo se hacen los videojuegos y cómo funciona este motor)

Bienvenido. Este directorio es un **curso práctico** para aprender a hacer videojuegos usando el motor **ArcadeKernel** de este repositorio. No es documentación oficial del código: es una guía pedagógica que te lleva de "cero" a "entiendo el motor por dentro y puedo crear un juego".

## Objetivo final

Al terminar este plan serás capaz de:

1. Entender cómo se estructura un videojuego moderno (bucle, estado, entrada, renderizado, audio).
2. Leer y navegar el código de ArcadeKernel sin perderte.
3. Crear un juego nuevo desde cero extendiendo `BaseGame`.
4. Comprender determinismo, snapshots, rollback y netcode autoritativo.
5. Añadir física, colisiones, VFX, audio y UI a un juego.
6. Exportar y probar el juego (web, móvil, servidor).

## Cómo usar este curso

- **Orden sugerido**: lee los archivos en orden numérico (`00` → `15`).
- **Práctica obligatoria**: cada módulo incluye un ejercicio. Hazlo antes de pasar al siguiente.
- **Código de referencia**: cuando un módulo mencione un archivo, ábrelo y léelo. El motor y las simulaciones reutilizables están en `packages/` (incluyendo `packages/games` según `ADR-015`), los módulos de juego/presentación en `src/games/` y las rutas Expo Router en `src/app/`.
- **Ritmo**: 1 módulo por sesión (1-2 horas). No te saltes los fundamentos (00-05).

## Índice de módulos

| # | Archivo | Tema | Tiempo est. |
|---|---------|------|-------------|
| 00 | [00-como-se-hace-un-videojuego.md](./00-como-se-hace-un-videojuego.md) | Qué es un videojuego y su anatomía | 45 min |
| 01 | [01-ecs-y-entidades.md](./01-ecs-y-entidades.md) | Entity-Component-System: el corazón del motor | 90 min |
| 02 | [02-world-componentes.md](./02-world-componentes.md) | `World`, componentes y almacenamiento | 60 min |
| 03 | [03-sistemas-y-schedule.md](./03-sistemas-y-schedule.md) | Sistemas, fases y orden de ejecución | 60 min |
| 04 | [04-gameloop-y-determinismo.md](./04-gameloop-y-determinismo.md) | Bucle fijo, timestep y determinismo | 75 min |
| 05 | [05-basegame-y-ciclo-de-vida.md](./05-basegame-y-ciclo-de-vida.md) | `BaseGame`, ciclo de vida y estado | 60 min |
| 06 | [06-fisica-y-colisiones.md](./06-fisica-y-colisiones.md) | Física 2D, broad/narrow phase, colisiones | 90 min |
| 07 | [07-renderers.md](./07-renderers.md) | Renderizado: Canvas vs Skia, drawers | 60 min |
| 08 | [08-input-y-controles.md](./08-input-y-controles.md) | Entrada: teclado, gamepad, touch | 60 min |
| 09 | [09-audio.md](./09-audio.md) | Audio: `IAudioPlayer`, eventos, sound kit | 45 min |
| 10 | [10-snapshots-y-rollback.md](./10-snapshots-y-rollback.md) | Snapshots, hashing, rollback netcode | 75 min |
| 11 | [11-networking-y-multiplayer.md](./11-networking-y-multiplayer.md) | Colyseus, predicción, servidor autoritativo | 75 min |
| 12 | [12-ui-y-app.md](./12-ui-y-app.md) | App Expo/React Native, pantallas, HUD | 45 min |
| 13 | [13-como-agregar-un-juego.md](./13-como-agregar-un-juego.md) | Receta: crear un juego nuevo paso a paso | 90 min |
| 14 | [14-glosario.md](./14-glosario.md) | Glosario de términos del motor | 30 min |
| 15 | [15-recursos-y-ejercicios.md](./15-recursos-y-ejercicios.md) | Ejercicios prácticos y recursos | 60 min |

## Convenciones del curso

- 🟢 **Básico** — conceptos fundamentales, todos deben dominarlos.
- 🟡 **Intermedio** — requiere haber entendido los básicos.
- 🔴 **Avanzado** — temas de producción (netcode, rollback).

## Mapa de dependencias entre módulos

```
00 → 01 → 02 → 03 → 04 → 05
                 ↓
              06 → 07 → 08 → 09
                 ↓
              10 → 11 → 12 → 13
                       ↓
                    14, 15
```

## Ruta rápida (si tienes prisa)

Si solo quieres "ver algo en pantalla" en una tarde:
1. Lee `00` y `05` (qué es un juego y BaseGame).
2. Lee `13` (receta para crear juego).
3. Copia `src/games/pong` a `src/games/mijuego` y cámbiale el nombre.
4. Ejecuta `pnpm start` y abre en web.

## Ruta profunda (ingeniería)

Si quieres entender el motor como ingeniero:
1. `01`-`05` fundamentos ECS.
2. `06` física.
3. `10`-`11` determinismo y netcode.
4. Lee `docs/agents/OPERATING_CONTRACT.md` y `docs/architecture/`.

## Notas importantes

- El repo usa **pnpm + Turborepo**. Comandos clave: `pnpm install`, `pnpm start`, `pnpm run ci`, `pnpm run check:agent-guardrails`.
- La identidad del producto es **ArcadeKernel**; el workspace raíz se llama `asteroides` por compatibilidad (no lo renombres).
- El core (`packages/core`) **no puede** importar React Native, Expo, Skia ni Colyseus. Se verifica con `scripts/check-core-boundaries.sh`.

¡Empieza por `00-como-se-hace-un-videojuego.md`!
