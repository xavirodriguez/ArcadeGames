import {
  BaseGame,
  Component,
  ComponentRegistry,
  CompactInputFrame,
  EventRegistry,
  RollbackSimulation,
  SnapshotBuffer,
  System,
  SystemPhase,
  World,
} from "@arcadekernel/core";
import { InputRingBuffer } from "../InputRingBuffer";
import { InputSerializer } from "../InputSerializer";
import { InputFrame } from "../NetTypes";

interface ShipStateComponent extends Component {
  type: "ShipState";
  x: number;
  y: number;
  rotation: number;
  shootBit: number;
  cooldown: number;
}

interface ProjectileStateComponent extends Component {
  type: "ProjectileState";
  x: number;
  y: number;
  vx: number;
  vy: number;
  owner: string;
}

interface RollbackComponentRegistry extends ComponentRegistry {
  ShipState: ShipStateComponent;
  ProjectileState: ProjectileStateComponent;
}

interface RollbackEventRegistry extends EventRegistry {
  "projectile:fired": { x: number; y: number };
}

class ProjectileRollbackSystem extends System<RollbackComponentRegistry, RollbackEventRegistry> {
  public update(world: World<RollbackComponentRegistry, RollbackEventRegistry>, dt: number): void {
    const projectiles = world.query("ProjectileState");
    for (let i = 0; i < projectiles.length; i++) {
      const entity = projectiles[i];
      const proj = world.getMutableComponent(entity, "ProjectileState");
      if (!proj) continue;
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
    }

    const ships = world.query("ShipState");
    for (let i = 0; i < ships.length; i++) {
      const entity = ships[i];
      const ship = world.getMutableComponent(entity, "ShipState");
      if (!ship) continue;

      if (ship.cooldown > 0) {
        ship.cooldown = Math.max(0, ship.cooldown - dt);
      }

      if ((ship.shootBit & 1) !== 0 && ship.cooldown <= 0) {
        const spread = (world.gameplayRandom.next() - 0.5) * 0.02;
        const angle = ship.rotation + spread;
        const speed = 300;
        const vx = Math.cos(angle) * speed;
        const vy = Math.sin(angle) * speed;

        const bullet = world.reserveEntityId();
        world.getCommandBuffer().createEntity(bullet);
        world.getCommandBuffer().addComponent(bullet, {
          type: "ProjectileState",
          x: ship.x,
          y: ship.y,
          vx,
          vy,
          owner: "player-1",
        });

        ship.cooldown = 0.25;
        world.getEventBus()?.emitDeferred("projectile:fired", { x: ship.x, y: ship.y });
      }
    }
  }
}

class DeterministicProjectileGame extends BaseGame<
  { ticks: number },
  Record<string, boolean>,
  RollbackComponentRegistry,
  RollbackEventRegistry
> {
  constructor(seed: number) {
    super({
      headless: true,
      manualLoop: true,
      gameOptions: { seed },
    });
  }

  public override update(dt: number): void {
    this.world.update(dt);
  }

  protected override async onRegisterSystems(): Promise<void> {
    this.world.addSystem(new ProjectileRollbackSystem(), { phase: SystemPhase.Simulation });
  }

  protected override async onInitializeEntities(): Promise<void> {
    const ship = this.world.createEntity();
    this.world.addComponent(ship, {
      type: "ShipState",
      x: 400,
      y: 300,
      rotation: 0.5,
      shootBit: 0,
      cooldown: 0,
    });
  }

  protected override onApplyInputFrame(input: CompactInputFrame): void {
    const ships = this.world.query("ShipState");
    for (let i = 0; i < ships.length; i++) {
      const ship = this.world.getMutableComponent(ships[i], "ShipState");
      if (ship) {
        ship.shootBit = input.b;
      }
    }
  }

  public override getGameState(): { ticks: number } {
    return { ticks: this.world.tick };
  }

  public override isGameOver(): boolean {
    return false;
  }
}

function toCompact(frame: InputFrame): CompactInputFrame {
  const shootBit = frame.actions.includes("shoot") ? 1 : 0;
  return { t: frame.tick, b: shootBit };
}

