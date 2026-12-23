import { System, World } from "@tiny-aster/core";
import {
  SHOGUN_SEG_LENGTH,
  computeCentrifugalPush,
  computeHorseAccel,
  type ShogunSegment,
} from "../shogunRules";
import type { ShogunConfig } from "../types/ShogunConfigSchema";
import type { ShogunComponentRegistry, ShogunEventRegistry } from "../types/ShogunTypes";

/**
 * Advances horse physics, boost/stamina, steering, centrifugal drift,
 * and road progression along the deterministic Shogun track.
 */
export class ShogunPhysicsSystem extends System<ShogunComponentRegistry, ShogunEventRegistry> {
  public override update(
    world: World<ShogunComponentRegistry, ShogunEventRegistry>,
    deltaTime: number
  ): void {
    const shogun = world.getSingleton("ShogunState");
    const meta = world.getSingleton("MetaState");
    if (!shogun || !meta || shogun.isGameOver) return;

    const config = world.getResource<ShogunConfig>("GameConfig");
    const track = world.getResource<ShogunSegment[]>("ShogunTrack");
    if (!track || track.length === 0) return;

    const timeScale = Math.max(0.25, Math.min(2, config?.timeScale ?? 1));
    const dt = Math.min(Math.max(0, deltaTime), 0.05) * timeScale;
    const curveFactor = config?.curveFactor ?? 1;
    const maxSpeed = config?.maxSpeed ?? 8800;

    let emitWhinny = false;
    let emitHoof = false;

    world.mutateSingleton("MetaState", (m) => {
      m.tick += 1;
      m.elapsed += dt;
    });

    world.mutateSingleton("ShogunState", (s) => {
      s.maxSpeed = maxSpeed;
      s.fugitiveSpeed = config?.fugitiveSpeed ?? 6400;

      if (s.hitCooldown > 0) s.hitCooldown = Math.max(0, s.hitCooldown - dt);
      if (s.bannerTimer > 0) s.bannerTimer = Math.max(0, s.bannerTimer - dt);

      const segIdx = Math.floor(s.playerZ / SHOGUN_SEG_LENGTH) % track.length;
      const curSeg = track[segIdx] ?? track[0]!;
      const scaledCurve = curSeg.curve * curveFactor;

      const wantBoost = (s.inputBoost || s.prevBoostHeld) && !s.inputBrake && s.stamina >= 14;
      if (wantBoost && s.boostTimer <= 0.05) {
        s.boostTimer = 0.55;
        s.stamina = Math.max(0, s.stamina - 22);
        emitWhinny = true;
      }

      if (s.boostTimer > 0) {
        s.boostTimer = Math.max(0, s.boostTimer - dt);
      } else {
        s.stamina = Math.min(100, s.stamina + dt * 14);
      }

      const boostActive = s.boostTimer > 0;
      const offRoad = Math.abs(s.playerX) > 1.04;

      s.speed = computeHorseAccel(
        s.speed,
        s.maxSpeed,
        s.inputThrottle,
        s.inputBrake,
        boostActive,
        offRoad,
        dt
      );

      const speedRatio = s.speed / Math.max(1, s.maxSpeed);

      s.steer = s.inputSteer;
      const steerStrength = (1.65 + speedRatio * 0.75) * (0.28 + speedRatio * 0.72);
      s.playerX += s.inputSteer * steerStrength * dt;
      s.playerX += computeCentrifugalPush(speedRatio, scaledCurve, dt);
      s.playerX = Math.max(-1.38, Math.min(1.38, s.playerX));

      const targetLean = s.inputSteer * 0.85 - scaledCurve * speedRatio * 0.08;
      s.lean += (targetLean - s.lean) * Math.min(1, dt * 10);

      s.prevPlayerZ = s.playerZ;
      s.playerZ += s.speed * dt;

      s.gallopPhase += dt * (4.5 + speedRatio * 14);
      if (s.speed > 900) {
        s.hoofAccum += dt * (1.8 + speedRatio * 4.2);
        if (s.hoofAccum >= 1) {
          s.hoofAccum -= 1;
          emitHoof = true;
        }
      }
    });

    if (emitWhinny) {
      world.getEventBus().emit("shogun:sfx", { name: "whinny" });
    }
    if (emitHoof) {
      world.getEventBus().emit("shogun:sfx", { name: "hoof" });
    }
  }
}
