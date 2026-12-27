import { System, World, Juice, TouchInputState, hasInputAction, type CanonicalActionName, type CoreComponentRegistry } from "@arcadekernel/core";
import { JuiceOrchestrator } from "../../shared/rendering/JuiceOrchestrator";
import { ShmupComponentRegistry, ShmupEventRegistry } from "../types/ShmupTypes";
import { ShmupConfig } from "../types/ShmupConfigSchema";
import { createPlayerBullet } from "../EntityFactory";
import { PlayerBulletPool } from "../EntityPool";
import { getShotDensity, mainStreamLayout, playerSpeedForFocus, DEFAULT_PLAYER_FOCUS_SPEED } from "../player/powerMath";
import {
  RESOLVED_INPUT_FRAME_RESOURCE,
  SHMUP_AUTO_FIRE_RESOURCE,
  SHMUP_HAPTICS_ENABLED_RESOURCE,
  createInitialResolvedTouch,
  mergeAxes,
  mergeButton,
  resolveInputFrame,
  touchSourceActive,
  type ResolvedInputFrame,
} from "../input/arbitration";

/** Haptic patterns (slice §6): graze → light, hit → medium, bomb → heavy, extend → success. */
const HAPTIC_PATTERNS = {
  graze: "light",
  hit: "medium",
  bomb: "heavy",
  extend: "success",
} as const;

/** Adds/removes a canonical action on the Input component's action list. */
function withAction(
  actions: readonly CanonicalActionName[],
  name: CanonicalActionName,
  on: boolean
): readonly CanonicalActionName[] {
  const has = hasInputAction(actions, name);
  if (on && !has) return [...actions, name];
  if (!on && has) return actions.filter((a) => a !== name);
  return actions;
}

export class ShmupInputSystem extends System<ShmupComponentRegistry, ShmupEventRegistry> {
  private readonly orchestrators = new WeakMap<World<ShmupComponentRegistry, ShmupEventRegistry>, JuiceOrchestrator>();
  /** Last observed extendsGranted per world — haptics wiring only, skipped while re-simulating. */
  private readonly lastExtendsGranted = new WeakMap<World<ShmupComponentRegistry, ShmupEventRegistry>, number>();
  private subscribed = false;

  private getOrchestrator(world: World<ShmupComponentRegistry, ShmupEventRegistry>): JuiceOrchestrator {
    let orchestrator = this.orchestrators.get(world);
    if (!orchestrator) {
      orchestrator = new JuiceOrchestrator(world as World<CoreComponentRegistry>);
      this.orchestrators.set(world, orchestrator);
    }
    return orchestrator;
  }

  /**
   * ST-099A haptics wiring (feel tuning is ST-103A): maps graze/hit/bomb/extend
   * events to `HapticRequest` components on the player, behind the
   * "ShmupHapticsEnabled" world resource (default true). Emission only — never
   * during rollback resimulation.
   */
  onRegister(world: World<ShmupComponentRegistry, ShmupEventRegistry>): void {
    if (this.subscribed) return;
    this.subscribed = true;
    const bus = world.getEventBus();
    if (!bus) return;
    bus.on("shmup:graze", () => this.requestHaptic(world, HAPTIC_PATTERNS.graze));
    bus.on("shmup:bomb", () => this.requestHaptic(world, HAPTIC_PATTERNS.bomb));
    bus.on("combat:hit", (event) => {
      const player = world.query("ShmupPlayer")[0];
      if (player !== undefined && event.targetEntity === player) {
        this.requestHaptic(world, HAPTIC_PATTERNS.hit);
      }
    });
  }

  private requestHaptic(world: World<ShmupComponentRegistry, ShmupEventRegistry>, pattern: string): void {
    if (world.getResource(SHMUP_HAPTICS_ENABLED_RESOURCE) === false) return;
    if (world.isReSimulating) return;
    const player = world.query("ShmupPlayer")[0];
    if (player === undefined) return;
    if (world.hasComponent(player, "HapticRequest")) {
      world.mutateComponent(player, "HapticRequest", (h) => {
        h.pattern = pattern;
      });
    } else {
      world.getCommandBuffer().addComponent(player, { type: "HapticRequest", pattern });
    }
  }

