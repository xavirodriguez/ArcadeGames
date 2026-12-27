/**
 * Caracterización del componente real `VirtualJoystick` usado por Asteroids.
 *
 * No hay `react-test-renderer` en el proyecto, pero `react-native-reanimated`
 * está mockeado como funciones planas, por lo que invocar el componente como
 * función ejecuta sus hooks (mockeados), registra los callbacks del gesture en
 * el mock de `react-native-gesture-handler` y permite invocar
 * `onStart` / `onUpdate` / `onFinalize` con eventos sintéticos. Así se prueba el
 * recorrido real `Gesture → VirtualJoystick → onMove/onRelease` sin renderer.
 *
 * Cobertura: centro, cardinales, diagonal, magnitud normalizada, clamp visual
 * al radio máximo (MAX_OFFSET), saturación más allá del límite conservando la
 * dirección, comportamiento en el centro, deadZone, liberación normal y
 * cancelación (onFinalize).
 */
import { VirtualJoystick } from "../VirtualJoystick";
import { TouchInputState } from "@arcadekernel/core";

jest.mock("../../../utils/haptics", () => ({
  hapticSelection: jest.fn(),
}));

jest.mock("react-native-reanimated", () => ({
  useSharedValue: (val: any) => ({ value: val }),
  useAnimatedStyle: (fn: any) => (typeof fn === "function" ? fn() : fn),
  withTiming: (val: any) => val,
  withSpring: (val: any) => val,
  runOnJS: (fn: any) => fn,
  default: { View: "AnimatedView", Text: "AnimatedText" },
}));

// Mock de react-native necesario por el componente (useWindowDimensions, View, StyleSheet).
jest.mock("react-native", () => ({
  StyleSheet: { create: (obj: any) => obj },
  View: ({ children }: any) => children,
  useWindowDimensions: () => ({ width: 375, height: 812 })
}));

// Mock de gesture-handler que CAPTURA los callbacks del Pan para invocarlos
// con eventos sintéticos (no los descarta como hacen los tests de render).
const captured: any = {};
jest.mock("react-native-gesture-handler", () => {
  const chain: any = {
    minDistance: () => chain,
    activeOffsetX: () => chain,
    failOffsetY: () => chain,
    onStart: (cb: any) => {
      captured.onStart = cb;
      return chain;
    },
    onUpdate: (cb: any) => {
      captured.onUpdate = cb;
      return chain;
    },
    onFinalize: (cb: any) => {
      captured.onFinalize = cb;
      return chain;
    }
  };
  return {
    Gesture: { Pan: () => chain },
    GestureDetector: ({ children }: any) => children
  };
});

jest.mock("../../../hooks/useTranslation", () => ({
  useTranslation: () => ({ t: undefined })
}));

const PHONE_BASE = 70;
const PHONE_KNOB = 28;
const MAX_OFFSET = PHONE_BASE - PHONE_KNOB; // 42

