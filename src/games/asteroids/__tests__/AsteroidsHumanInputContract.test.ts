/**
 * C2 — Contrato de control humano conforme a C0 §4.2 y un único aplicador de
 * física por nave y tick (single y multiplayer).
 *
 * Niveles probados (cada uno verifica su propia responsabilidad):
 * - Contrato HumanInputSystem: un único escritor del `Input` del slot humano,
 *   fusión de C0 §4.2, ejes canónicos (`target_angle` / `rotate_x`), guarda de
 *   re-simulación y de predicción de red.
 * - Un solo aplicador de física: en cliente `LocalPredictionSystem` posee la
 *   física de `LocalPlayer` (fase Input) y `AsteroidInputSystem` la omite para
 *   esa nave; en single y servidor `AsteroidInputSystem` es el único aplicador.
 * - Aislamiento por jugador: una nave remota no recibe el input del local.
 * - Reconciliación y resimulation de inputs pendientes sin duplicar física.
 */
import { AsteroidsGame } from "../AsteroidsGame";
import { GameLifecycleState, InputFrame, WorldSnapshot, TouchInputState } from "@tiny-aster/core";
import { createShip } from "../EntityFactory";
import { LOCAL_HUMAN_PLAYER_ID } from "../types/AsteroidTypes";

const DT = 1 / 60;
const ROT_STEP = Math.PI * DT; // SHIP_ROTATION_SPEED = Math.PI

function localHumanInputResource(overrides: Partial<{
  keyboard: { actions: string[]; axes: Record<string, number> };
  touch: { actions: string[]; axes: Record<string, number> };
}> = {}): Record<string, unknown> {
  const mk = (acts: string[], axes: Record<string, number>) => ({
    actions: new Set(acts),
    axes: { ...axes }
  });
  return {
    keyboard: mk(overrides.keyboard?.actions ?? [], overrides.keyboard?.axes ?? {}),
    touch: mk(overrides.touch?.actions ?? [], overrides.touch?.axes ?? {}),
    gamepad: mk([], {})
  };
}

function rotationOf(world: { getComponent: (e: number, t: string) => any }, entity: number): number {
  return world.getComponent(entity, "Transform")!.rotation;
}

function velocityOf(world: { getComponent: (e: number, t: string) => any }, entity: number): { vx: number; vy: number } {
  const v = world.getComponent(entity, "Velocity")!;
  return { vx: v.vx, vy: v.vy };
}

function makeLocalShip(world: any, sessionId: string, x = 400, y = 300): number {
  const entity = world.createEntity();
  world.addComponent(entity, { type: "LocalPlayer" });
  world.addComponent(entity, { type: "PlayerOwner", playerId: "player-local" });
  world.addComponent(entity, {
    type: "Ship",
    sessionId,
    shootCooldownRemaining: 0,
    hyperspaceCooldownRemaining: 0,
    hyperspacePrepTime: 0
  });
  world.addComponent(entity, {
    type: "Transform",
    x, y, rotation: 0, scaleX: 1, scaleY: 1, worldX: x, worldY: y,
    worldRotation: 0, worldScaleX: 1, worldScaleY: 1, dirty: false
  });
  world.addComponent(entity, { type: "Velocity", vx: 0, vy: 0, angularVelocity: 0 });
  world.addComponent(entity, { type: "Input", actions: [], axes: {} });
  return entity;
}

function makeRemoteShip(world: any, sessionId: string, x = 900, y = 300): number {
  const entity = world.createEntity();
  world.addComponent(entity, { type: "RemotePlayer", sessionId });
  world.addComponent(entity, { type: "PlayerOwner", playerId: "player-remote" });
  world.addComponent(entity, {
    type: "Ship",
    sessionId,
    shootCooldownRemaining: 0,
    hyperspaceCooldownRemaining: 0,
    hyperspacePrepTime: 0
  });
  world.addComponent(entity, {
    type: "Transform",
    x, y, rotation: 0, scaleX: 1, scaleY: 1, worldX: x, worldY: y,
    worldRotation: 0, worldScaleX: 1, worldScaleY: 1, dirty: false
  });
  world.addComponent(entity, { type: "Velocity", vx: 0, vy: 0, angularVelocity: 0 });
  world.addComponent(entity, { type: "Input", actions: [], axes: {} });
  return entity;
}

