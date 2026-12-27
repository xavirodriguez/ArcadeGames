/**
 * Pure breadth-first chain-explosion propagation over blast-radius overlaps.
 *
 * @remarks
 * Computes the ordered detonation sequence without touching `World`, components
 * or event buses. The caller applies damage, VFX and structural removals using
 * its own `WorldCommandBuffer`, which preserves deterministic mutation order
 * and rollback compatibility. Promoted from the 20-scenario Asteroids campaign
 * (ADR-024).
 *
 * @example
 * ```ts
 * import { computeChainDetonations } from "@arcadekernel/gameplay-kit";
 *
 * const blasts = computeChainDetonations(
 *   { x: 400, y: 270, radius: 60 },
 *   mines, // Array<{ x: number; y: number; radius: number; blastRadius: number }>
 * );
 * for (const blast of blasts) applyBlastDamage(blast);
 * ```
 *
 * @public
 */

/** A single blast epicenter and its effective radius. */
export interface ChainBlast {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

/** Any entity that can propagate a chain reaction when caught inside a blast. */
export interface ChainExplosionTarget {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  /** When positive, this target detonates with this radius after being caught. */
  readonly blastRadius?: number;
}

/**
 * Computes the ordered BFS detonation list starting from `initial`.
 *
 * @param initial - Triggering blast (included as the first element of the result).
 * @param candidates - Chainable targets in deterministic scan order (e.g. mine/reactor entities).
 * @param isAlreadyDestroyed - Optional predicate to exclude targets destroyed before ignition.
 * @returns Ordered detonations; each propagated target is visited at most once.
 *
 * @example
 * ```ts
 * const detonations = computeChainDetonations(
 *   { x: originX, y: originY, radius: initialRadius },
 *   candidateMines,
 *   (mine) => destroyed.has(mine.entity),
 * );
 * const chainCount = detonations.length;
 * ```
 *
 * @public
 */
export function computeChainDetonations<T extends ChainExplosionTarget>(
  initial: ChainBlast,
  candidates: ReadonlyArray<T>,
  isAlreadyDestroyed?: (target: T) => boolean,
): ChainBlast[] {
  const eligible: T[] = [];
  for (let i = 0; i < candidates.length; i++) {
    const target = candidates[i];
    if (!(target.blastRadius && target.blastRadius > 0)) continue;
    if (isAlreadyDestroyed?.(target)) continue;
    eligible.push(target);
  }

  const blasts: ChainBlast[] = [initial];
  const visited = new Set<T>();
  let head = 0;

  while (head < blasts.length) {
    const blast = blasts[head++];
    const rSq = blast.radius * blast.radius;
    for (let i = 0; i < eligible.length; i++) {
      const target = eligible[i];
      if (visited.has(target)) continue;
      const dx = target.x - blast.x;
      const dy = target.y - blast.y;
      if (dx * dx + dy * dy <= rSq) {
        visited.add(target);
        blasts.push({
          x: target.x,
          y: target.y,
          radius: target.blastRadius!,
        });
      }
    }
  }

  return blasts;
}
