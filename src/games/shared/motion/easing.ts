/**
 * Cubic smoothstep over normalized progress.
 *
 * The input is clamped to [0, 1], and the scalar result is deterministic,
 * allocation-free, and independent of ECS, rendering backends, and wall time.
 */
export function smoothstep01(progress: number): number {
  const t = Math.max(0, Math.min(1, progress));
  return t * t * (3 - 2 * t);
}
