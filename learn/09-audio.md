# 09 — Audio 🟢

## 1. Contrato IAudioPlayer

```ts
interface IAudioPlayer {
  playSFX(name: string): void;
  playBGM(name: string): void;
  stopBGM(): void;
  setVolume(channel, value): void;
}
```
Implementaciones: `WebAudioPlayer` (web), `NullAudioPlayer` (headless/servidor).

Archivo: `packages/core/src/audio/IAudioPlayer.ts`.

## 2. Event-driven sound

Los sistemas NO llaman al player directamente. Emiten evento:
```ts
eventBus.emit("PlaySFX", { name: "hit" });
```
`BaseGame` registra un listener global que reproduce. Esto desacopla simulación de audio.

## 3. Inyección de dependencias

```ts
const game = new PongGame({ audio: new WebAudioPlayer() });
```
En servidor se usa `NullAudioPlayer`.

## 4. Sound kit (autoría)

`@arcadekernel/arcade-sound-kit` genera WAV proceduralmente desde recetas (`tone`, `noise`, `whoosh`). CLI `ask-generate`. Complementa al player de runtime.

## 5. Canales y volumen

SFX, BGM, UI, voz — cada uno con volumen independiente. Ver `AudioEventMap`.

## Ejercicio 09

1. Busca `PlaySFX` en `src/games/` para ver emisiones.
2. Genera un sonido con el sound kit CLI.
3. Añade un SFX nuevo a un juego.

## Siguiente

→ `10-snapshots-y-rollback.md`
