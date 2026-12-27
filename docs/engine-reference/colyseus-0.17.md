# Colyseus 0.17 — Pinned Version Reference

> **Version:** `@colyseus/sdk@^0.17.37` (client), `@colyseus/core@^0.17.x` (server)
> **Protocol:** Binary (MessagePack) over WebSocket
> **Repo:** https://github.com/colyseus/colyseus

---

## Client SDK (`@colyseus/sdk`)
| Class | Purpose |
|-------|---------|
| `Client` | Connection manager: `new Client(wsUrl)` |
| `Room<State>` | Room connection: `join()`, `leave()`, `onStateChange`, `onMessage` |
| `RoomState` | Schema-defined state (auto-synced) |
| `Schema` | State definition: `@type()`, `@filter()` |
| `ArraySchema`, `MapSchema` | Observable collections |

## Server Core (`@colyseus/core`)
| Class | Purpose |
|-------|---------|
| `Server` | HTTP + WebSocket server |
| `Room<State>` | Authoritative room logic |
| `matchMaker` | Room listing, joining, creating |
| `Presence` | User presence (online/offline) |

## State Schema (Server → Client Sync)
```typescript
// Server: define schema
import { Schema, type, ArraySchema, MapSchema } from '@colyseus/schema';

class PlayerState extends Schema {
  @type("uint8") id: number = 0;
  @type("float32") x: number = 0;
  @type("float32") y: number = 0;
  @type("float32") rotation: number = 0;
  @type("uint8") health: number = 100;
  @type("string") name: string = "";
}

class GameState extends Schema {
  @type({ map: PlayerState }) players = new MapSchema<PlayerState>();
  @type("uint32") tick: number = 0;
  @type("uint16") seed: number = 0;
}

// Room
class GameRoom extends Room<GameState> {
  onCreate(options) {
    this.setState(new GameState());
    this.setSimulationInterval((dt) => this.fixedUpdate(dt), 1000/60);
  }
  
  fixedUpdate(dt: number) {
    // Authoritative simulation (uses @arcadekernel/core World)
    this.world.step(dt);
    this.state.tick = this.world.tick;
    // Sync entities → state.players
  }
}
```

## Client Connection (ArcadeKernel Integration)
```typescript
// packages/network-colyseus/src/ColyseusClient.ts
const client = new Client('wss://server.example.com');
const room = await client.joinOrCreate<GameState>('game', { 
  gameId: 'asteroids',
  playerName: 'Player1' 
});

// State sync callback
room.state.players.onAdd = (player, sessionId) => {
  // Create local entity, interpolate
};
room.state.players.onChange = (player, sessionId) => {
  // Update interpolator target
};
room.state.players.onRemove = (player, sessionId) => {
  // Remove local entity
};

// Send input (CompactInputFrame)
room.send('input', compactInputFrame);
```

## ArcadeKernel Network Integration
| Package | Role |
|---------|------|
| `@arcadekernel/network` | Prediction, reconciliation, serialization |
| `@arcadekernel/network-colyseus` | Colyseus transport adapter |
| `server/` | Authoritative simulation (headless) |

## Message Types (Custom)
```typescript
// Client → Server
room.send('input', compactInputFrame);  // Every tick
room.send('ping', { t: Date.now() });   // RTT measurement

// Server → Client (via state sync + custom messages)
room.onMessage('snapshot', (data) => { /* full state */ });
room.onMessage('pong', (data) => { /* RTT calc */ });
```

## Deployment
| Target | Command |
|--------|---------|
| Local dev | `pnpm --filter=server dev` |
| Docker | `docker build -t arcadekernel-server ./server` |
| Fly.io / Railway / Render | `fly deploy` / `railway up` |
| Health check | `GET /health` → `{ status: 'ok', rooms: 3 }` |

## Scaling Considerations
- **Single-threaded** per room (Node.js event loop)
- **Horizontal scaling**: Multiple room processes + matchmaker
- **State size**: Keep schema minimal (SoA snapshots via `@arcadekernel/network`)
- **Tick rate**: 60Hz fixed (matches client `GameLoop`)

## Upgrade Notes
| From | To | Breaking |
|------|-----|----------|
| 0.16 | 0.17 | Schema API changes, `onMessage` signature |
| 0.15 | 0.16 | New matchmaker, presence v2 |

> Test multiplayer thoroughly after Colyseus upgrade — creates ADR.
