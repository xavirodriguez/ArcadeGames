import { Skia } from "@shopify/react-native-skia";
import { getFroggerSkiaPaint } from "../FroggerSkiaVisuals";

jest.mock("@shopify/react-native-skia", () => {
  const paint = { setColor: jest.fn() };
  return {
    Skia: {
      Paint: jest.fn(() => paint),
    },
  };
});

const paintFactory = jest.mocked(Skia.Paint);

describe("Frogger Skia paint reuse", () => {
  beforeEach(() => {
    paintFactory.mockClear();
  });

  it("does not create new paints after the first call", () => {
    const first = getFroggerSkiaPaint("test-paint-unique");
    const second = getFroggerSkiaPaint("test-paint-unique");
    expect(first).toBe(second);
    expect(paintFactory).toHaveBeenCalledTimes(1);
  });
});