  update(world: World<ShmupComponentRegistry, ShmupEventRegistry>, deltaTime: number): void {
    if (world.getResource("IsPaused") === true) return;
    const config = world.getResource<ShmupConfig>("GameConfig");
    const pool = world.getResource<PlayerBulletPool>("PlayerBulletPool");
    if (!config || !pool) return;

    const inputState = world.getSingleton("InputState") as { axes?: Record<string, number>; buttons?: Record<string, boolean> } | undefined;
    const touchState = world.getResource<TouchInputState>("TouchInputState");

    // ST-099A: resolve the per-tick touch frame through pure arbitration
    // (ADR-010) and publish it as a world resource — this is the only touch
    // shape systems see, sampled once per tick (tick-quantized; feeds
    // ADR-012 recording in ST-098A). No setState anywhere on this path.
    const screen = world.getResource<{ width: number; height: number }>("ScreenConfig");
    const prevFrame = world.getResource<ResolvedInputFrame>(RESOLVED_INPUT_FRAME_RESOURCE);
    const frame: ResolvedInputFrame = touchState
      ? resolveInputFrame(touchState, prevFrame ?? createInitialResolvedTouch(), world.tick, screen)
      : { tick: world.tick, ...createInitialResolvedTouch(), bombPressed: false };
    world.setResource(RESOLVED_INPUT_FRAME_RESOURCE, frame);

    // Extend-success haptic (wiring only): rising edge of extendsGranted.
    if (!world.isReSimulating) {
      const granted = world.getSingleton("ShmupGameState")?.extendsGranted ?? 0;
      const last = this.lastExtendsGranted.get(world) ?? granted;
      if (granted > last) this.requestHaptic(world, HAPTIC_PATTERNS.extend);
      this.lastExtendsGranted.set(world, granted);
    }

    for (const entity of world.query("ShmupPlayer", "Input", "Transform", "Velocity")) {
      const input = world.getComponent(entity, "Input");
      const transform = world.getMutableComponent(entity, "Transform");
      const velocity = world.getMutableComponent(entity, "Velocity");
      const health = world.getMutableComponent(entity, "Health");

      if (!input || !transform || !velocity) continue;

      if (world.getSingleton("ShmupGameState")?.isGameOver === true) {
        velocity.vx = 0;
        velocity.vy = 0;
        continue;
      }

      if (health && health.invulnerableRemaining !== undefined && health.invulnerableRemaining > 0) {
        health.invulnerableRemaining = Math.max(0, health.invulnerableRemaining - deltaTime);
      }

      // Coexistence (ADR-010): last-write-wins per field — while touch is
      // active it wins the move field over keyboard/gamepad; otherwise the
      // keyboard/gamepad axes stand.
      const kbMoveX = Math.max(-1, Math.min(1, inputState?.axes?.moveX ?? input.axes.moveX ?? 0));
      const kbMoveY = Math.max(-1, Math.min(1, inputState?.axes?.moveY ?? input.axes.moveY ?? 0));
      const touchActive = touchState !== undefined && touchSourceActive(touchState);
      const merged = mergeAxes(
        { moveX: frame.moveX, moveY: frame.moveY, active: touchActive },
        { moveX: kbMoveX, moveY: kbMoveY, active: true }
      );
      let moveX = merged.moveX;
      let moveY = merged.moveY;
      const inputMagnitude = Math.hypot(moveX, moveY);
      if (inputMagnitude > 1) {
        moveX /= inputMagnitude;
        moveY /= inputMagnitude;
      }

      // Auto-fire (slice §6 "Disparar: Auto"): on by default while the touch
      // source is active (mobile one-hand play); the "ShmupAutoFire" world
      // resource (ST-102A settings) can force it on/off. Unconditional
      // always-on auto-fire is deliberately deferred: it changes the headless
      // shot-cadence and bullet-budget contracts pinned by the simulation
      // contract / ST-094A suites.
      const autoFire = world.getResource(SHMUP_AUTO_FIRE_RESOURCE) ?? true;
      let shooting = (autoFire && touchActive) || Boolean(inputState?.buttons?.shoot) || hasInputAction(input.actions, "shoot");
      if (touchState && (touchState.getButton("shoot") || touchState.getButton("fire"))) {
        shooting = true;
      }

      // Focus (ST-092A): precision move at PLAYER_FOCUS_SPEED with the hitbox
      // visual shown; collision radius is unchanged. Flag sources: InputState
      // button, a "focus" action, the ShmupPower component flag written by
      // VerticalShmupGame.setInputState, or the arbitrated touch frame (ST-099A).
      const power = world.getComponent(entity, "ShmupPower");
      const heldActions: readonly unknown[] = input.actions;
      const kbFocus = Boolean(inputState?.buttons?.focus)
        || heldActions.includes("focus")
        || power?.focused === true;
      const focused = mergeButton(touchState ? frame.focus : undefined, kbFocus);
      const speed = playerSpeedForFocus(focused, config.PLAYER_SPEED, config.PLAYER_FOCUS_SPEED ?? DEFAULT_PLAYER_FOCUS_SPEED);
      velocity.vx = moveX * speed;
      velocity.vy = moveY * speed;
      if (power && (power.focused !== focused || power.hitboxVisible !== focused)) {
        world.mutateComponent(entity, "ShmupPower", (p) => {
          p.focused = focused;
          p.hitboxVisible = focused;
        });
      }

      const density = getShotDensity(power?.level ?? 1, config);
      const fire = (): void => {
        for (const stream of mainStreamLayout(density.mainStreams)) {
          createPlayerBullet(world, transform.x + stream.offsetX, transform.y - config.PLAYER_SIZE, pool, stream.angleRadians);
        }
        Juice.playShootJuice(world, entity, {
          muzzleFrames: config.MUZZLE_FLASH_FRAMES,
          recoilPx: config.RETROCOIL_PX,
          shakeIntensity: 1.2,
          shakeDuration: 45
        });
        if (!world.isReSimulating && config.MUZZLE_FLASH_FRAMES > 0) {
          this.getOrchestrator(world).triggerEventDeterministically("vertical-shmup", "weapon:muzzle", {
            x: transform.x,
            y: transform.y - config.PLAYER_SIZE,
            rotation: -Math.PI / 2
          });
        }
        if (!world.isReSimulating) {
          world.getEventBus()?.emitDeferred("PlaySFX", { name: "shmup_shot", cooldownMs: 70 });
        }
      };

      const interval = config.PLAYER_SHOOT_COOLDOWN / 1000;
      let cooldown = input.shootCooldownRemaining;
      if (shooting) {
        if (cooldown <= 0) {
          fire();
          cooldown = interval;
        }

        // Preserve overshoot so cadence does not drift when deltaTime does not divide the interval.
        cooldown -= deltaTime;
        if (interval > 0) {
          while (cooldown <= 0) {
            fire();
            cooldown += interval;
          }
        } else {
          // A zero interval means at most one shot per simulation update.
          cooldown = 0;
        }
      } else {
        cooldown = Math.max(0, cooldown - deltaTime);
      }

      // ST-099A: the arbitrated touch frame writes "bomb"/"pause" into the
      // Input component actions each tick while pressed (removed on release),
      // so ShmupBombSystem sees the bomb via hasInputAction(input.actions, "bomb").
      // The touch path only takes ownership once a touch bomb/pause was actually
      // engaged, so keyboard-driven actions (setInputState) are left untouched.
      const touchBombEngaged = touchState !== undefined
        && (frame.bomb || prevFrame?.bomb === true || touchState.getButton("bomb"));
      const touchPauseEngaged = touchState !== undefined
        && (frame.pause || prevFrame?.pause === true || touchState.getButton("pause"));

      world.mutateComponent(entity, "Input", i => {
        i.shootCooldownRemaining = cooldown;
        i.axes.moveX = moveX;
        i.axes.moveY = moveY;
        if (touchBombEngaged) i.actions = withAction(i.actions, "bomb", frame.bomb);
        if (touchPauseEngaged) i.actions = withAction(i.actions, "pause", frame.pause);
      });
    }
  }
}