describe("BUG-001: Determinism on Rollback Re-simulation", () => {
  it("produces bit-identical projectile position, RNG state, and FNV-1a hash after a 2-tick latency rollback at tick 100", async () => {
    const SEED = 424242;
    const FIRE_TICK = 100;
    const CORRECTION_ARRIVAL_TICK = 102;
    const VERIFY_TICK = 105;

    const predictedGame = new DeterministicProjectileGame(SEED);
    const authoritativeGame = new DeterministicProjectileGame(SEED);
    await predictedGame.init();
    await authoritativeGame.init();

    try {
      const snapshotBuffer = new SnapshotBuffer(64);
      const predictedHistory = new Map<number, CompactInputFrame>();
      const clientRing = new InputRingBuffer(256);
      const serverRing = new InputRingBuffer(256);

      // Build authoritative input stream: player 1 fires at tick 100
      for (let t = 0; t <= VERIFY_TICK; t++) {
        const frame: InputFrame = {
          tick: t,
          timestamp: t * 16,
          actions: t === FIRE_TICK ? ["shoot"] : [],
          axes: {},
        };
        clientRing.set(frame);
      }

      // Pack & unpack redundant burst over InputSerializer to verify round-trip fidelity
      const burst = InputSerializer.pack(clientRing, CORRECTION_ARRIVAL_TICK, 8, "player-1");
      InputSerializer.unpack(burst, serverRing);

      // 1. Run authoritative simulation from tick 0..105 using unpacked server inputs
      for (let t = 0; t <= VERIFY_TICK; t++) {
        const serverFrame = serverRing.get(t) ?? { tick: t, timestamp: 0, actions: [], axes: {} };
        authoritativeGame.step(toCompact(serverFrame));
      }

      // 2. Run predicted simulation from tick 0..102 where client mispredicts tick 100 (b=0)
      for (let t = 0; t <= CORRECTION_ARRIVAL_TICK; t++) {
        snapshotBuffer.saveSnapshot(t, predictedGame.snapshot());
        const predictedInput: CompactInputFrame = { t, b: 0 };
        predictedGame.step(predictedInput);
        predictedHistory.set(t, predictedInput);
      }

      // 3. At tick 102, server correction for tick 100 arrives -> rewind to 100 & resimulate to 102
      const correctedServerFrame = serverRing.get(FIRE_TICK);
      expect(correctedServerFrame).toBeDefined();
      const rollback = new RollbackSimulation(predictedGame, snapshotBuffer);
      const ok = rollback.processRollback(
        FIRE_TICK,
        toCompact(correctedServerFrame!),
        CORRECTION_ARRIVAL_TICK,
        predictedHistory
      );
      expect(ok).toBe(true);

      // 4. Continue simulating ticks 103..105 normally
      for (let t = CORRECTION_ARRIVAL_TICK + 1; t <= VERIFY_TICK; t++) {
        snapshotBuffer.saveSnapshot(t, predictedGame.snapshot());
        const input: CompactInputFrame = { t, b: 0 };
        predictedGame.step(input);
        predictedHistory.set(t, input);
      }

      // 5. Verify bit-identical snapshot hash, RNG state, and projectile coordinates at tick 105
      expect(predictedGame.hash()).toBe(authoritativeGame.hash());
      expect(Array.from(predictedGame.world.gameplayRandom.getState())).toEqual(
        Array.from(authoritativeGame.world.gameplayRandom.getState())
      );

      const predBullets = predictedGame.world.query("ProjectileState");
      const authBullets = authoritativeGame.world.query("ProjectileState");
      expect(predBullets.length).toBe(1);
      expect(authBullets.length).toBe(1);

      const predProj = predictedGame.world.getComponent(predBullets[0], "ProjectileState")!;
      const authProj = authoritativeGame.world.getComponent(authBullets[0], "ProjectileState")!;

      expect(predProj.x).toBe(authProj.x);
      expect(predProj.y).toBe(authProj.y);
      expect(predProj.vx).toBe(authProj.vx);
      expect(predProj.vy).toBe(authProj.vy);
    } finally {
      predictedGame.destroy();
      authoritativeGame.destroy();
    }
  });
});
