import {
  World,
  System,
  SystemPhase,
  TouchInputState,
  hasInputAction,
  isCanonicalActionName,
  CanonicalActionName
} from "@tiny-aster/core";
import { AsteroidsComponentRegistry, AsteroidsEventRegistry } from "../types/AsteroidRegistry";

/**
 * Recurso de dispositivo: estado normalizado aportado por un único dispositivo
 * para este tick. Es el contrato de entrada de {@link HumanInputSystem}.
 * Los adaptadores de dispositivo (teclado, touch, gamepad) solo escriben aquí;
 * nunca escriben directamente el componente ECS `Input`.
 */
export interface HumanInputDevice {
  /** Acciones activas de este dispositivo (unión entre dispositivos). */
  actions: Set<string>;
  /** Ejes normalizados en [-1, 1] de este dispositivo. */
  axes: Record<string, number>;
}

/**
 * Recurso del mundo que agrupa los aportes de cada dispositivo de entrada
 * humano para el tick actual. Propiedad de `HumanInputSystem` (lectura) y
 * de los adaptadores de dispositivo (escritura). Nunca se serializa en
 * snapshots: es estado de dispositivo, no de simulación.
 */
export interface LocalHumanInputResource {
  keyboard: HumanInputDevice;
  touch: HumanInputDevice;
  gamepad: HumanInputDevice;
}

/**
 * Recurso de bloqueo temporal: cuando está activo, `HumanInputSystem` no
 * sobrescribe el componente `Input`, dejando que la ruta de predicción /
 * reconciliación (`predictLocalPlayer` → `applyInputToEntity`) sea el único
 * escritor efectivo del tick para los inputs históricos de red.
 */
export const LOCAL_HUMAN_INPUT_LOCKED = "LocalHumanInputLocked";

/** Prioridad de desempate por dispositivo (menor número = mayor prioridad). */
const DEVICE_PRIORITY = { keyboard: 0, touch: 1, gamepad: 2 };

const EMPTY_DEVICE: HumanInputDevice = { actions: new Set(), axes: {} };

/** Banda muerta del sistema para el joystick táctil (caracterizada en C2 §9.2). */
const TOUCH_DEAD_BAND = 0.15;

/**
 * C2 — HumanInputSystem.
 *
 * Único escritor del componente `Input` para el slot humano (`LocalPlayer`).
 * Se ejecuta en `SystemPhase.Input` con prioridad alta (antes de cualquier
 * sistema que aplique física), lee el estado de teclado, touch y gamepad,
 * normaliza cada fuente, aplica la regla de fusión de C0 §4.2 y sobrescribe
 * el objeto `Input` completo cada tick:
 *
 * 1. Actions: unión de las acciones activas de los dispositivos.
 * 2. Axes: se selecciona la contribución de mayor valor absoluto por eje.
 * 3. Empate de magnitud: prioridad fija keyboard > touch > gamepad.
 * 4. Sin contribución: se escribe 0 para ese eje (no se conservan valores del tick anterior).
 * 5. Pérdida de foco, pausa o dispositivo no disponible: se limpian las acciones
 *    y ejes de ese dispositivo antes de fusionar.
 *
 * Traducción del joystick táctil (semántica preservada de C2 §9.2; no se
 * añaden propiedades informales al componente `Input`):
 * - moveY !== 0 y |vector| > 0.15 → `axes["target_angle"]` = atan2(moveY, moveX)
 *   (orientación absoluta, arco más corto, paso limitado por computeShipPhysics).
 * - moveY === 0 y moveX !== 0 → `axes["rotate_x"]` = moveX (rotación relativa).
 * - moveY !== 0 y |vector| <= 0.15 → banda muerta, no se aplica rama de rotación.
 * - thrust por botón touch, o moveY < -0.25, o |vector| > 0.5.
 *
 * `targetAngle` se transporta como `axes["target_angle"]` (canónico, ya
 * consumido por `computeShipPhysics`); `rotationAmount` viaja como
 * `axes.rotate_x`.
 *
 * Durante la re-simulación (`world.isReSimulating`) o cuando el recurso
 * `LocalHumanInputLocked` está activo (ruta de predicción/reconciliación), no
 * escribe, para que el input de la cola de predicción sea el único escritor del
 * tick y no haya divergencia con rollback/snapshots.
 * @public
 */
