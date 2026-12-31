# 08 — Entrada y controles 🟡

## 1. Arquitectura de input

- `InputSystem` (core) captura teclado/gamepad y produce `InputFrame`.
- `TouchInputState` (mutable) captura touch.
- Un sistema de input del juego lee ambos y los aplica a componentes.

## 2. InputFrame / CompactInputFrame

```ts
interface InputFrame { moveX: number; moveY: number; buttons: Record<string,boolean>; }
```
Compactado a bitmask para red (`CompactInputFrame`).

Archivo: `packages/core/src/input/InputFrame.ts`.

## 3. Touch controls (zero setState)

Los controles touch **nunca** llaman `setState` (evita re-renders a 120Hz). Escriben directo en `TouchInputState`:
```ts
touchState.setMoveAxis(x, y);
```
Y el juego registra:
```ts
game.getWorld().setResource("TouchInputState", touchState);
```
El input system del juego lee el recurso cada frame.

Componentes: `TouchVirtualJoystick`, `TouchActionButton`, `TouchHoldButton`, `TouchDragZone`, `TouchTapZone` en `src/components/controls/`.

## 4. Proveedores de input

`packages/core/src/input/providers/` — abstracciones para teclado, gamepad.

## 5. Input en multiplayer

El cliente envía `CompactInputFrame` al servidor; el servidor aplica. Ver módulo 11.

## Ejercicio 08

1. Lee `TouchInputState.ts`.
2. Abre un juego con touch (ej. pong) y traza cómo llega el input a la simulación.
3. Añade un botón nuevo y haz que dispare.

## Siguiente

→ `09-audio.md`
