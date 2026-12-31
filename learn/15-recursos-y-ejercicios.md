# 15 — Recursos y ejercicios prácticos 🟡

## Ejercicios graduales

### Nivel 1 — Lectura
1. Lee `packages/core/src/ecs/World.ts` completo y resume en 10 líneas qué hace.
2. Dibuja el pipeline de un frame (fases + sistemas de un juego).
3. Identifica en `src/games/` un juego que use física y uno que no.

### Nivel 2 — Modificación
4. Añade un nuevo SFX a Pong y emítelo en colisión.
5. Añade un power-up (componente + sistema) a un juego existente.
6. Cambia la velocidad de un juego y verifica determinismo (hash).

### Nivel 3 — Creación
7. Crea el juego "dodge" (módulo 13).
8. Añade touch controls al juego.
9. Añade un HUD con puntuación.

### Nivel 4 — Avanzado
10. Escribe un test unitario de un sistema (Jest).
11. Implementa un snapshot y verifica hash en test.
12. Lee `docs/agents/OPERATING_CONTRACT.md` y ejecuta `pnpm run check:agent-guardrails`.

## Recursos del repo

- `AGENTS.md` — contrato y arquitectura.
- `docs/agents/OPERATING_CONTRACT.md` — reglas operativas.
- `docs/architecture/` — ADRs.
- `docs/engine-reference/` — referencia del engine.
- `docs/ecs-baseline.md` — baseline ECS.
- `packages/core/src/__tests__/` — tests del core (excelente para aprender).

## Comandos clave

```bash
pnpm install
pnpm start              # dev web
pnpm run ci             # lint + typecheck + tests
pnpm run check:agent-guardrails
pnpm run check:i18n-contract
pnpm run check:duplication
```

## Siguientes pasos después del curso

- Contribuye con un PR pequeño (fix + test).
- Lee un ADR completo (`docs/architecture/`).
- Implementa un juego multijugador simple con Colyseus.

## ¡Fin!

Has completado el plan. Vuelve a los módulos cuando necesites repasar. La mejor forma de aprender es **construir**: elige un juego pequeño y hazlo.