describe("C2 — Human input contract (C0 §4.2)", () => {
  it("HumanInputSystem fusiona teclado+touch y sobrescribe Input una vez por tick (single)", async () => {
    const game = new AsteroidsGame({ headless: true, gameOptions: { seed: 1 } });
    await game.init();
    const world = game.getWorld();
    expect(game.getLifecycleState()).toBe(GameLifecycleState.RUNNING);

    const local = world.query("LocalPlayer", "Input")[0];
    const touch = new TouchInputState();
    touch.setMoveAxis(1, 0); // touch pide rotate_x = +1
    world.setResource("TouchInputState", touch);

    // Teclado pide rotateRight (acción) y rotate_x = +1 (empate de magnitud con touch)
    game.setInputState({ rotateRight: true, rotationAmount: 1 });

    game.update(DT);
    const input = world.getComponent(local, "Input")!;
    // Unión de acciones: rotateRight del teclado
    expect(input.actions).toContain("rotateRight");
    // Eje: empate de magnitud -> prioridad teclado > touch; valor 1 una sola vez
    expect(input.axes["rotate_x"]).toBe(1);
    // Un único escritor: no hay claves duplicadas ni valores combinados
    expect(Object.keys(input.axes).filter((k) => k === "rotate_x").length).toBe(1);

    game.destroy();
  });

  it("sin contribución el eje no conserva valor del tick anterior", async () => {
    const game = new AsteroidsGame({ headless: true, gameOptions: { seed: 1 } });
    await game.init();
    const world = game.getWorld();
    const local = world.query("LocalPlayer", "Input")[0];

    game.setInputState({ rotateRight: true, rotationAmount: 1 });
    game.update(DT);
    expect(world.getComponent(local, "Input")!.axes["rotate_x"]).toBe(1);

    // Limpieza: sin contribución de nadie
    game.setInputState({ rotateRight: false, rotationAmount: 0 });
    const touch = new TouchInputState();
    touch.setMoveAxis(0, 0);
    world.setResource("TouchInputState", touch);
    game.update(DT);

    const input = world.getComponent(local, "Input")!;
    expect(input.actions).not.toContain("rotateRight");
    expect(input.axes["rotate_x"]).toBeUndefined();

    game.destroy();
  });

  it("durante re-simulación HumanInputSystem no lee dispositivos (guard isReSimulating)", async () => {
    const game = new AsteroidsGame({ headless: true, gameOptions: { seed: 1 } });
    await game.init();
    const world = game.getWorld();
    const local = world.query("LocalPlayer", "Input")[0];

    world.isReSimulating = true;
    game.setInputState({ rotateRight: true, rotationAmount: 1 });
    const touch = new TouchInputState();
    touch.setMoveAxis(1, 0);
    world.setResource("TouchInputState", touch);
    game.update(DT);
    world.isReSimulating = false;

    // Sin escribir durante re-simulación: el input queda como estaba (vacío)
    const input = world.getComponent(local, "Input")!;
    expect(input.actions).not.toContain("rotateRight");

    game.destroy();
  });

  it("durante predicción de red (locked) HumanInputSystem no lee dispositivos", async () => {
    const game = new AsteroidsGame({
      headless: true,
      isMultiplayer: true,
      gameOptions: { seed: 1, networkRole: "client" }
    });
    await game.init();
    const world = game.getWorld();
    const local = makeLocalShip(world, "session_local");

    world.setResource("LocalHumanInputLocked", true);
    // Touch pide rotación, pero durante locked HumanInputSystem no lee dispositivos.
    const touch = new TouchInputState();
    touch.setMoveAxis(1, 0);
    world.setResource("TouchInputState", touch);
    // Sin setInputState de teclado: nadie escribe el Input.
    game.update(DT);

    const input = world.getComponent(local, "Input")!;
    expect(input.actions).toEqual([]);
    expect(input.axes).toEqual({});

    game.destroy();
  });

  it("servidor no lee TouchInputState: touch no rota ni dispara naves autoritativas", async () => {
    const game = new AsteroidsGame({
      headless: true,
      isMultiplayer: true,
      gameOptions: { seed: 1, networkRole: "server" }
    });
    await game.init();
    const world = game.getWorld();
    const ship = makeLocalShip(world, "session_remote"); // nave autoritativa del servidor

    const touch = new TouchInputState();
    touch.setMoveAxis(1, 0);
    touch.setButton("shoot", true);
    world.setResource("TouchInputState", touch);

    const before = rotationOf(world, ship);
    game.update(DT);
    expect(rotationOf(world, ship)).toBe(before); // touch no afectó
    expect(world.query("Bullet").length).toBe(0); // touch no disparó

    game.destroy();
  });
});

