# @arcadekernel/network

Transport-agnostic networking primitives shared by every **ArcadeKernel** multiplayer transport implementation. Depends only on `@arcadekernel/core` — no Colyseus, no WebSocket implementation, and no platform code.

## Installation

```bash
pnpm add @arcadekernel/network @arcadekernel/core
```

## What lives here

- `NetTypes` — shared type definitions for network messages and state payloads.
- `InputRingBuffer` / `InputSerializer` — capture and serialize local input frames for transmission and rollback lookup.
- `PredictionBuffer` / `RemoteInputPredictor` — client-side prediction buffers and remote input prediction helpers.
- `InterpolationSystem` — smooths remote entity state between authoritative server snapshots.
- `ReplayManager` — replays recorded input/state sequences using the same determinism guarantees as `@arcadekernel/core`.

## Design constraints

This package defines the transport-agnostic *logic* of netcode (prediction, interpolation, serialization). Concrete wire protocols and room lifecycle live in transport-specific adapters such as `@arcadekernel/network-colyseus`. Enforced via `scripts/check-network-boundaries.sh`.

## Scripts

```bash
pnpm --filter=@arcadekernel/network build
pnpm --filter=@arcadekernel/network typecheck
pnpm --filter=@arcadekernel/network lint
```
