# ADR-011: Vertical Shmup Bullet Budget (512 + 128, Deterministic Rejection)

## Status
Accepted (2026-12-13) — aprueba ST-094A (Vertical Shmup Bullet Budget). Tope activo 512/128, `ShmupBulletBudget`, `tryAcquireBullet` sin reciclaje FIFO ni prioridad por tipo.

## Date
2026-12-04

## Context

El GDD de Vertical Shmup fija **512 balas enemigas** como presupuesto de render y
colisión (`AC-01`). La implementación actual usa `ProjectilePool`/`PrefabPool`,
cuyo `maxSize` limita **instancias idle**, no balas activas. No existe un tope de
balas activas: un patrón que spawnee 600 balas las crea todas. Esto rompe:

- El presupuesto de rendimiento móvil (60 fps).
- La reproducibilidad de la densidad (el pool crece según el patrón, no según un
  contrato).
- La capacidad de escribir un test falsable de “512, no 513”.

Además, el `ProjectilePool.acquire()` actual devuelve siempre `Entity`. No hay
una ruta de rechazo que los patrones puedan manejar sin lanzar excepciones en
mitad de un tick.

## Decision

### 1. Topes activos

| Pool | Tope activo | Prewarm | `maxSize` idle |
|---|---:|---:|---:|
| `ShmupEnemyBulletPool` | **512** | 512 | 640 |
| `ShmupPlayerBulletPool` | **128** | 128 | 160 |
| Total proyectiles | **640** | 640 | 800 |

- 512 es el contrato del GDD para balas enemigas.
- 128 es el presupuesto de balas de jugador (Type-A L4 + 2 options).
- 640 es el presupuesto de render; si se alcanza, el rechazo es por pool, no
  global. Un pool no puede comerse el presupuesto del otro.

### 2. Contador determinista

Se añade un recurso `ShmupBulletBudget`:

```ts
interface ShmupBulletBudget {
  enemyActive: number;
  playerActive: number;
  enemyCap: number;   // 512
  playerCap: number;  // 128
}
```

- Un `ShmupBulletBudgetSystem` corre en `SystemPhase.Input`, **antes** de los
  sistemas de spawn, y reconcilia `enemyActive`/`playerActive` contando las
  entidades con `ShmupEnemyBullet`/`ShmupPlayerBullet` en el mundo.
- `tryAcquireBullet()` incrementa el contador del pool correspondiente.
- El contador es **derivado** y no se serializa en snapshots. Se recalcula al
  inicio de cada tick; un valor stale nunca dura más de un tick.
- No se usa `world.query()` por cada spawn; el query es una vez por tick.

### 3. API de adquisición

```ts
// src/games/vertical-shmup/EntityPool.ts
public tryAcquireBullet(world: World, params: ProjectileParams): Entity | undefined;
```

- Devuelve `undefined` si el pool está en el tope.
- No lanza, no recicla la bala más antigua y no modifica el RNG.
- Los patrones deben manejar `undefined`: `const e = pool.tryAcquireBullet(...); if (!e) continue;`
- `acquireBullet()` se mantiene solo como alias de test que falla con un mensaje
  explícito si se supera el tope; el runtime usa `tryAcquireBullet()`.

### 4. Semántica de rechazo

- **Rechazo determinista:** mismo seed + mismos inputs + mismo estado → mismo
  conjunto de balas aceptadas y rechazadas.
- **No se recicla la bala más antigua.** Reciclar cambia el gameplay (borra una
  bala que el jugador iba a esquivar) y hace que el test 512/513 no sea estable.
- **No se prioriza por tipo.** Un sistema de prioridad añade estado y hace que el
  patrón dependa de la composición global; se descarta para v1.0.
- **El RNG se consume antes o después del chequeo, pero siempre de forma
  determinista.** Se documenta por patrón; el test de determinismo cubre ambos.

### 5. Telemetría y debug

- Evento `shmup:bullet_rejected` con `{ pool, patternId, tick, active, cap }`.
- Rate-limit a 1 evento por patrón por 60 ticks para no inundar.
- Overlay de debug: `bullets: 512/512 (rejected: 3)`.
- En release, solo se registra el contador agregado; sin PII.

### 6. Prewarm y cero allocations

- `initialSize` 512/128; `maxSize` idle 640/160.
- El hot path no crea arrays, objetos temporales ni closures por bala.
- El pool se precalienta en `onInit()` del juego, no en el primer tick.

## Alternatives considered

| Alternativa | Veredicto |
|---|---|
| Reusar `PrefabPool.maxSize` como tope activo | Rechazada: `maxSize` limita idle, no activo; no hay rechazo. |
| Reciclar la bala más antigua (FIFO) | Rechazada: cambia el gameplay y puede eliminar una bala justa. |
| Prioridad por tipo de bala | Rechazada para v1.0: estado global y tests frágiles. |
| Query por spawn | Rechazada: O(n) por bala; a 512 balas y 60 Hz es innecesario. |
| Cap global 512 (enemigas + jugador) | Rechazada: el jugador perdería balas por presión enemiga. |

## Consequences

- **Positivas:** presupuesto claro, test 512/513 posible, sin allocations en hot
  path, comportamiento determinista.
- **Negativas:** los patrones pueden recortarse en densidad alta; el diseñador
  debe presupuestar patrones por sección. El rechazo debe instrumentarse para
  detectar contenido que no cabe.
- **Riesgo:** si el contador se reconcilia mal, se rechazan balas de más. El test
  de “512 aceptadas, 513 rechazada, tras destruir 1 se acepta 1” lo cubre.

## Test plan

1. **513 test:** llenar 512 balas enemigas, pedir la 513 → `undefined`, query
   sigue en 512, hash igual entre dos ejecuciones.
2. **Reclaim test:** destruir 10 balas, avanzar un tick, pedir 10 → aceptadas;
   pedir 11ª → rechazada.
3. **Determinism test:** mismo seed/inputs con y sin rechazos → mismos hashes.
4. **Perf test:** 512 enemigas + 128 jugador a 60 fps en iPhone 12 / Pixel 5.
5. **Telemetry test:** el evento se emite una vez por patrón/ventana.

## Rollout

- M2: `ShmupBulletBudget` + `tryAcquireBullet` + tests.
- M3: patrones de Stage 1 usan la API y el overlay.
- M5: perf/soak con 512 + 128.

## References

- `design/gdds/GDD-VERTICAL_SHMUP.md` §4.2, AC-01.
- `src/games/vertical-shmup/EntityPool.ts`
- `packages/core/src/utils/PrefabPool.ts`
- `packages/core/src/utils/ProjectilePool.ts`