describe("C2 — Un único aplicador de física por nave y tick", () => {
  it("cliente: una orden de rotación produce exactamente un paso (no dos)", async () => {
    const game = new AsteroidsGame({
      headless: true,
      isMultiplayer: true,
      gameOptions: { seed: 1, networkRole: "client" }
    });
    await game.init();
    const world = game.getWorld();
    const local = makeLocalShip(world, "session_local");

    // Teclado pide rotación +1 (una sola fuente, fusionada una vez por HumanInputSystem)
    game.setInputState({ rotateRight: true, rotationAmount: 1 });
    const rot0 = rotationOf(world, local);
    game.update(DT);

    expect(rotationOf(world, local)).toBeCloseTo(rot0 + ROT_STEP, 10);
    // No hay doble paso: la diferencia es exactamente un paso, no el doble
    expect(Math.abs((rotationOf(world, local) - rot0) - ROT_STEP)).toBeLessThan(1e-9);

    game.destroy();
  });

  it("cliente: una orden de thrust aplica exactamente una aceleración", async () => {
    const game = new AsteroidsGame({
      headless: true,
      isMultiplayer: true,
      gameOptions: { seed: 1, networkRole: "client" }
    });
    await game.init();
    const world = game.getWorld();
    const local = makeLocalShip(world, "session_local");

    game.setInputState({ thrust: true });
    const v0 = velocityOf(world, local);
    game.update(DT);
    const v1 = velocityOf(world, local);

    // forward en rotation 0 es (1,0): aceleración = 150 * DT en x, luego fricción
    const expectedVx = 150 * DT * (1 - 0.99 * DT);
    expect(v1.vx).toBeCloseTo(expectedVx, 10);
    expect(v1.vy).toBeCloseTo(0, 10);
    // Una sola aceleración: no el doble
    expect(Math.abs(v1.vx - expectedVx)).toBeLessThan(1e-9);

    game.destroy();
  });

  it("cliente: teclado y touch no se aplican dos veces (fusión en un solo Input)", async () => {
    const game = new AsteroidsGame({
      headless: true,
      isMultiplayer: true,
      gameOptions: { seed: 1, networkRole: "client" }
    });
    await game.init();
    const world = game.getWorld();
    const local = makeLocalShip(world, "session_local");

    // Teclado y touch piden rotación simultáneamente
    game.setInputState({ rotateRight: true, rotationAmount: 1 });
    const touch = new TouchInputState();
    touch.setMoveAxis(1, 0);
    world.setResource("TouchInputState", touch);

    const rot0 = rotationOf(world, local);
    game.update(DT);

    // Una sola aplicación de física (LocalPredictionSystem la posee en cliente;
    // AsteroidInputSystem la omite para LocalPlayer). Un paso, no dos.
    expect(rotationOf(world, local)).toBeCloseTo(rot0 + ROT_STEP, 10);
    expect(Math.abs((rotationOf(world, local) - rot0) - ROT_STEP)).toBeLessThan(1e-9);

    game.destroy();
  });

  it("cliente: combinación orientación + thrust produce el resultado esperado (una aplicación)", async () => {
    const game = new AsteroidsGame({
      headless: true,
      isMultiplayer: true,
      gameOptions: { seed: 1, networkRole: "client" }
    });
    await game.init();
    const world = game.getWorld();
    const local = makeLocalShip(world, "session_local");

    // Joystick apunta hacia arriba (moveY < 0 => thrust, target_angle = -PI/2)
    const touch = new TouchInputState();
    touch.setMoveAxis(0, -1);
    world.setResource("TouchInputState", touch);

    game.update(DT);
    const rot = rotationOf(world, local);
    const vel = velocityOf(world, local);

    // Rota hacia -PI/2 un solo paso (no llega al target en un tick).
    expect(rot).toBeCloseTo(-ROT_STEP, 10);
    // Thrust hacia adelante del ángulo tras un paso; una sola aceleración.
    const friction = 1 - 0.99 * DT;
    const expectedVx = Math.cos(-ROT_STEP) * 150 * DT * friction;
    const expectedVy = Math.sin(-ROT_STEP) * 150 * DT * friction;
    expect(vel.vx).toBeCloseTo(expectedVx, 10);
    expect(vel.vy).toBeCloseTo(expectedVy, 10);

    game.destroy();
  });

  it("cliente: una nave remota no recibe el input del jugador local", async () => {
    const game = new AsteroidsGame({
      headless: true,
      isMultiplayer: true,
      gameOptions: { seed: 1, networkRole: "client" }
    });
    await game.init();
    const world = game.getWorld();
    const local = makeLocalShip(world, "session_local");
    const remote = makeRemoteShip(world, "session_remote");

    game.setInputState({ rotateRight: true, rotationAmount: 1 });
    const remoteRot0 = rotationOf(world, remote);
    const remoteVel0 = velocityOf(world, remote);

    game.update(DT);

    // La nave remota no se mueve por el input local (solo LocalPlayer se simula en cliente)
    expect(rotationOf(world, remote)).toBe(remoteRot0);
    expect(velocityOf(world, remote)).toEqual(remoteVel0);
    // El local sí se movió un paso
    expect(rotationOf(world, local)).toBeCloseTo(ROT_STEP, 10);

    game.destroy();
  });

  it("cliente: snapshot autoritativo + reconciliación y resimulation de pendientes sin duplicar física", async () => {
    const game = new AsteroidsGame({
      headless: true,
      isMultiplayer: true,
      gameOptions: { seed: 1, networkRole: "client" }
    });
    await game.init();
    const world = game.getWorld();

    // Snapshot del servidor: nave local en (250, 350) rotación 0
    const fullWorldState: WorldSnapshot = {
      tick: 10,
      structureVersion: 1,
      stateVersion: 1,
      seed: 1,
      entities: [1],
      nextEntityId: 2,
      freeEntities: [],
      componentData: {
        Ship: {
          1: { type: "Ship", sessionId: "session_local", shootCooldownRemaining: 0 }
        },
        Transform: {
          1: { type: "Transform", x: 250, y: 350, rotation: 0, scaleX: 1, scaleY: 1,
             worldX: 250, worldY: 350, worldRotation: 0, worldScaleX: 1, worldScaleY: 1, dirty: false }
        },
        Velocity: { 1: { type: "Velocity", vx: 0, vy: 0, angularVelocity: 0 } },
        Input: { 1: { type: "Input", actions: [], axes: {} } }
      }
    };

    game.updateFromServer({ kind: "full", serverTick: 10, fullWorldState }, "session_local");
    const local = world.query("LocalPlayer")[0];
    expect(local).toBeDefined();
    expect(rotationOf(world, local)).toBe(0);

    // Input pendiente (enviado previamente al servidor, ahora re-simulado)
    const frame: InputFrame = {
      protocolVersion: 1,
      tick: 11,
      timestamp: Date.now(),
      actions: ["rotateRight"],
      axes: {}
    };
    const rot0 = rotationOf(world, local);
    game.predictLocalPlayer(frame, DT);

    // Una sola aplicación de física tras la reconciliación (no dos)
    expect(rotationOf(world, local)).toBeCloseTo(rot0 + ROT_STEP, 10);
    expect(Math.abs((rotationOf(world, local) - rot0) - ROT_STEP)).toBeLessThan(1e-9);

    game.destroy();
  });

  it("single-player sigue funcionando: un solo aplicador de física", async () => {
    const game = new AsteroidsGame({ headless: true, gameOptions: { seed: 1 } });
    await game.init();
    const world = game.getWorld();
    const local = world.query("LocalPlayer", "Input")[0];

    game.setInputState({ thrust: true, rotateRight: true, rotationAmount: 1 });
    const rot0 = rotationOf(world, local);
    const v0 = velocityOf(world, local);

    game.update(DT);

    // Un paso de rotación y un paso de thrust (no duplicados en single)
    expect(rotationOf(world, local)).toBeCloseTo(rot0 + ROT_STEP, 10);
    const v1 = velocityOf(world, local);
    expect(Math.hypot(v1.vx, v1.vy)).toBeGreaterThan(Math.hypot(v0.vx, v0.vy));

    game.destroy();
  });
});
