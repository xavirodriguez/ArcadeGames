import { TouchInputState } from "@tiny-aster/core";
import { VerticalShmupGame } from "../VerticalShmupGame";
import { RESOLVED_INPUT_FRAME_RESOURCE, type ResolvedInputFrame } from "../input/arbitration";

describe("scratch", () => {
  it("debug input system", async () => {
    const game = new VerticalShmupGame({ headless: true, manualLoop: true });
    await game.init();
    game.update(0);
    const world = game.world;
    const player = world.query("ShmupPlayer", "Input")[0];
    console.log("player", player, "hasInput", world.hasComponent(player, "Input"), "hasVelocity", world.hasComponent(player, "Velocity"), "hasTransform", world.hasComponent(player, "Transform"));
    console.log("query4", world.query("ShmupPlayer", "Input", "Transform", "Velocity"));
    console.log("IsPaused", world.getResource("IsPaused"), "config", !!world.getResource("GameConfig"), "pool", !!world.getResource("PlayerBulletPool"));
    console.log("input before", JSON.stringify(world.getComponent(player, "Input")));
    const touch = new TouchInputState();
    world.setResource("TouchInputState", touch);
    touch.setPointer(100, 600, true);
    touch.setMoveAxis(0.5, 0);
    game.update(1 / 60);
    console.log("frame", JSON.stringify(world.getResource<ResolvedInputFrame>(RESOLVED_INPUT_FRAME_RESOURCE)));
    console.log("input after", JSON.stringify(world.getComponent(player, "Input")));
    console.log("tick", world.tick);
    game.destroy();
  });
});
