# ST-004: Snapshot System + FNV-1a Hash

> **Epic:** EP-001 (Core ECS & Determinism)
> **Status:** IN_PROGRESS
> **Type:** feature
> **Estimate:** 3 days
> **Assignee:** engine-programmer
> **Reviewer:** technical-director
> **Sprint:** sprint-001-foundation
> **Created:** 2026-12-03

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | `GDD-CORE-01.4` (Snapshots & Verification) |
| **ADR Refs** | ADR-001 (Determinism), ADR-003 (Rollback Netcode) |
| **GDD Coverage** | All 5 GDDs (multiplayer + replay) |
| **Epic** | EP-001 |

---

## Acceptance Criteria

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | `World.takeSnapshot()` returns SoA (Structure of Arrays) format | Unit test: binary layout |
| AC-02 | `World.restoreSnapshot(snapshot)` restores exact state | Test: restore → hash matches |
| AC-03 | `SnapshotHash.hashSoA(snapshot)` = FNV-1a 64-bit | Test: known vectors, determinism |
| AC-04 | Hash matches after rollback re-simulation | Integration: rewind → replay → verify |
| AC-04 | Snapshot includes: entities, components, resources, tick, random states | Test: full state capture |
| AC-05 | `ComponentCloner` used for deep copy (no references) | Test: mutation after snapshot doesn't affect original |
| AC-06 | Serialization: `SnapshotSerializer` (binary, compact) | Test: size < threshold, round-trip |
| AC-07 | Performance: snapshot < 1ms for 10k entities | Benchmark in CI |

---

## Technical Specification

### File Structure (`packages/core/src/snapshots/`)
```
Snapshot.ts           # SoA types: EntitySnapshot, ComponentSnapshot, ResourceSnapshot
SnapshotHash.ts       # FNV-1a 64-bit implementation
ComponentCloner.ts    # Deep clone (used by snapshot)
SnapshotSerializer.ts # Binary encode/decode
index.ts
```

### Snapshot Format (SoA)
```typescript
// Structure of Arrays — cache-friendly, network-efficient
interface WorldSnapshot {
  tick: number;
  time: number;
  // Entities: packed arrays
  entityIds: Uint32Array;           // [entityId1, entityId2, ...]
  entityVersions: Uint32Array;      // Generation for validation
  // Components: per-component-type arrays
  components: Map<ComponentType, ComponentSnapshot>;
  // Resources: serialized
  resources: Map<string, SerializedData>;
  // Random states
  gameplayRandomState: Uint32Array; // 4× u32
  renderRandomState: Uint32Array;   // 4× u32
}

interface ComponentSnapshot {
  type: ComponentType;
  entityIndices: Uint32Array;       // Index into entityIds
  data: Map<string, TypedArray>;    // Field name → typed array (SoA)
}
```

### FNV-1a Hash (64-bit)
```typescript
// packages/core/src/snapshots/SnapshotHash.ts
class SnapshotHash {
  static readonly FNV_OFFSET_BASIS = 0xcbf29ce484222325n;
  static readonly FNV_PRIME = 0x100000001b3n;
  
  static hashSoA(snapshot: WorldSnapshot): bigint {
    let hash = this.FNV_OFFSET_BASIS;
    // Hash tick, time
    hash = this.fnv1a(hash, snapshot.tick);
    hash = this.fnv1a(hash, snapshot.time);
    // Hash entities
    for (const id of snapshot.entityIds) hash = this.fnv1a(hash, id);
    for (const v of snapshot.entityVersions) hash = this.fnv1a(hash, v);
    // Hash components (deterministic order by type name)
    for (const [type, comp] of snapshot.components) {
      hash = this.fnv1aString(hash, type);
      // Hash each field's typed array
      for (const [field, arr] of comp.data) {
        hash = this.fnv1aString(hash, field);
        for (const val of arr) hash = this.fnv1a(hash, val);
      }
    }
    // Hash resources
    // Hash random states
    return hash;
  }
  
  private static fnv1a(hash: bigint, value: number | bigint): bigint {
    return (hash ^ BigInt(value)) * this.FNV_PRIME;
  }
}
```

### Usage in Rollback (ADR-003)
```typescript
// Client reconciliation
function reconcile(serverTick: number, serverSnapshot: WorldSnapshot, serverInputs: InputFrame[]) {
  // 1. Find local snapshot at serverTick
  const localSnapshot = ringBuffer.getSnapshot(serverTick);
  
  // 2. Verify hash matches (no desync)
  if (SnapshotHash.hashSoA(localSnapshot) !== SnapshotHash.hashSoA(serverSnapshot)) {
    // DESYNC → full resync required
    triggerFullResync();
    return;
  }
  
  // 3. Replay corrected inputs from serverTick → now
  world.restoreSnapshot(serverSnapshot);
  for (const input of serverInputs) {
    world.step(FIXED_DT, input);
  }
  
  // 4. Verify final hash
  assert(SnapshotHash.hashSoA(world.takeSnapshot()) === expectedHash);
}
```

---

## Test Evidence Path
`production/qa/evidence/ST-004/`

| Test File | Coverage |
|-----------|----------|
| `SnapshotHash.test.ts` | FNV-1a vectors, SoA hashing determinism |
| `Snapshot.test.ts` | take/restore round-trip, ComponentCloner independence |
| `SnapshotSerializer.test.ts` | Binary encode/decode, size bounds |
| `RollbackReconciliation.test.ts` | Full rewind/replay/verify cycle (integration) |

---

## Definition of Done

- [ ] Implementation complete in `packages/core/src/snapshots/`
- [ ] All 4 test files pass
- [ ] TypeScript strict + ratchets pass
- [ ] Performance: snapshot < 1ms @ 10k entities (CI benchmark)
- [ ] Documentation: `docs/engine-reference/arcadekernel-core.md` updated
- [ ] Code review: `/code-review` PASS

---

## Dependencies

| Requires | Story |
|----------|-------|
| `World`, `ComponentCloner`, `gameplayRandom`/`renderRandom` resources | ST-001, ST-003 |

---

## Notes

> **Critical for ADR-003 (Rollback Netcode).** The FNV-1a hash is the desync detector. Must be fast (< 0.1ms) and perfectly deterministic.
>
> **SoA format** enables efficient network transmission (ADR-003) and cache-friendly iteration.
>
> **ComponentCloner** must handle: nested objects, typed arrays, circular refs (none allowed), component versioning.