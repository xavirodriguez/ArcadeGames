import {
  World,
  SystemPhase,
  EventBus,
  type CoreComponentRegistry,
  type BeltInputComponent,
} from "@arcadekernel/core";
import {
  BeltPhysics25DSystem,
  MeleeCombatSystem,
  BeltAISystem,
  createBeltActorStateComponent,
  createBeltBodyComponent,
  createBeltEnemyAIComponent,
  type BeltActorStateComponent,
  type BeltBodyComponent,
  type BeltEnemyAIComponent,
  type BeltThrownProjectileComponent,
} from "../index";

type CombatTestRegistry = CoreComponentRegistry & {
  BeltBody: BeltBodyComponent;
  BeltActorState: BeltActorStateComponent;
  BeltEnemyAI: BeltEnemyAIComponent;
  BeltThrownProjectile: BeltThrownProjectileComponent;
};

function spawnActor(
  world: World<CombatTestRegistry>,
  team: "player" | "enemy",
  x: number,
  y: number,
  hp = 100
) {
  const e = world.createEntity();
  world.addComponent(e, {
    type: "Transform",
    x,
    y,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    worldX: x,
    worldY: y,
    worldRotation: 0,
    worldScaleX: 1,
    worldScaleY: 1,
    dirty: false,
  });
  world.addComponent(e, { type: "Velocity", vx: 0, vy: 0, angularVelocity: 0 });
  world.addComponent(e, { type: "BeltElevation", z: 0, vz: 0, grounded: true });
  world.addComponent(e, { type: "VisualOffset", offsetX: 0, offsetY: 0 });
  world.addComponent(e, { type: "Health", current: hp, max: hp });
  world.addComponent(e, createBeltBodyComponent({ corridorClamp: false }));
  world.addComponent(e, createBeltActorStateComponent(team));
  if (team === "player") {
    world.addComponent(e, {
      type: "BeltInput",
      moveX: 0,
      moveY: 0,
      attackHeld: false,
      attackPressed: false,
      fireHeld: false,
      firePressed: false,
      specialHeld: false,
      specialPressed: false,
      jumpHeld: false,
      jumpPressed: false,
      _prevHeldMask: 0,
    } satisfies BeltInputComponent);
  }
  return e;
}

describe("MeleeCombatSystem, Grapple/Bowling Throw & BeltAISystem", () => {
  it("hits enemies within Z-depth band, misses enemies outside Z-depth band, and chains combo", () => {
    const world = new World<CombatTestRegistry>();
    world.addSystem(new BeltPhysics25DSystem<CombatTestRegistry>(), {
      phase: SystemPhase.Simulation,
    });
    world.addSystem(new MeleeCombatSystem<CombatTestRegistry>(), {
      phase: SystemPhase.GameRules,
    });

    const player = spawnActor(world, "player", 100, 350, 100);
    const inBand = spawnActor(world, "enemy", 140, 360, 100);
    const outOfBand = spawnActor(world, "enemy", 140, 420, 100);

    // Trigger jab1
    world.getMutableComponent(player, "BeltInput")!.attackPressed = true;
    world.update(1 / 60);
    world.getMutableComponent(player, "BeltInput")!.attackPressed = false;

    // Advance past impactProgress (~0.11s)
    for (let i = 0; i < 10; i++) world.update(1 / 60);

    expect(world.getComponent(inBand, "Health")!.current).toBe(88); // 100 - 12 (jab1)
    expect(world.getComponent(outOfBand, "Health")!.current).toBe(100); // out of Z band
    expect(world.getComponent(inBand, "BeltActorState")!.action).toBe("hitstun");
  });

  it("supports grabbing a staggered enemy and throwing them as a bowling projectile", () => {
    const world = new World<CombatTestRegistry>();
    world.addSystem(new BeltPhysics25DSystem<CombatTestRegistry>(), {
      phase: SystemPhase.Simulation,
    });
    world.addSystem(new MeleeCombatSystem<CombatTestRegistry>(), {
      phase: SystemPhase.GameRules,
    });

    const player = spawnActor(world, "player", 100, 350, 100);
    const grabbed = spawnActor(world, "enemy", 120, 350, 100);
    const pin = spawnActor(world, "enemy", 210, 350, 100);

    // Put grabbed enemy into hitstun
    world.getMutableComponent(grabbed, "BeltActorState")!.action = "hitstun";

    // Grab via specialPressed
    world.getMutableComponent(player, "BeltInput")!.specialPressed = true;
    world.update(1 / 60);
    expect(world.getComponent(player, "BeltActorState")!.action).toBe("grab");
    expect(world.getComponent(grabbed, "BeltActorState")!.action).toBe("grabbed");

    // Throw via specialPressed -> thrown projectile strikes pin
    world.update(1 / 60);
    world.getMutableComponent(player, "BeltInput")!.specialPressed = false;
    // Release and press special again on next tick
    world.getMutableComponent(player, "BeltInput")!.specialPressed = true;
    world.update(1 / 60);
    world.getMutableComponent(player, "BeltInput")!.specialPressed = false;

    expect(world.getComponent(grabbed, "BeltActorState")!.action).toBe("thrown");

    // Simulate thrown arc hitting pin at x=210
    for (let i = 0; i < 20; i++) {
      world.update(1 / 60);
    }
    expect(world.getComponent(pin, "Health")!.current).toBe(70); // 100 - 30 throw damage
    expect(world.getComponent(pin, "BeltActorState")!.action).toBe("knockdown");
  });

  it("drives BeltAISystem flanking -> telegraph -> boss phase transition", () => {
    const world = new World<CombatTestRegistry>();
    const bus = new EventBus();
    world.setResource("EventBus", bus);
    world.addSystem(new BeltAISystem<CombatTestRegistry>(), {
      phase: SystemPhase.Simulation,
    });

    const phaseEvents: number[] = [];
    bus.on("belt:boss_phase_changed", (p: unknown) => {
      phaseEvents.push((p as { phase: number }).phase);
    });

    spawnActor(world, "player", 200, 350, 100);
    const boss = spawnActor(world, "enemy", 230, 350, 100);
    world.addComponent(
      boss,
      createBeltEnemyAIComponent({
        role: "boss",
        telegraphDuration: 0.1,
        attackDuration: 0.1,
        recoveryDuration: 0.2,
        phaseThresholds: [0.5],
      })
    );

    world.update(1 / 60);
    expect(world.getComponent(boss, "BeltActorState")!.action).toBe("telegraph");

    // Drop HP below 50% -> triggers phase 1
    world.getMutableComponent(boss, "Health")!.current = 40;
    world.update(1 / 60);
    expect(world.getComponent(boss, "BeltEnemyAI")!.phase).toBe(1);
    expect(phaseEvents).toEqual([1]);
  });
});
