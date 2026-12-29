import { EventBus } from "../src/events/EventBus";

describe("EventBus onListenerError", () => {
  it("isolates throwing listeners and reports error with event context", () => {
    const reported: Array<{ error: unknown; event: string; chain: readonly string[] }> = [];
    const received: string[] = [];

    const bus = new EventBus<{ ping: { id: number } }>({
      onListenerError: (error, context) => {
        reported.push({ error, event: context.event, chain: context.chain });
      },
    });

    const boom = new Error("listener failure");
    bus.on("ping", () => {
      throw boom;
    });
    bus.on("ping", (payload) => {
      received.push(`ok:${payload.id}`);
    });

    bus.emit("ping", { id: 7 });

    expect(received).toEqual(["ok:7"]);
    expect(reported).toHaveLength(1);
    expect(reported[0].error).toBe(boom);
    expect(reported[0].event).toBe("ping");
    expect(reported[0].chain).toEqual(["ping"]);
  });

  it("keeps isolating listeners when onListenerError is omitted", () => {
    const bus = new EventBus<{ ping: number }>();
    const received: number[] = [];

    bus.on("ping", () => {
      throw new Error("boom");
    });
    bus.on("ping", (payload) => {
      received.push(payload);
    });

    expect(() => bus.emit("ping", 42)).not.toThrow();
    expect(received).toEqual([42]);
  });
});