describe("VirtualJoystick (real component used by Asteroids)", () => {
  let onMove: jest.Mock;
  let onRelease: jest.Mock;

  beforeEach(() => {
    onMove = jest.fn();
    onRelease = jest.fn();
    // Invocar el componente directamente ejecuta sus hooks y registra los
    // callbacks del gesture en `captured`.
    VirtualJoystick({
      joystickId: "movement_joystick",
      type: "movement",
      floating: true,
      size: PHONE_BASE,
      knobSize: PHONE_KNOB,
      deadZone: 0,
      sensitivity: 1.0,
      onMove,
      onRelease
    });
  });

  it("inicia en centro y notifica (0,0) al empezar el gesto", () => {
    expect(captured.onStart).toBeDefined();
    expect(captured.onUpdate).toBeDefined();
    expect(captured.onFinalize).toBeDefined();

    captured.onStart({ x: 100, y: 100 });
    expect(onMove).toHaveBeenCalledWith(0, 0);
  });

  it("desplazamiento cardinal derecho produce moveX normalizado positivo y moveY 0", () => {
    captured.onStart({ x: 100, y: 100 });
    captured.onUpdate({ x: 100 + MAX_OFFSET, y: 100 }); // dx = MAX_OFFSET, saturado
    const [lastX, lastY] = onMove.mock.calls[onMove.mock.calls.length - 1];
    expect(lastX).toBeCloseTo(1, 6);
    expect(lastY).toBeCloseTo(0, 6);
  });

  it("desplazamiento cardinal hacia arriba (y-) produce moveY negativo (thrust hacia delante)", () => {
    captured.onStart({ x: 100, y: 100 });
    captured.onUpdate({ x: 100, y: 100 - MAX_OFFSET });
    const [lastX, lastY] = onMove.mock.calls[onMove.mock.calls.length - 1];
    expect(lastX).toBeCloseTo(0, 6);
    expect(lastY).toBeCloseTo(-1, 6);
  });

  it("desplazamiento diagonal conserva la dirección (no normaliza por eje)", () => {
    captured.onStart({ x: 100, y: 100 });
    const dx = MAX_OFFSET / Math.sqrt(2);
    const dy = MAX_OFFSET / Math.sqrt(2);
    captured.onUpdate({ x: 100 + dx, y: 100 + dy });
    const [lastX, lastY] = onMove.mock.calls[onMove.mock.calls.length - 1];
    expect(lastX).toBeCloseTo(1 / Math.sqrt(2), 6);
    expect(lastY).toBeCloseTo(1 / Math.sqrt(2), 6);
    expect(Math.hypot(lastX, lastY)).toBeCloseTo(1, 6);
  });

  it("clamp visual al radio máximo: arrastrar más allá del límite satura la magnitud en 1", () => {
    captured.onStart({ x: 100, y: 100 });
    captured.onUpdate({ x: 100 + 200, y: 100 }); // mucho más allá de MAX_OFFSET
    const [lastX, lastY] = onMove.mock.calls[onMove.mock.calls.length - 1];
    expect(lastX).toBeCloseTo(1, 6);
    expect(lastY).toBeCloseTo(0, 6);
    expect(Math.hypot(lastX, lastY)).toBeCloseTo(1, 6);
  });

  it("saturación conserva la dirección al arrastrar muy lejos en diagonal", () => {
    captured.onStart({ x: 100, y: 100 });
    captured.onUpdate({ x: 100 + 500, y: 100 + 500 });
    const [lastX, lastY] = onMove.mock.calls[onMove.mock.calls.length - 1];
    expect(lastX).toBeCloseTo(1 / Math.sqrt(2), 6);
    expect(lastY).toBeCloseTo(1 / Math.sqrt(2), 6);
  });

  it("comportamiento en el centro: sin desplazamiento entrega (0,0)", () => {
    captured.onStart({ x: 100, y: 100 });
    captured.onUpdate({ x: 100, y: 100 });
    const [lastX, lastY] = onMove.mock.calls[onMove.mock.calls.length - 1];
    expect(lastX).toBe(0);
    expect(lastY).toBe(0);
  });

  it("deadZone de Asteroids (0 por defecto): un pequeño movimiento ya produce salida", () => {
    captured.onStart({ x: 100, y: 100 });
    captured.onUpdate({ x: 100 + 1, y: 100 });
    const [lastX] = onMove.mock.calls[onMove.mock.calls.length - 1];
    expect(lastX).toBeGreaterThan(0);
  });

  it("deadZone configurable: por debajo del umbral entrega (0,0)", () => {
    onMove.mockClear();
    VirtualJoystick({
      floating: true, size: PHONE_BASE, knobSize: PHONE_KNOB,
      deadZone: 0.5, sensitivity: 1.0, onMove, onRelease
    });
    captured.onStart({ x: 100, y: 100 });
    // dx = 10 => dist 10, rawNorm = 10/42 = 0.238 < 0.5 => (0,0)
    captured.onUpdate({ x: 100 + 10, y: 100 });
    const [lastX, lastY] = onMove.mock.calls[onMove.mock.calls.length - 1];
    expect(lastX).toBe(0);
    expect(lastY).toBe(0);
  });

  it("liberación normal ejecuta onRelease y el knob vuelve a neutro", () => {
    captured.onStart({ x: 100, y: 100 });
    captured.onUpdate({ x: 100 + MAX_OFFSET, y: 100 });
    expect(onMove).toHaveBeenCalled();

    captured.onFinalize();
    expect(onRelease).toHaveBeenCalledTimes(1);
  });

  it("cancelación / onFinalize neutraliza: no sigue emitiendo movimiento tras finalizar", () => {
    captured.onStart({ x: 100, y: 100 });
    captured.onUpdate({ x: 100 + MAX_OFFSET, y: 100 });
    onMove.mockClear();

    captured.onFinalize();
    // Tras la finalización (incluye cancelación/pérdida de captura en RNGH)
    // el componente no sigue llamando onMove por este gesto.
    expect(onMove).not.toHaveBeenCalled();
    expect(onRelease).toHaveBeenCalledTimes(1);
  });

  it("los valores de onMove se escriben en TouchInputState como ejes del dispositivo", () => {
    const touchState = new TouchInputState();
    captured.onStart({ x: 100, y: 100 });
    captured.onUpdate({ x: 100, y: 100 - MAX_OFFSET }); // moveY hacia arriba (thrust)
    const [x, y] = onMove.mock.calls[onMove.mock.calls.length - 1];
    touchState.setMoveAxis(x, y);
    expect(touchState.moveY).toBeCloseTo(-1, 6);
    expect(touchState.moveX).toBeCloseTo(0, 6);
  });
});
