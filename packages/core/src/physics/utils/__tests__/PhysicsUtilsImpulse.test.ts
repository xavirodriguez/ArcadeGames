import { World } from "../../../ecs/World";
import { EntityBuilder } from "../../../ecs/EntityBuilder";
import { PhysicsUtils } from "../PhysicsUtils";

type VelocityState = { vx: number; vy: number; angularVelocity: number };

/**
 * Copia literal de la fórmula aritmética original de applyBodyImpulse,
 * para comparar bit a bit con applyImpulseToVelocity.
 */
function originalFormula(
  v: VelocityState,
  invMass: number,
  invInertia: number,
  rx: number,
  ry: number,
  fx: number,
  fy: number,
  scale: number
): void {
  v.vx += fx * invMass * scale;
  v.vy += fy * invMass * scale;
  if (invInertia > 0) {
    v.angularVelocity += (rx * fy - ry * fx) * invInertia * scale;
  }
}

describe("PhysicsUtils.applyImpulseToVelocity", () => {
  const base: VelocityState = { vx: 10, vy: 20, angularVelocity: 5 };

  test("coincide bit a bit con la fórmula original (con inercia)", () => {
    const a = { ...base };
    const b = { ...base };
    originalFormula(a, 0.5, 0.25, 1, 2, 3, 4, 1);
    PhysicsUtils.applyImpulseToVelocity(b, 0.5, 0.25, 1, 2, 3, 4, 1);
    expect(Object.is(a.vx, b.vx)).toBe(true);
    expect(Object.is(a.vy, b.vy)).toBe(true);
    expect(Object.is(a.angularVelocity, b.angularVelocity)).toBe(true);
  });

  test("sin inercia (invInertia 0) no modifica angularVelocity", () => {
    const a = { ...base };
    const b = { ...base };
    originalFormula(a, 0.5, 0, 1, 2, 3, 4, 1);
    PhysicsUtils.applyImpulseToVelocity(b, 0.5, 0, 1, 2, 3, 4, 1);
    expect(Object.is(a.vx, b.vx)).toBe(true);
    expect(Object.is(a.vy, b.vy)).toBe(true);
    expect(Object.is(a.angularVelocity, b.angularVelocity)).toBe(true);
    expect(b.angularVelocity).toBe(5);
  });

  test("invMass 0 no modifica vx ni vy", () => {
    const a = { ...base };
    const b = { ...base };
    originalFormula(a, 0, 0.25, 1, 2, 3, 4, 1);
    PhysicsUtils.applyImpulseToVelocity(b, 0, 0.25, 1, 2, 3, 4, 1);
    expect(Object.is(a.vx, b.vx)).toBe(true);
    expect(Object.is(a.vy, b.vy)).toBe(true);
    expect(Object.is(a.angularVelocity, b.angularVelocity)).toBe(true);
  });

  test("escala -1 invierte el impulso", () => {
    const a = { ...base };
    const b = { ...base };
    originalFormula(a, 0.5, 0.25, 1, 2, 3, 4, -1);
    PhysicsUtils.applyImpulseToVelocity(b, 0.5, 0.25, 1, 2, 3, 4, -1);
    expect(Object.is(a.vx, b.vx)).toBe(true);
    expect(Object.is(a.vy, b.vy)).toBe(true);
    expect(Object.is(a.angularVelocity, b.angularVelocity)).toBe(true);
  });

  test("vx = -0 preserva el signo cero", () => {
    const negZero: VelocityState = { vx: -0, vy: 20, angularVelocity: 5 };
    const a = { ...negZero };
    const b = { ...negZero };
    originalFormula(a, 0.5, 0.25, 1, 2, 3, 4, 1);
    PhysicsUtils.applyImpulseToVelocity(b, 0.5, 0.25, 1, 2, 3, 4, 1);
    expect(Object.is(a.vx, b.vx)).toBe(true);
    expect(Object.is(a.vy, b.vy)).toBe(true);
    expect(Object.is(a.angularVelocity, b.angularVelocity)).toBe(true);
  });

  test("v undefined es un no-op (no lanza)", () => {
    expect(() => {
      PhysicsUtils.applyImpulseToVelocity(undefined, 0.5, 0.25, 1, 2, 3, 4, 1);
    }).not.toThrow();
  });

  test("v null es un no-op (no lanza)", () => {
    expect(() => {
      PhysicsUtils.applyImpulseToVelocity(null, 0.5, 0.25, 1, 2, 3, 4, 1);
    }).not.toThrow();
  });
});

describe("PhysicsUtils.applyBodyImpulse guarda estático y sin velocidad", () => {
  test("no toca nada si el cuerpo es estático", () => {
    const world = new World();
    const entity = EntityBuilder.create(world)
      .withVelocity({ vx: 10, vy: 20, angularVelocity: 5 })
      .build();

    const velBefore = world.getComponent(entity, "Velocity");
    PhysicsUtils.applyBodyImpulse(world, entity, velBefore, true, 0.5, 0.25, 1, 2, 3, 4, 1);
    const velAfter = world.getComponent(entity, "Velocity");

    expect(velAfter?.vx).toBe(10);
    expect(velAfter?.vy).toBe(20);
    expect(velAfter?.angularVelocity).toBe(5);
  });

  test("no toca nada si no tiene velocidad (hasVelocity undefined)", () => {
    const world = new World();
    const entity = EntityBuilder.create(world)
      .withTransform({ x: 0, y: 0, rotation: 0 })
      .build();

    const velBefore = world.getComponent(entity, "Velocity");
    expect(velBefore).toBeUndefined();

    PhysicsUtils.applyBodyImpulse(world, entity, undefined, false, 0.5, 0.25, 1, 2, 3, 4, 1);

    const velAfter = world.getComponent(entity, "Velocity");
    expect(velAfter).toBeUndefined();
  });

  test("no toca nada si hasVelocity es null", () => {
    const world = new World();
    const entity = EntityBuilder.create(world)
      .withTransform({ x: 0, y: 0, rotation: 0 })
      .build();

    const velBefore = world.getComponent(entity, "Velocity");
    expect(velBefore).toBeUndefined();

    PhysicsUtils.applyBodyImpulse(world, entity, null, false, 0.5, 0.25, 1, 2, 3, 4, 1);

    const velAfter = world.getComponent(entity, "Velocity");
    expect(velAfter).toBeUndefined();
  });
});