export class HumanInputSystem extends System<AsteroidsComponentRegistry, AsteroidsEventRegistry> {
  public update(
    world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>,
    _deltaTime: number
  ): void {
    if (world.getResource("IsPaused") === true) return;

    const networkRole = world.getResource<"server" | "client" | "single">("NetworkRole");
    if (networkRole === "server") {
      // En el servidor cada nave consume exclusivamente su propio Input
      // (escrito por el puente de transporte sessionId -> entidad). TouchInputState
      // ni siquiera se lee aquí.
      return;
    }

    // Durante re-simulación o predicción de red, el input de la cola es el
    // único escritor efectivo del tick; no se leen dispositivos.
    if (world.isReSimulating === true) return;
    if (world.getResource(LOCAL_HUMAN_INPUT_LOCKED) === true) return;

    const entities = world.query("LocalPlayer", "Input");
    if (entities.length === 0) return;

    const touch = world.getResource<TouchInputState>("TouchInputState");
    const resource = world.getResource<LocalHumanInputResource>("LocalHumanInput");
    const keyboard = resource?.keyboard ?? EMPTY_DEVICE;
    const deviceTouch = resource?.touch ?? EMPTY_DEVICE;
    const gamepad = resource?.gamepad ?? EMPTY_DEVICE;

    // Construir aportes de touch desde TouchInputState (estado puro del
    // dispositivo, escrito por los adaptadores de la pantalla).
    const touchAxes: Record<string, number> = {};
    const touchActions = new Set<string>();
    if (touch) {
      const mx = touch.moveX;
      const my = touch.moveY;
      const dist = Math.hypot(mx, my);

      // Semántica del joystick (C2 §9.2): moveY domina sobre moveX.
      if (my !== 0) {
        if (dist > TOUCH_DEAD_BAND) {
          // Orientación absoluta: target_angle (radianes).
          touchAxes["target_angle"] = Math.atan2(my, mx);
          // Thrust: empujar hacia abajo del todo también empuja hacia adelante
          // tras girar, o botón explícito.
          if (my < -0.25 || dist > 0.5 || touch.getButton("thrust")) {
            touchActions.add("thrust");
          }
        }
        // Banda muerta: my !== 0 pero |vector| <= deadBand -> no aplica rotación.
      } else if (mx !== 0) {
        // Rotación relativa: rotate_x.
        touchAxes["rotate_x"] = mx;
        if (touch.getButton("thrust")) {
          touchActions.add("thrust");
        }
      } else if (touch.getButton("thrust")) {
        touchActions.add("thrust");
      }

      for (const name of ["shoot", "hyperspace"]) {
        if (touch.getButton(name)) touchActions.add(name);
      }
    }

    // Device touch final: estado de TouchInputState fusionado con el recurso
    // de adaptador touch (si hubiere aportes directos).
    const mergedTouch: HumanInputDevice = {
      actions: new Set([...deviceTouch.actions, ...touchActions]),
      axes: { ...deviceTouch.axes, ...touchAxes }
    };

    // Fusión C0 §4.2: unión de acciones y ejes por mayor |valor| con empate
    // por prioridad fija keyboard > touch > gamepad.
    const actionsSet = new Set<string>();
    const axisCandidates: Record<string, Array<{ value: number; priority: number }>> = {};

    const considerDevice = (device: HumanInputDevice, priority: number) => {
      for (const act of device.actions) {
        if (isCanonicalActionName(act)) actionsSet.add(act);
      }
      for (const [axis, value] of Object.entries(device.axes)) {
        if (typeof value !== "number") continue;
        const bucket = axisCandidates[axis] || [];
        bucket.push({ value, priority });
        axisCandidates[axis] = bucket;
      }
    };

    considerDevice(keyboard, DEVICE_PRIORITY.keyboard);
    considerDevice(mergedTouch, DEVICE_PRIORITY.touch);
    considerDevice(gamepad, DEVICE_PRIORITY.gamepad);

    // Ejes: seleccionar mayor |valor|; empate de magnitud -> prioridad fija
    // (menor número gana). Sin contribución -> el eje no se escribe (resto a 0
    // para el consumidor); no se conservan valores del tick anterior porque se
    // sobrescribe el componente completo más abajo.
    const axes: Record<string, number> = {};
    for (const [axis, candidates] of Object.entries(axisCandidates)) {
      let best: { value: number; priority: number } | undefined;
      for (const c of candidates) {
        if (!best) {
          best = c;
          continue;
        }
        const curAbs = Math.abs(best.value);
        const candAbs = Math.abs(c.value);
        if (candAbs > curAbs) {
          best = c;
        } else if (candAbs === curAbs && c.priority < best.priority) {
          best = c;
        }
      }
      if (best && Math.abs(best.value) > 0) axes[axis] = best.value;
    }

    const sortedActions: CanonicalActionName[] = Array.from(actionsSet)
      .filter(isCanonicalActionName)
      .sort();
    console.error("HUMAN DEBUG writing Input.actions=", sortedActions, "axes=", axes, "entities=", entities.length);

    for (const entity of entities) {
      const inputComp = world.getComponent(entity, "Input");
      if (!inputComp) continue;

      // Sobrescritura completa del componente Input cada tick.
      world.mutateComponent(entity, "Input", (comp) => {
        comp.actions = sortedActions;
        comp.axes = { ...axes };
      });
    }
  }

  public onRegister(_world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>): void {}
  public dispose(): void {}
}
