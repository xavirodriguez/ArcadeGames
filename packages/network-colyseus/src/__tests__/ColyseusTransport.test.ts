import assert from "node:assert/strict";
import test from "node:test";
import { ColyseusTransport } from "../ColyseusTransport";
import { Client, Room } from "@colyseus/sdk";

interface MockRoomState {
  sent: Array<{ type: string; message: unknown }>;
  left: boolean;
  wildcardHandler?: (type: unknown, message: unknown) => void;
}

function installMockJoinOrCreate(room: Room, state: MockRoomState) {
  const calls: Array<{ roomName: string; options: unknown }> = [];
  const original = Client.prototype.joinOrCreate;
  Client.prototype.joinOrCreate = async function <T>(roomName: string, options?: unknown): Promise<Room<T>> {
    calls.push({ roomName, options });
    return room as Room<T>;
  };
  return {
    calls,
    state,
    restore() {
      Client.prototype.joinOrCreate = original;
    },
  };
}

function createMockRoom(): { room: Room; state: MockRoomState } {
  const state: MockRoomState = {
    sent: [],
    left: false,
  };
  const room = new Room("mock");
  room.send = (type: string | number, message?: unknown) => {
    state.sent.push({ type: String(type), message });
  };
  room.onMessage = ((type: string | number, handler: (message: unknown) => void) => {
    if (type === "*") {
      state.wildcardHandler = handler as (type: unknown, message: unknown) => void;
    }
    return () => {};
  }) as Room["onMessage"];
  room.leave = async () => {
    state.left = true;
    return 1000;
  };
  return { room, state };
}

test("connect extracts room name from URL path and dispatches wildcard messages", async () => {
  const { room: mockRoom, state } = createMockRoom();
  const patch = installMockJoinOrCreate(mockRoom, state);
  try {
    const transport = new ColyseusTransport("fallback", { seed: 7 });
    const received: Array<{ kind: string; payload: unknown }> = [];
    transport.onMessage("state", (msg) => received.push({ kind: "state", payload: msg }));
    transport.onMessage("42", (msg) => received.push({ kind: "num", payload: msg }));

    await transport.connect("ws://localhost:2567/asteroids");

    assert.equal(patch.calls.length, 1);
    assert.equal(patch.calls[0].roomName, "asteroids");
    assert.deepEqual(patch.calls[0].options, { seed: 7 });
    assert.equal(transport.getRoom(), mockRoom);

    state.wildcardHandler?.("state", { tick: 1 });
    state.wildcardHandler?.(42, "numeric-type");
    state.wildcardHandler?.("ignored", "noop");

    assert.deepEqual(received, [
      { kind: "state", payload: { tick: 1 } },
      { kind: "num", payload: "numeric-type" },
    ]);

    transport.send("input", { tick: 2 });
    assert.deepEqual(state.sent, [{ type: "input", message: { tick: 2 } }]);

    transport.disconnect();
    assert.equal(state.left, true);
    assert.equal(transport.getRoom(), null);

    // After disconnect, send is a safe no-op and handlers are cleared.
    transport.send("input", { tick: 3 });
    assert.equal(state.sent.length, 1);
    state.wildcardHandler?.("state", { tick: 4 });
    assert.equal(received.length, 2);
  } finally {
    patch.restore();
  }
});

test("connect falls back to default room name on URL without path and rejects malformed URLs", async () => {
  const { room: mockRoom, state } = createMockRoom();
  const patch = installMockJoinOrCreate(mockRoom, state);
  try {
    const transport = new ColyseusTransport("default-room");
    await transport.connect("ws://localhost:2567");
    assert.equal(patch.calls[0].roomName, "default-room");
    transport.disconnect();

    await assert.rejects(() => transport.connect("not-a-valid-url"), {
      code: "ERR_INVALID_URL",
    });
  } finally {
    patch.restore();
  }
});

test("send before connect is a safe no-op", () => {
  const transport = new ColyseusTransport();
  assert.doesNotThrow(() => transport.send("ping", {}));
  assert.equal(transport.getRoom(), null);
  assert.equal(transport.isOffline, false);
});
