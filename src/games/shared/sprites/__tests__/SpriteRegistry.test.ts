import { SpriteRegistry } from "../SpriteRegistry";

describe("SpriteRegistry static tower art", () => {
  beforeEach(() => {
    SpriteRegistry.resetForTest();
    SpriteRegistry.init();
  });

  it("is idempotent and does not re-register on repeated init calls", () => {
    expect(SpriteRegistry.isInitialized()).toBe(true);
    const registerSpy = jest.spyOn(SpriteRegistry, "register");
    SpriteRegistry.init();
    expect(registerSpy).not.toHaveBeenCalled();
    registerSpy.mockRestore();
  });

  it("registers the basic tower as a full-image sprite", () => {
    const sheet = SpriteRegistry.get("tower_basic_art");
    expect(sheet).toMatchObject({
      id: "tower_basic_art",
      sourceMode: "full-image",
      frameWidth: 34,
      frameHeight: 34,
      anchor: { x: 0.5, y: 0.5 },
    });
    expect(sheet?.animations.idle.frames).toEqual([]);
    expect(sheet?.imageSource !== undefined).toBe(true);
  });

  it("registers the sniper tower as a full-image sprite", () => {
    const sheet = SpriteRegistry.get("tower_sniper_art");
    expect(sheet).toMatchObject({
      id: "tower_sniper_art",
      sourceMode: "full-image",
      frameWidth: 34,
      frameHeight: 34,
      anchor: { x: 0.5, y: 0.5 },
    });
    expect(sheet?.animations.idle.frames).toEqual([]);
    expect(sheet?.imageSource !== undefined).toBe(true);
  });
});


describe("SpriteRegistry change notifications", () => {
  it("notifies dependent caches when a registered definition is replaced", () => {
    const listener = jest.fn();
    const unsubscribe = SpriteRegistry.subscribe(listener);
    const original = SpriteRegistry.get("tower_basic_art");
    if (!original) throw new Error("Expected tower_basic_art to be registered.");

    SpriteRegistry.register({ ...original, frameWidth: original.frameWidth + 1 });

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith("tower_basic_art");
    unsubscribe();
  });

  it("notifies dependent caches when test reset clears the registry", () => {
    const listener = jest.fn();
    const unsubscribe = SpriteRegistry.subscribe(listener);

    SpriteRegistry.resetForTest();

    expect(listener).toHaveBeenCalledWith("tower_basic_art");
    unsubscribe();
  });
});
