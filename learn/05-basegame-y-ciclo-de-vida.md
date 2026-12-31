# 05 — BaseGame y ciclo de vida 🟢

## 1. BaseGame: la raíz

Todo juego extiende `BaseGame` **una sola vez**. Contiene:
- `World`, `EventBus`, `SceneManager`.
- Audio (`IAudioPlayer`), assets.
- Game loop, estado (`ArcadeKernel`).
- Snapshot/hash para verificación.

Archivo: `packages/core/src/runtime/BaseGame.ts`.

## 2. Ciclo de vida

```
constructor(config)
  → init()          // carga assets, registra sistemas/blueprints
  → start()         // arranca loop
  → [ RUNNING / PAUSED ]
  → stop()          // detiene loop
  → destroy()       // libera recursos
```

Estados: `UNINITIALIZED → READY → RUNNING → PAUSED → STOPPED → DESTROYED` (ver `GameLifecycleState`).

## 3. Hooks a implementar

```ts
class MyGame extends BaseGame<MyComponents, MyEvents, MyInput, MyBlueprints> {
  protected onRegisterSystems(): void {
    this.world.addSystem(new MovementSystem(), { phase: SystemPhase.Simulation });
    this.blueprints.register("player", createPlayer);
  }
  protected onInit(): Promise<void> { /* assets */ return Promise.resolve(); }
  protected onStart(): void { /* spawn inicial */ }
}
```

## 4. EventBus

Comunicación desacoplada:
```ts
eventBus.emit("PlaySFX", { name: "hit" });
eventBus.on("PlaySFX", (e) => audio.play(e.name));
```
Archivo: `packages/core/src/events/EventBus.ts`. BaseGame registra listener global de `PlaySFX`.

## 5. SceneManager

Gestiona escenas (menú, juego, game over) y transiciones.
Archivo: `packages/core/src/scenes/SceneManager.ts`.

## 6. Configuración (BaseGameConfig)

- `seed`: semilla inicial.
- `headless`: sin render/audio (servidor).
- `audio`: inyectar `IAudioPlayer`.
- `isMultiplayer`: activa sync manual.

## 7. Errores y timeout

`init()` tiene timeout (default 10s). Si falla → estado `ERROR`. Ver `GameErrorReporter`.

## Ejercicio 05

1. Lee `BaseGame.ts` métodos init/start/pause/destroy.
2. Abre `src/games/pong/PongGame.ts` y compáralo con la plantilla anterior.
3. Identifica qué sistemas registra y en qué fase.

## Siguiente

→ `06-fisica-y-colisiones.md`
