import * as core from "../index";
import { createBuilderInstance } from "../internal";

describe("public API barrel (ADR-011)", () => {
  it("does not leak internal ECS helpers and types", () => {
    const internalNames = [
      "ComponentCloner",
      "ComponentStorage",
      "MapStorage",
      "SparseSetStorage",
      "createBuilderInstance",
      "bindWindowResizeListener",
      "unbindWindowResizeListener",
      "InternalWorldAccess"
    ] as const;

    for (const name of internalNames) {
      expect(name in core).toBe(false);
    }
  });

  it("keeps intentional public exports available", () => {
    expect(typeof core.EntityBuilder).toBe("function");
    expect(typeof core.createEntityBuilder).toBe("function");
    expect(typeof core.GamePresentationShell).toBe("function");
    expect(typeof core.calculateScreenConfig).toBe("function");
  });

  it("exposes createBuilderInstance through the internal subpath only", () => {
    expect(typeof createBuilderInstance).toBe("function");
  });
});
