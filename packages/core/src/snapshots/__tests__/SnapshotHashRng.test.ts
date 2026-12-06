/**
 * State-hash coverage for the authoritative gameplay PRNG.
 *
 * `seed`/`rngState` are constant legacy fields, so hashing them alone cannot
 * detect RNG divergence. These tests pin the full `gameplayRngState` into both
 * snapshot layouts.
 */
import { World } from "../../ecs/World";
import { hashWorldSnapshot } from "../SnapshotHash";
import type { SoAWorldSnapshot, WorldSnapshot } from "../WorldSnapshot";

function perturbGameplayRngState(snapshot: WorldSnapshot): WorldSnapshot {
  const state = [...(snapshot.gameplayRngState ?? [])];
  state[0] = ((state[0] ?? 0) + 1) >>> 0;
  return { ...snapshot, gameplayRngState: state } as WorldSnapshot;
}

describe("Snapshot hashing covers gameplay RNG state", () => {
  it("AoS: detects a gameplay RNG state divergence", () => {
    const world = new World();
    const baseline = world.snapshot();
    const perturbed = perturbGameplayRngState(baseline);

    expect(perturbed.gameplayRngState).not.toEqual(baseline.gameplayRngState);
    expect(hashWorldSnapshot(perturbed)).not.toBe(hashWorldSnapshot(baseline));
  });

  it("SoA: detects a gameplay RNG state divergence", () => {
    const world = new World();
    world.setResource("UseSoASnapshots", true);
    const baseline = world.snapshot() as SoAWorldSnapshot;
    const perturbed = perturbGameplayRngState(baseline) as SoAWorldSnapshot;

    expect(hashWorldSnapshot(perturbed)).not.toBe(hashWorldSnapshot(baseline));
  });

  it("identical state still hashes identically", () => {
    const world = new World();
    const first = world.snapshot();
    const second = world.snapshot();

    expect(hashWorldSnapshot(first)).toBe(hashWorldSnapshot(second));
  });
});
