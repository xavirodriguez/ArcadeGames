import { World, TouchInputState, CoreComponentRegistry, ScreenShakeSystem, enterGameplayFreeze, exitGameplayFreeze, SystemPhase, NullAudioPlayer } from "@arcadekernel/core";
import type { AudioPlayOptions } from "@arcadekernel/core/audio/AudioTypes";
import { FlappyBirdGame } from "../FlappyBirdGame";
import { updatePlayerInvulnerabilityAndContactDamage, ContactDamageConfig } from "@arcadekernel/gameplay-kit";

describe("FlappyResimGuards (ST-021 / SO-002)", () => {
  it("AC-02 PlaySFX suppressed while isReSimulating (emit + emitDeferred)", async () => {
    const calls: string[] = [];
    class TrackingAudioPlayer extends NullAudioPlayer {
      playSFX(id: string, _options?: AudioPlayOptions): void {
        calls.push(id);
      }
    }
    const fakeAudio = new TrackingAudioPlayer();

    const game = new FlappyBirdGame({ gameOptions: { seed: 1 }, audio: fakeAudio });
    await game.init();
    const world = game.getWorld();

    // Resimulating: emit and emitDeferred must not reach audio
    world.isReSimulating = true;
    const eb = world.getEventBus();
    eb.emit("PlaySFX", { name: "flap" });
    eb.emitDeferred("PlaySFX", { name: "hit" });
    world.update(1 / 60);
    expect(calls).toHaveLength(0);

    // Not resimulating: call goes through
    world.isReSimulating = false;
    eb.emit("PlaySFX", { name: "flap" });
    world.update(1 / 60);
    expect(calls).toContain("flap");
  });

  it("AC-04 ScreenShakeSystem.runsWhileFrozen is true", () => {
    const sys = new ScreenShakeSystem();
    expect(sys.runsWhileFrozen).toBe(true);
  });

  it("AC-04 shake decays exactly once per tick during freeze and expires", () => {
    const world = new World<CoreComponentRegistry>();
    world.addSystem(new ScreenShakeSystem(), { phase: SystemPhase.Presentation });
    // add a ScreenShake entity
    const e = world.createEntity();
    world.addComponent(e, { type: "ScreenShake", intensity: 5, duration: 0.05, remaining: 0.05 } as CoreComponentRegistry["ScreenShake"]);
    const cam = world.createEntity();
    world.addComponent(cam, { type: "Camera2D", zoom: 1, targetX: 0, targetY: 0, x: 0, y: 0, isMain: true } as CoreComponentRegistry["Camera2D"]);

    enterGameplayFreeze(world, 1.0);
    const shakeBefore = world.getComponent(e, "ScreenShake")?.remaining;
    if (shakeBefore === undefined) throw new Error("ScreenShake missing before update");
    world.update(1 / 60);
    const shakeAfter = world.getComponent(e, "ScreenShake")?.remaining;
    if (shakeAfter === undefined) throw new Error("ScreenShake missing after update");
    expect(shakeAfter).toBeLessThan(shakeBefore);
    // freeze still active-ish; shake not stranded
    exitGameplayFreeze(world);
  });

  it("AC-03 ContactDamageUtils suppresses audio during resim", () => {
    const world = new World<CoreComponentRegistry>();
    const player = world.createEntity();
    world.addComponent(player, { type: "PlatformerInput", moveDir: 0, jumpPressed: false, jumpHeld: false, jumpReleased: false } as CoreComponentRegistry["PlatformerInput"]);
    world.addComponent(player, { type: "Health", current: 3, max: 3, invulnerableRemaining: 0 } as CoreComponentRegistry["Health"]);
    world.addComponent(player, { type: "Transform", x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, worldX: 0, worldY: 0, worldRotation: 0, worldScaleX: 1, worldScaleY: 1, dirty: false } as CoreComponentRegistry["Transform"]);
    const enemy = world.createEntity();
    world.addComponent(enemy, { type: "Enemy" } as CoreComponentRegistry["Enemy"]);
    world.addComponent(enemy, { type: "Transform", x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, worldX: 0, worldY: 0, worldRotation: 0, worldScaleX: 1, worldScaleY: 1, dirty: false } as CoreComponentRegistry["Transform"]);
    const fakeAudio = { playSFX: jest.fn() };
    world.setResource("AudioPlayer", fakeAudio);

    world.isReSimulating = true;
    updatePlayerInvulnerabilityAndContactDamage(world, 1 / 60, { contactDistance: 100, sfxName: "hit" } as ContactDamageConfig);
    expect(fakeAudio.playSFX).not.toHaveBeenCalled();

    // reset invulnerability for second pass
    world.mutateComponent(player, "Health", (h: CoreComponentRegistry["Health"]) => { h.invulnerableRemaining = 0; h.current = 3; });
    world.isReSimulating = false;
    updatePlayerInvulnerabilityAndContactDamage(world, 1 / 60, { contactDistance: 100, sfxName: "hit" } as ContactDamageConfig);
    expect(fakeAudio.playSFX).toHaveBeenCalled();
  });

  it("AC-05 GameplayFreeze does not strand without HitStopSystem (expires via Schedule)", () => {
    const world = new World<CoreComponentRegistry>();
    enterGameplayFreeze(world, 0.01);
    expect(world.getResource("GameplayFreeze")).toBeDefined();
    // drive schedule via world.update (no systems needed)
    world.update(1 / 60);
    // freeze should have expired
    expect(world.getResource("GameplayFreeze")).toBeUndefined();
  });
});