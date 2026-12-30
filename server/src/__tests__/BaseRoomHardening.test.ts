import { Schema } from "@colyseus/schema";
import { type Client } from "@colyseus/core";
import { BaseRoom } from "../BaseRoom";

class TestState extends Schema {
  serverTick = 0;
  lastProcessedTick = 0;
  gameStarted = false;
  protocolVersion = 1;
}

class TestHardeningRoom extends BaseRoom<TestState> {
  public spawnCount = 0;

  protected setupSimulation(): void {
    this.setState(new TestState());
    this.allowedActions = ["fire"];
  }

  protected spawnPlayer(): number {
    this.spawnCount += 1;
    return this.spawnCount;
  }

  protected despawnPlayer(): void {}
  protected syncWorldToSchema(): void {}

  public getFixedTimeStep(): number {
    return this.fixedTimeStep;
  }

  public getHostSessionId(): string | null {
    return this.hostSessionId;
  }

  public checkIsHost(client?: Pick<Client, "sessionId">): boolean {
    return this.isHost(client);
  }

  public joinClient(client: { sessionId: string; send: jest.Mock }, options: unknown = {}): void {
    Reflect.apply(this.onJoin, this, [client, options]);
  }

  public sendInput(client: { sessionId: string; send: jest.Mock }, frame: unknown): void {
    Reflect.apply(this.handleInputMessage, this, [client, frame]);
  }

  public getBufferedInput(sessionId: string, tick: number) {
    return this.inputBuffers.get(sessionId)?.get(tick);
  }

  public runCleanup(client: { sessionId: string; send: jest.Mock }): void {
    Reflect.apply(this.cleanupClient, this, [client]);
  }
}

function makeClient(sessionId: string): { sessionId: string; send: jest.Mock } {
  return { sessionId, send: jest.fn() };
}

describe("BaseRoom MP-05 hardening", () => {
  it("defaults fixedTimeStep to 1/60 seconds (MP-A05)", () => {
    const room = new TestHardeningRoom();
    expect(room.getFixedTimeStep()).toBeCloseTo(1 / 60, 6);
  });

  it("rejects input frames with incompatible protocolVersion without mutating buffers", async () => {
    const room = new TestHardeningRoom();
    jest.spyOn(room, "setState").mockImplementation((s) => {
      room.state = s;
    });
    jest.spyOn(room, "setPatchRate").mockImplementation(() => {});
    jest.spyOn(room, "setSimulationInterval").mockImplementation(() => {});
    jest.spyOn(room, "onMessage").mockImplementation(() => () => {});
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});

    await room.onCreate({});
    const client = makeClient("s1");
    room.joinClient(client, {});

    room.sendInput(client, {
      protocolVersion: 99,
      tick: 2,
      timestamp: 100,
      actions: ["fire"],
      axes: {},
    });

    expect(room.getBufferedInput("s1", 2)).toBeUndefined();
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("Protocol version mismatch"));

    warnSpy.mockRestore();
    room.onDispose();
  });

  it("assigns the first joined client as host and transfers host on final leave", async () => {
    const room = new TestHardeningRoom();
    jest.spyOn(room, "setState").mockImplementation((s) => {
      room.state = s;
    });
    jest.spyOn(room, "setPatchRate").mockImplementation(() => {});
    jest.spyOn(room, "setSimulationInterval").mockImplementation(() => {});
    jest.spyOn(room, "onMessage").mockImplementation(() => () => {});

    await room.onCreate({});
    const host = makeClient("host-1");
    const guest = makeClient("guest-2");

    // Before anyone joins, host check permits bootstrap.
    expect(room.checkIsHost(undefined)).toBe(true);

    room.joinClient(host, {});
    room.joinClient(guest, {});

    expect(room.getHostSessionId()).toBe("host-1");
    expect(room.checkIsHost(host)).toBe(true);
    expect(room.checkIsHost(guest)).toBe(false);
    expect(room.checkIsHost(undefined)).toBe(false);

    room.runCleanup(host);
    expect(room.getHostSessionId()).toBe("guest-2");
    expect(room.checkIsHost(guest)).toBe(true);

    room.runCleanup(guest);
    expect(room.getHostSessionId()).toBeNull();
    room.onDispose();
  });
});
