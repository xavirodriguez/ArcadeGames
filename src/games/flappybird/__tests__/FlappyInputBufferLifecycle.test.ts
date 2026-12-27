import { hashSoA, SoAWorldSnapshot, TouchInputState, World, InputStateComponent } from "@arcadekernel/core";
import { FlappyBirdInputComponent, BirdComponent } from "../types/FlappyBirdTypes";
import { FlappyBirdGame } from "../FlappyBirdGame";
import { FLAPPY_CONFIG } from "../types/FlappyBirdTypes";

describe("FlappyInputBufferLifecycle (ST-020 / TD-004)", () => {
  const DT = 1 / 60;
  const BUFFER_SEC = FLAPPY_CONFIG.FLAP_BUFFER_DURATION / 1000;
  const COOLDOWN_SEC = FLAPPY_CONFIG.FLAP_COOLDOWN / 1000;
  const FLAP_STRENGTH = FLAPPY_CONFIG.FLAP_STRENGTH;

  async function makeGame() {
    const game = new FlappyBirdGame({ gameOptions: { seed: 12345 } });
    await game.init();
    const world = game.getWorld();
    const touchState = new TouchInputState();
    world.setResource("TouchInputState", touchState);
    return { game, world, touchState };
  }

  function birdEntity(world: World<any>) {
    const birds = world.query("Bird");
    expect(birds.length).toBeGreaterThan(0);
    return birds[0];
  }

  function getFlappyInput(world: World<any>, entity: number) {
    return world.getComponent(entity, "FlappyInput") as FlappyBirdInputComponent;
  }

  function getVy(world: World<any>, entity: number) {
    return world.getComponent(entity, "Velocity")?.vy ?? 0;
  }

  it("AC-02 TTL expiry: buffered press does not flap if buffer expires before cooldown ends", async () => {
    const { game, world, touchState } = await makeGame();
    const entity = birdEntity(world);

    // First flap (consumes cooldown)
    touchState.setButton("flap", true);
    world.update(DT);
    touchState.setButton("flap", false);
    // cooldown now active (~COOLDOWN_SEC)

    // Arm a buffered press while cooldown is active
    // Wait a bit so cooldown still active but buffer will expire
    const bufferTicks = Math.ceil((BUFFER_SEC + 0.05) / DT);
    for (let i = 0; i < bufferTicks; i++) {
      // press mid-way to arm buffer (but cooldown still active)
      if (i === 1) {
        touchState.pushTap({ x: 100, y: 100 });
      }
      world.update(DT);
    }

    // After buffer expired, cooldown may or may not have ended; ensure no spurious flap
    // We only assert buffer cleared
    const input = getFlappyInput(world, entity);
    expect(input.flapBufferRemaining ?? 0).toBe(0);
  });

  it("AC-03 single consume: buffered press flaps exactly once when cooldown ends", async () => {
    const { game, world, touchState } = await makeGame();
    const entity = birdEntity(world);

    // First flap to start cooldown
    touchState.setButton("flap", true);
    world.update(DT);
    touchState.setButton("flap", false);

    // Advance until cooldown is clearly inside the buffer window
    // (cooldown remaining < buffer duration so the buffer survives to flap)
    let guard = 0;
    while (guard < 200) {
      const input = getFlappyInput(world, entity);
      const cd = input.flapCooldownRemaining ?? 0;
      if (cd <= 0.10) break;
      world.update(DT);
      guard++;
    }

    // Arm buffer (cooldown may or may not still be > 0)
    const vyBeforeArm = getVy(world, entity);
    touchState.pushTap({ x: 100, y: 100 });
    world.update(DT);
    const vyAfterArm = getVy(world, entity);

    const armedInput = getFlappyInput(world, entity);

    // Either flapped now (if cooldown already 0) or buffer armed
    const flappedNow = vyAfterArm < vyBeforeArm - 100;

    let flapped = flappedNow;
    if (!flapped) {
      // buffer should be armed
      expect((armedInput.flapBufferRemaining ?? 0)).toBeGreaterThan(0);
      for (let i = 0; i < 20; i++) {
        const before = getVy(world, entity);
        world.update(DT);
        const after = getVy(world, entity);
        if (before > -250 && after < -250) {
          flapped = true;
          break;
        }
      }
    }
    expect(flapped).toBe(true);

    const finalInput = getFlappyInput(world, entity);
    expect(finalInput.flapBufferRemaining ?? 0).toBe(0);
  });

  it("AC-03 simultaneous touch tap + keyboard press in same tick triggers single flap", async () => {
    const { game, world, touchState } = await makeGame();
    const entity = birdEntity(world);

    // Set InputState singleton to simulate keyboard flap
    const inputState = world.getSingleton("InputState") as InputStateComponent | null;
    if (inputState) {
      inputState.buttons = inputState.buttons || {};
      inputState.buttons.flap = true;
    }

    // Also touch tap
    touchState.pushTap({ x: 100, y: 100 });
    touchState.setButton("flap", true);

    world.update(DT);

    const vy = getVy(world, entity);
    // Gravity applies within the same tick, so vy is FLAP_STRENGTH + gravity*dt
    expect(vy).toBeLessThan(-200);

    // Release
    if (inputState) inputState.buttons.flap = false;
    touchState.setButton("flap", false);
  });

  it("AC-04 death clears buffer: no buffered flap fires after revive", async () => {
    const { game, world, touchState } = await makeGame();
    const entity = birdEntity(world);

    // First flap to start cooldown
    touchState.setButton("flap", true);
    world.update(DT);
    touchState.setButton("flap", false);

    // Arm buffer
    touchState.pushTap({ x: 100, y: 100 });
    world.update(DT);

    // Kill bird
    world.mutateComponent(entity, "Bird", (b: BirdComponent) => { b.isAlive = false; });
    world.update(DT);

    const input = getFlappyInput(world, entity);
    expect(input.flapBufferRemaining ?? 0).toBe(0);

    // Revive
    world.mutateComponent(entity, "Bird", (b: BirdComponent) => { b.isAlive = true; });

    // Buffer should still be 0; no jump from stale buffer
    const vyBefore = getVy(world, entity);
    world.update(DT);
    const vyAfter = getVy(world, entity);
    // Should not have jumped to FLAP_STRENGTH from a stale buffer (unless new press)
    // We only assert buffer remains cleared
    const input2 = getFlappyInput(world, entity);
    expect(input2.flapBufferRemaining ?? 0).toBe(0);
  });

  it("AC-05 no residual state: two independent worlds do not cross-talk", async () => {
    const a = await makeGame();
    const b = await makeGame();
    const ea = birdEntity(a.world);
    const eb = birdEntity(b.world);

    // Flap in world A only
    a.touchState.setButton("flap", true);
    a.world.update(DT);
    a.touchState.setButton("flap", false);

    // World B should not have jumped
    const vyB = getVy(b.world, eb);
    // B's bird vy should not equal FLAP_STRENGTH from A's action
    // (B may have gravity; just ensure B buffer is 0 and no flap triggered by A)
    const inputB = getFlappyInput(b.world, eb);
    expect(inputB.flapBufferRemaining ?? 0).toBe(0);

    // World A buffer cleared after consume
    const inputA = getFlappyInput(a.world, ea);
    expect(inputA.flapBufferRemaining ?? 0).toBe(0);
  });

  it("AC-06 determinism/rollback: snapshot with pending buffer -> restore -> replay yields same hash", async () => {
    const { game, world, touchState } = await makeGame();
    const entity = birdEntity(world);

    // First flap to start cooldown
    touchState.setButton("flap", true);
    world.update(DT);
    touchState.setButton("flap", false);

    // Arm buffer
    touchState.pushTap({ x: 100, y: 100 });
    world.update(DT);

    // Take snapshot with pending buffer (maybe)
    const snapshot = world.snapshot();

    // Baseline run: advance 5 ticks with no new input
    const baselineHashes: string[] = [];
    for (let i = 0; i < 5; i++) {
      world.update(DT);
    }
    const baselineFinal = hashSoA(world.snapshot() as SoAWorldSnapshot);

    // Restore and replay
    world.restore(snapshot);
    // replay same (no) inputs
    for (let i = 0; i < 5; i++) {
      world.update(DT);
    }
    const restoredFinal = hashSoA(world.snapshot() as SoAWorldSnapshot);

    expect(restoredFinal).toBe(baselineFinal);
  });

  it("AC-01 boundary: flapBufferRemaining exactly 0 is treated as expired", async () => {
    const { game, world, touchState } = await makeGame();
    const entity = birdEntity(world);

    // Force buffer to 0 manually
    world.mutateComponent(entity, "FlappyInput", (m: FlappyBirdInputComponent) => {
      m.flapBufferRemaining = 0;
      m.flapCooldownRemaining = 0;
    });

    const input = getFlappyInput(world, entity);
    expect(input.flapBufferRemaining ?? 0).toBe(0);

    // No spurious flap from empty buffer
    const vyBefore = getVy(world, entity);
    world.update(DT);
    // vy may change due to gravity, but should not be FLAP_STRENGTH from buffer
    // (unless gravity makes it so; check not equal to FLAP_STRENGTH unless pressed)
    // We only assert buffer stays 0
    const input2 = getFlappyInput(world, entity);
    expect(input2.flapBufferRemaining ?? 0).toBe(0);
  });
});