import assert from "node:assert/strict";
import test from "node:test";
import { findCanvasSlotViolations } from "./check-canvas-slot-contract";

test("allows direct CanvasRenderer in canvasSlot", () => {
  const violations = findCanvasSlotViolations([
    {
      file: "src/app/pong/index.tsx",
      text: `
        export function Screen() {
          return (
            <GameLayoutShell
              canvasSlot={<CanvasRenderer world={getActiveWorld} gameLoop={loop} />}
            />
          );
        }
      `,
    },
  ]);
  assert.equal(violations.length, 0);
});

test("allows fragment with sibling pointer overlay and flex-1 View wrapper", () => {
  const violations = findCanvasSlotViolations([
    {
      file: "src/app/tower-defense/index.tsx",
      text: `
        export function Screen() {
          return (
            <GameLayoutShell
              canvasSlot={
                <>
                  <CanvasRenderer world={getActiveWorld} gameLoop={loop} />
                  <View style={{ position: "absolute", width: fieldRect.width, height: fieldRect.height }} />
                </>
              }
            />
          );
        }
      `,
    },
    {
      file: "src/app/racing/index.tsx",
      text: `
        export function Screen() {
          return (
            <GameLayoutShell
              canvasSlot={
                <View style={{ flex: 1 }}>
                  <CanvasRenderer world={getActiveWorld} gameLoop={loop} />
                </View>
              }
            />
          );
        }
      `,
    },
  ]);
  assert.equal(violations.length, 0);
});

test("flags centered StyleSheet wrapper around CanvasRenderer", () => {
  const violations = findCanvasSlotViolations([
    {
      file: "src/app/bad-game/index.tsx",
      text: `
        const styles = StyleSheet.create({
          canvasContainer: {
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
          },
        });
        export function Screen() {
          return (
            <GameLayoutShell
              canvasSlot={
                <View style={styles.canvasContainer} onLayout={handleLayout}>
                  <CanvasRenderer world={getActiveWorld} gameLoop={loop} />
                </View>
              }
            />
          );
        }
      `,
    },
  ]);
  assert.deepEqual(
    violations.map((v) => v.kind),
    ["canvas-slot-centered-wrapper", "canvas-slot-centered-wrapper", "canvas-slot-on-layout"]
  );
});

test("flags fixed-size inline or StyleSheet wrapper around CanvasRenderer/GameRenderer", () => {
  const violations = findCanvasSlotViolations([
    {
      file: "src/app/bad-game-2/index.tsx",
      text: `
        export function Screen() {
          return (
            <GameLayoutShell
              canvasSlot={
                <View style={{ width: canvasLayout.width, height: 600 }}>
                  <GameRenderer world={getActiveWorld} gameLoop={loop} />
                </View>
              }
            />
          );
        }
      `,
    },
  ]);
  assert.deepEqual(
    violations.map((v) => v.kind),
    ["canvas-slot-fixed-size", "canvas-slot-fixed-size"]
  );
});
