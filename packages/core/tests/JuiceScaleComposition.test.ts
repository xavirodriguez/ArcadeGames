import { World } from "../src/ecs/World";
import { CoreComponentRegistry } from "../src/ecs/CoreComponents";
import { JuiceSystem } from "../src/systems/JuiceSystem";
import { Juice } from "../src/utils/Juice";
import { isVisualOffsetComponent } from "../src/rendering/RendererUtils";

describe("VisualOffset type guard", () => {
  it("accepts a VisualOffset component and rejects unrelated values", () => {
    expect(isVisualOffsetComponent({
      type: "VisualOffset",
      offsetX: 2,
      offsetY: -1,
      scaleX: 0.9,
      juiceScaleX: 1.1
    })).toBe(true);
    expect(isVisualOffsetComponent({ type: "Transform", x: 0, y: 0 })).toBe(false);
    expect(isVisualOffsetComponent(null)).toBe(false);
  });
});

describe("Juice visual scale composition", () => {
  it("composes Juice squash with the existing base visual scale", () => {
    const world = new World<CoreComponentRegistry>();
    const entity = world.createEntity();
    world.addComponent(entity, {
      type: "VisualOffset",
      offsetX: 0,
      offsetY: 0,
      scaleX: 0.92,
      scaleY: 0.96
    });
    world.addComponent(entity, { type: "Juice", active: true, animations: [] });
    world.flush();

    Juice.add(world, entity, {
      property: "scaleX",
      target: 1.2,
      duration: 100
    });
    Juice.add(world, entity, {
      property: "scaleY",
      target: 0.8,
      duration: 100
    });

    new JuiceSystem().update(world, 0.05);

    const offset = world.getComponent(entity, "VisualOffset");
    expect(offset?.scaleX).toBeCloseTo(0.92, 8);
    expect(offset?.scaleY).toBeCloseTo(0.96, 8);
    expect(offset?.juiceScaleX).toBeCloseTo(1.1, 8);
    expect(offset?.juiceScaleY).toBeCloseTo(0.9, 8);
  });

  it("starts Juice scale multipliers at one when no prior multiplier exists", () => {
    const world = new World<CoreComponentRegistry>();
    const entity = world.createEntity();
    world.addComponent(entity, {
      type: "VisualOffset",
      offsetX: 0,
      offsetY: 0,
      scaleX: 0.92,
      scaleY: 1
    });
    world.addComponent(entity, { type: "Juice", active: true, animations: [] });
    world.flush();

    Juice.add(world, entity, {
      property: "scaleX",
      target: 1.4,
      duration: 100
    });
    new JuiceSystem().update(world, 0.025);

    const offset = world.getComponent(entity, "VisualOffset");
    expect(offset?.scaleX).toBeCloseTo(0.92, 8);
    expect(offset?.juiceScaleX).toBeCloseTo(1.1, 8);
  });

  it("continues composing both Juice axes across repeated updates without changing base scale", () => {
    const world = new World<CoreComponentRegistry>();
    const entity = world.createEntity();
    world.addComponent(entity, {
      type: "VisualOffset",
      offsetX: 0,
      offsetY: 0,
      scaleX: 0.8,
      scaleY: 1.5
    });
    world.addComponent(entity, { type: "Juice", active: true, animations: [] });
    world.flush();

    Juice.add(world, entity, {
      property: "scaleX",
      target: 1.2,
      duration: 100
    });
    Juice.add(world, entity, {
      property: "scaleY",
      target: 0.7,
      duration: 100
    });

    const system = new JuiceSystem();
    system.update(world, 0.025);
    system.update(world, 0.025);

    const offset = world.getComponent(entity, "VisualOffset");
    expect(offset?.scaleX).toBe(0.8);
    expect(offset?.scaleY).toBe(1.5);
    expect(offset?.juiceScaleX).toBeCloseTo(1.1, 8);
    expect(offset?.juiceScaleY).toBeCloseTo(0.85, 8);
  });
});
