import { neonTextGlow } from "./effects";

describe("neonTextGlow platform contract", () => {
  it("returns exactly one text-shadow representation with the requested values", () => {
    const style = neonTextGlow("rgba(0, 0, 0, 0.75)", 4, 2, 2, 10);

    if ("textShadow" in style) {
      expect(style.textShadow).toBe("2px 2px 10px rgba(0, 0, 0, 0.75)");
      expect(style).not.toHaveProperty("textShadowColor");
      expect(style).not.toHaveProperty("textShadowOffset");
      expect(style).not.toHaveProperty("textShadowRadius");
    } else {
      expect(style).toMatchObject({
        textShadowColor: "rgba(0, 0, 0, 0.75)",
        textShadowOffset: { width: 2, height: 2 },
        textShadowRadius: 4
      });
    }
  });

  it("defaults the web blur to the native radius", () => {
    const style = neonTextGlow("#ffffff", 12);
    if ("textShadow" in style) {
      expect(style.textShadow).toBe("0px 0px 12px #ffffff");
    } else {
      expect(style.textShadowRadius).toBe(12);
    }
  });
});
