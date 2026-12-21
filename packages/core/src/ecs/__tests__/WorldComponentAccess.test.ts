import type { Component, ComponentRegistry, DeepReadonly } from "../Component";
import { World } from "../World";

interface ComponentAccessRegistry extends ComponentRegistry {
  Transform: Component & {
    x: number;
    nested: { value: number };
  };
}

describe("World component access contracts", () => {
  it("exposes DeepReadonly for readComponent at compile time", () => {
    const assertReadOnly = (component: DeepReadonly<ComponentAccessRegistry["Transform"]>): void => {
      // @ts-expect-error readComponent is immutable at the type level.
      component.x = 10;
      // @ts-expect-error nested properties are also readonly at the type level.
      component.nested.value = 10;
    };

    expect(assertReadOnly).toBeDefined();
  });

  it("updates World and component versions through mutateComponent", () => {
    const world = new World<ComponentAccessRegistry>();
    const entity = world.createEntity();
    world.addComponent(entity, {
      type: "Transform",
      x: 1,
      nested: { value: 2 }
    });

    const readOnly = world.readComponent(entity, "Transform");
    expect(readOnly?.x).toBe(1);

    const previousStateVersion = world.stateVersion;
    const changed = world.mutateComponent(entity, "Transform", (component) => {
      component.x += 3;
      component.nested.value += 4;
    });

    expect(changed).toBe(true);
    expect(world.stateVersion).toBe(previousStateVersion + 1);
    expect(world.componentVersions.get("Transform")?.get(entity)).toBe(world.stateVersion);
    expect(world.readComponent(entity, "Transform")).toMatchObject({
      x: 4,
      nested: { value: 6 }
    });
  });
});
