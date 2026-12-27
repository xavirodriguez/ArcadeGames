# ADR-013 — Seeded Random: Xoshiro128\*\*

**Estado:** Pendiente de firma  
**Fecha:** 2026-12-05  
**Contexto:** Reemplazo de `RandomService` (LCG) en `@arcadekernel/core`  
**Autores:** engine-programmer (propuesta), Technical Director + Game Designer (firma)

---

## Decisión

Sustituir el generador LCG actual (`RandomService`) por **Xoshiro128\*\*** (David Blackman & Sebastiano Vigna), implementado como `SeededRandom` en `packages/core/src/random/`.

### Variante: 128, no 256

Se elige **Xoshiro128\*\*** (estado 4× u32 = 128 bits) frente a Xoshiro256\*\* porque la variante 256 requiere palabras de 64 bits, que en JavaScript exigen `BigInt` o emulación con pares de u32 (más coste y más riesgo de divergencia cross-engine). La de 128 usa u32 nativo (`Math.imul` + shifts), determinista entre motores.

### Seeding

- El constructor acepta `number` o `Uint32Array(4)`.
- Si recibe `number`, se expande con **splitmix32** a las 4 palabras del estado.
- Si recibe `Uint32Array`, se **copia** (no alias).
- Estado nulo (las 4 palabras a 0) se **rechaza** con `Error` (el generador quedaría clavado en 0).
- Seeds no enteros / > 2³² / NaN: se hace `Math.trunc` y se toma módulo 2³² (`seed >>> 0` tras truncar). Documentado como comportamiento.

### `fork()`

Definición: el hijo toma una **copia del estado actual del padre** y el **padre hace `jump()`** (2⁶⁴ pasos). Así cada `fork()` reserva un bloque de 2⁶⁴ y los streams no se solapan. El orden de los forks es determinista (depende del orden de llamadas). Las constantes de `jump()` se copian de la implementación de referencia (`xoshiro128starstar.c`): `0x8764000b, 0xf542d2d3, 0x6fa035c3, 0x77f2db5b`.

### API

- `next(): number` — u32 sin signo (`>>> 0`).
- `nextFloat(): number` — `next() / 4294967296` (double, 32 bits de resolución).
- `nextInt(min, max)` — misma convención que `RandomService` (exclusivo en max).
- `nextBoolean(p?)`.
- `getState(): Uint32Array` — devuelve **copia**.
- `setState(state)` — copia al entrar, rechaza nulo.
- `fork(): SeededRandom` — como se define arriba.

### Serialización

- `getState()` → `Array.from(state)` al serializar JSON (no `{"0":..}`).
- Snapshots añaden campo `rngVersion`. Los snapshots legacy (sin `rngVersion`) se **rechazan** con error claro.

### Por qué no LCG

El LCG actual tiene periodo ~233 280, patrones visibles en secuencias largas y no permite `fork()` real. Xoshiro128\*\* tiene periodo 2¹²⁸−1, pasa BigCrush y admite `jump()`.

## Consecuencias

- Todos los hashes de determinismo cambian (se regeneran en el mismo PR).
- Cliente y servidor deben desplegarse a la vez (desync en primer tick si uno usa LCG y otro Xoshiro).
- `RandomService` se elimina solo si no hay consumidores externos (verificar con grep); si los hay, se depreca.

## Firmas

| Rol | Nombre | Fecha | Firma |
|-----|--------|-------|-------|
| Technical Director | | | |
| Game Designer | | | |