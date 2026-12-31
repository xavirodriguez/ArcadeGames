# @arcadekernel/network-colyseus

Colyseus implementation of the `NetworkTransport` contract defined in `@arcadekernel/core`. Connects **ArcadeKernel**'s authoritative-multiplayer abstractions to a Colyseus server (such as `server/` in the `ArcadeGames` repository).

## Installation

```bash
pnpm add @arcadekernel/network-colyseus @arcadekernel/core @colyseus/sdk
```

## What lives here

- `ColyseusTransport` — implements `NetworkTransport` using `@colyseus/sdk`, bridging room connection, state synchronization, and message dispatch into the ECS `NetworkManager`.

## Dependencies & peer dependencies

- `@arcadekernel/core` — provides the `NetworkTransport` contract and network component types.
- `@colyseus/sdk` (`^0.17.0`, peer dependency) — Colyseus client SDK.

Per `@arcadekernel/core` boundary rules, `@colyseus/*` imports are isolated to transport adapters and app/server layers — never inside `@arcadekernel/core`.

## Scripts

```bash
pnpm --filter=@arcadekernel/network-colyseus build
pnpm --filter=@arcadekernel/network-colyseus typecheck
pnpm --filter=@arcadekernel/network-colyseus test
pnpm --filter=@arcadekernel/network-colyseus lint
```

## Related

- `server/` — authoritative Colyseus room implementation this transport connects to.
