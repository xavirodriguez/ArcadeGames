import { RenderCommandBufferImpl } from "../RenderCommandBuffer";
import {
  RenderCommandType,
  type DrawCirclePayload,
  type DrawLinePayload,
  type DrawSpritePayload,
  type DrawTextPayload,
  type RenderCommand
} from "../RenderTypes";

const SPRITE_PAYLOAD: DrawSpritePayload = {
  spriteId: "ship",
  x: 1,
  y: 2,
  width: 16,
  height: 16,
  rotation: 0
};
const CIRCLE_PAYLOAD: DrawCirclePayload = { x: 10, y: 20, radius: 5, color: "red" };
const LINE_PAYLOAD: DrawLinePayload = { x1: 0, y1: 0, x2: 10, y2: 10, color: "white" };
const TEXT_PAYLOAD: DrawTextPayload = { text: "score", x: 4, y: 8, color: "white" };

describe("RenderCommand closed discriminated union (ADR-010)", () => {
  it("accepts each supported command with its matching payload", () => {
    const commands: RenderCommand[] = [
      { type: "DrawSprite", data: SPRITE_PAYLOAD },
      { type: "DrawCircle", data: CIRCLE_PAYLOAD },
      { type: "DrawLine", data: LINE_PAYLOAD },
      { type: "DrawText", data: TEXT_PAYLOAD }
    ];

    expect(commands).toHaveLength(4);
    expect(commands.map((command) => command.type)).toEqual([
      RenderCommandType.DrawSprite,
      RenderCommandType.DrawCircle,
      RenderCommandType.DrawLine,
      RenderCommandType.DrawText
    ]);
  });

  it("rejects unknown command types and mismatched payloads at compile time", () => {
    // @ts-expect-error unknown command type is not part of the closed RenderCommand union
    const unknownCommand: RenderCommand = { type: "Custom", data: {} };
    // @ts-expect-error DrawCircle requires x, y, radius and color in its payload
    const wrongPayload: RenderCommand = { type: RenderCommandType.DrawCircle, data: { x: 10 } };

    expect(unknownCommand).toEqual({ type: "Custom", data: {} });
    expect(wrongPayload).toEqual({ type: "DrawCircle", data: { x: 10 } });
  });

  it("preserves commands in the buffer and delivers them in submission order", () => {
    const buffer = new RenderCommandBufferImpl();
    const commands: RenderCommand[] = [
      { type: RenderCommandType.DrawSprite, data: SPRITE_PAYLOAD },
      { type: RenderCommandType.DrawCircle, data: CIRCLE_PAYLOAD },
      { type: RenderCommandType.DrawLine, data: LINE_PAYLOAD },
      { type: RenderCommandType.DrawText, data: TEXT_PAYLOAD }
    ];

    for (const command of commands) {
      buffer.push(command);
    }

    expect(buffer.getCommands()).toEqual(commands);

    const [, circle] = buffer.getCommands();
    if (circle?.type !== RenderCommandType.DrawCircle) {
      throw new Error("Expected the buffered command to be a DrawCircle command");
    }
    expect(circle.data.radius).toBe(5);

    buffer.clear();
    expect(buffer.getCommands()).toEqual([]);
  });
});
