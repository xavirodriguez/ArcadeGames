# 11 — Networking y multiplayer 🔴

## 1. Modelo autoritativo

El servidor (`server/`) es la fuente de verdad. El cliente envía **inputs**, no posiciones. El servidor simula y devuelve snapshots.

## 2. Paquetes

- `packages/network` — lógica pura: predicción, interpolación, serialización.
- `packages/network-colyseus` — adaptador Colyseus.
- `server/` — servidor Node.js headless (Colyseus).

## 3. Colyseus

Framework de multiplayer para Node. Define rooms, state sync, mensajes. Ver `server/src/`.

## 4. Flujo de un frame online

1. Cliente captura input → `CompactInputFrame`.
2. Envía al servidor (y aplica localmente = predicción).
3. Servidor recibe, simula, genera snapshot.
4. Cliente recibe snapshot → reconcilia (rollback si difiere).
5. Interpolación de entidades remotas (suavizado visual).

## 5. Serialización binaria

`InputSerializer` comprime inputs a bytes. Ver `packages/network/src/InputSerializer.ts`.

## 6. Boundary rules

El servidor NO puede importar UI. Verificado por linters. `packages/core` tampoco.

## Ejercicio 11

1. Lee `server/src/` (room principal).
2. Traza un input desde el cliente hasta el servidor.
3. Identifica dónde se hace la reconciliación.

## Siguiente

→ `12-ui-y-app.md`
