# ADR-015: Games Simulation Package (`@arcadekernel/games`)

## Status
Accepted

## Date
2026-12-15

## Context
Tras la Fase 2.2 de Fallow (desacoplar simulación de presentación en los 3 juegos
del servidor: asteroids, geometrywars, space-invaders), el servidor headless ya
solo importa la capa de simulación (`server → games-sim` en las zonas de
`.fallowrc.jsonc`). Sin embargo, esa simulación sigue viviendo físicamente en
`src/games/**`, dentro del workspace privado de la app Expo (`asteroides`).

Problemas que quedan:
- El servidor depende del paquete de la app, no de un paquete workspace:
  cualquier import futuro de UI en `src/games/**` arrastraría dependencias de
  cliente al proceso headless (hoy mitigado por zonas de Fallow, no por
  estructura de paquetes).
- ADR-007 establece "Server → core, network, gameplay-kit ONLY". La excepción
  real (server importa `src/games/**`) no está reflejada en el grafo de paquetes.
- La simulación de juegos no es consumible ni testeable como unidad aislada de
  la app (sin montar Expo/RN).

## Decision
Crear el paquete workspace **`@arcadekernel/games`** (privado) que contiene la
capa de simulación pura de cada juego, y dejar la presentación en la app:

### Estructura objetivo
```
packages/games/
  src/
    index.ts                 # barrel público
    asteroids/               # *Game, systems/, types/, factories, pools
    geometrywars/
    space-invaders/
    shared/                  # missions, story, blueprints de simulación
  package.json               # deps: @arcadekernel/core, @arcadekernel/gameplay-kit
  tsconfig.json / jest.config.cjs / tsup (mismo patrón que gameplay-kit)
```

- `src/games/<juego>/rendering|presentation|mods` (visuales) **se quedan en la
  app** y componen la simulación del paquete (`initializeRenderer` inyectado
  por las pantallas, como ya ocurre tras 2.2).
- `src/games/shared/rendering/` (SharedVFX, JuiceOrchestrator) se queda en la
  app; el juice autoritativo (HitStopSystem) ya vive en gameplay-kit desde 2.2.
- Dependencias del paquete: solo `@arcadekernel/core` + `@arcadekernel/gameplay-kit`
  (+ `@arcadekernel/network` si un juego lo requiere, a justificar por juego).
- `server` pasa a depender de `@arcadekernel/games` (`workspace:*`); desaparece
  todo import `server → src/games/**`.
- Zona Fallow `games-sim` pasa a `packages/games/src/**`; la regla
  `server → games-sim` queda como frontera de paquete real.

### Secuencia de migración (un juego por PR)
1. Andamiaje del paquete (clon de la estructura de gameplay-kit; el workspace
   ya globa `packages/*`, sin cambios en `pnpm-workspace.yaml`). Alias en el
   `tsconfig.json` raíz.
2. Piloto: **space-invaders** (ya desacoplado en 2.2). `git mv` de la
   simulación, reconectar pantallas y `SpaceInvadersRoom`.
3. Repetir con **geometrywars** y **asteroids**.
4. Resto de juegos: fuera de alcance hasta que sus rooms dejen de ser stubs.
5. Actualizar ADR-007 (regla del server) al aceptar este ADR.

## Alternatives Considered

### Paquete por juego (`@arcadekernel/game-asteroids`, …)
- **Pros:** aislamiento máximo por juego.
- **Cons:** duplica infra común (`shared/missions`, `story`, blueprints) o la
  empuja a gameplay-kit a la fuerza; más paquetes que mantener.
- **Rechazo:** la infra compartida de simulación es real y estable; un solo
  paquete la aloja sin ABC de dependencias cruzadas.

### Mantener la simulación en la app + excepción de zona permanente
- **Pros:** cero migración.
- **Cons:** el servidor sigue dependiendo del workspace de la app; la frontera
  es solo documental (Fallow), no estructural.
- **Rechazo:** es el estado actual post-2.2; dejarlo permanente consolida la
  deuda en vez de pagarla.

### Composition root / DI en el servidor
- **Pros:** los rooms dependerían de una interfaz en core.
- **Cons:** los rooms están tipados con genéricos concretos del juego
  (`BaseRoom<State, Registry, Events>`); generalizar `BaseRoom` es más invasivo
  que la extracción y el composition root seguiría importando la app.
- **Rechazo:** coste alto, beneficio parcial.

## Consequences

### Positive
- Grafo de paquetes honesto: `server → core, network, gameplay-kit, games`.
- Simulación testeable y ejecutable en Node sin Expo/RN (CI headless real).
- La app consume la simulación como un paquete más; fronteras verificables
  por Fallow y por `package.json`.

### Negative
- Churn de imports en 3 juegos (mitigado con `git mv` + barrels).
- Un paquete workspace más que versionar/compilar (privado, mismo patrón).

### Risks
- Imports con side-effects al mover barrels (p. ej. registro de mutators en
  `AsteroidsNullGame` vía `src/games/asteroids/index.ts`): mantener los
  side-effects en la capa de presentación si los hay.
- Orden de registro de sistemas juice en headless (red: tests de determinismo
  de 600 ticks y rollback por juego).

## Validation Criteria
- `fallow architecture`: 0 boundary violations con `games-sim = packages/games/src/**`.
- `pnpm run check:agent-guardrails` verde.
- Suites de los 3 juegos + tests del server en verde (incl. paridad Canvas/Skia).
- `grep -r "from \".*src/games" server/src` → 0 resultados.

## Related Decisions
- ADR-007 (Module Boundaries): este ADR la extiende actualizando la regla del server.
- ADR-001 (ECS determinism), ADR-003 (rollback), ADR-004 (fixed timestep):
  la simulación extraída debe seguir cumpliéndolos (mismo código, nueva casa).

## Notas de implementación (derivadas del diagnóstico 2.2)
- `MutatorRegistry`, `HitStopSystem` y los datos de tema (`colors`,
  `GameplayColorMap`, `gameAccents`) ya viven en `gameplay-kit` desde 2.2,
  con shims en la app. Al extraer cada juego, sus imports deben apuntar al
  paquete, no a los shims; los shims se retiran cuando ningún juego los use.
- `registerSharedJuiceSystems` permanece en la app (arrastra
  `KineticFlowSystem → SharedVFXInternal → SkiaContext`): en 2.3, la
  simulación no debe importar presentar-juice; el registro de sistemas de
  presentación lo hace la pantalla al crear el juego en cliente, y el headless
  solo registra hit-stop (`gameplay-kit`).
