# 13 — Receta: crear un juego nuevo paso a paso 🟡

## 0. Preparación

La arquitectura actual ([ADR-015](../docs/architecture/ADR-015-games-simulation-package.md)) separa la **simulación pura** (`packages/games/`) de la **presentación y rutas** (`src/games/<mijuego>/` + `src/app/<mijuego>/index.tsx`). Para empezar, toma como referencia un juego existente en `packages/games/` y su integración en `src/games/` y `src/app/`, sin copiar lógica de presentación ni diccionarios i18n dentro del módulo de simulación.

## 1. Definir tipos

```ts
// MiJuegoComponents.ts
export interface Position { x: number; y: number; }
export interface Velocity { vx: number; vy: number; }
export type MiJuegoComponents = {
  Position: Position;
  Velocity: Velocity;
};
```

## 2. Definir eventos

```ts
export type MiJuegoEvents = {
  PlaySFX: { name: string };
  ScoreChanged: { score: number };
};
```

## 3. Definir input

```ts
export type MiJuegoInput = { left: boolean; right: boolean; fire: boolean };
```

## 4. Extender BaseGame

```ts
export class MiJuegoGame extends BaseGame<MiJuegoComponents, MiJuegoEvents, MiJuegoInput, MiJuegoBlueprints> {
  protected onRegisterSystems() {
    this.blueprints.register("player", createPlayer);
    this.blueprints.register("enemy", createEnemy);
    this.world.addSystem(new InputSystem(), { phase: SystemPhase.Input });
    this.world.addSystem(new PhysicsIntegrateSystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new CollisionSystem2D(), { phase: SystemPhase.Collision });
    this.world.addSystem(new GameRulesSystem(), { phase: SystemPhase.GameRules });
  }
}
```

## 5. Crear sistemas

Cada sistema extiende `System`. Mantén estado solo en componentes.

## 6. Crear blueprints

Funciones puras que devuelven entidades configuradas.

## 7. Spawn inicial en onStart()

```ts
protected onStart() {
  this.blueprints.spawn("player");
  // spawn enemigos
}
```

## 8. Renderizado

Registra shapes custom o usa los existentes. Asegúrate de que el renderer sepa dibujar tus componentes.

## 9. Input touch (opcional)

Crea controles y registra `TouchInputState` como recurso.

## 10. Audio

Emite `PlaySFX` en colisiones.

## 11. Registrar en el app

Añade la ruta/pantalla en `app/` y el juego en el menú.

## 12. Probar

```bash
pnpm start   # web
pnpm run ci  # tests + lint
```

## Checklist de calidad

- [ ] Determinista (usa `gameplayRandom`).
- [ ] Sin estado en sistemas.
- [ ] Componentes serializables.
- [ ] Tests unitarios de sistemas.
- [ ] Pasa `check:agent-guardrails`.

## Ejercicio 13

Crea un juego "dodge": jugador se mueve horizontalmente, esquivando bloques que caen. Reutiliza sistemas existentes.

## Siguiente

→ `14-glosario.md`
