import fs from "fs";
import path from "path";

const screenSource = fs.readFileSync(
  path.resolve(__dirname, "../../../app/tower-defense/index.tsx"),
  "utf-8"
);

describe("Tower Defense screen input contract", () => {
  it("updates hover from web pointer and native touch movement without building", () => {
    expect(screenSource).toContain("onPointerMove={Platform.OS === \"web\" ? handleCanvasCoordinate : undefined}");
    expect(screenSource).toContain("onTouchStart={Platform.OS === \"web\" ? undefined : handleTouchStart}");
    expect(screenSource).toContain("onTouchMove={Platform.OS === \"web\" ? undefined : handleTouchMove}");
    expect(screenSource).toContain("onTouchEnd={Platform.OS === \"web\" ? undefined : handleTouchEnd}");

    const handlerStart = screenSource.indexOf("const handleCanvasPosition");
    const handlerEnd = screenSource.indexOf("const handleCanvasPress", handlerStart);
    expect(handlerStart).toBeGreaterThanOrEqual(0);
    expect(handlerEnd).toBeGreaterThan(handlerStart);

    const handlers = screenSource.slice(handlerStart, handlerEnd);
    expect(handlers).toContain("cursorX:");
    expect(handlers).toContain("cursorY:");
    expect(handlers).toContain("cursorCol:");
    expect(handlers).toContain("cursorRow:");
    expect(handlers).not.toMatch(/build\s*:\s*true/);
  });

  it("confirms selection on web click and native touch end", () => {
    expect(screenSource).toContain("const handleCanvasPress = (event: CanvasCoordinateEvent) =>");
    expect(screenSource).toContain("handleCanvasCoordinate(event, true)");
    expect(screenSource).toContain("onPress={Platform.OS === \"web\" ? handleCanvasPress : undefined}");
    expect(screenSource).toContain("handleCanvasPosition(point.x, cursorY, true)");
    expect(screenSource).toContain("onBuild={() =>");
    expect(screenSource).toContain("handleInput({ build: true, selectedTowerType: selectedTower })");
  });

  it("offsets a native drag preview above the finger only after the movement threshold", () => {
    expect(screenSource).toContain("const TOUCH_DRAG_THRESHOLD_PX = 8");
    expect(screenSource).toContain("const TOUCH_CURSOR_OFFSET_PX = 60");
    expect(screenSource).toContain("Math.hypot(point.x - gesture.startX, point.y - gesture.startY)");
    expect(screenSource).toContain("point.y - (gesture.moved ? TOUCH_CURSOR_OFFSET_PX : 0)");
  });

  it("falls back to DOM bounds and client/page coordinates when local event coordinates are absent", () => {
    expect(screenSource).toContain("getBoundingClientRect()");
    expect(screenSource).toContain("nativeEvent.clientX - rect.left");
    expect(screenSource).toContain("nativeEvent.clientY - rect.top");
    expect(screenSource).toContain("nativeEvent.pageX - rect.left - scrollX");
    expect(screenSource).toContain("nativeEvent.pageY - rect.top - scrollY");
  });

  it("keeps td-rail-toast non-blocking so map taps pass through when a feedback toast is visible", () => {
    const toastStart = screenSource.indexOf('testID="td-rail-toast"');
    expect(toastStart).toBeGreaterThanOrEqual(0);
    const toastTagEnd = screenSource.indexOf(">", toastStart);
    expect(toastTagEnd).toBeGreaterThan(toastStart);
    expect(screenSource.slice(toastStart, toastTagEnd)).toContain('pointerEvents="none"');
  });
});