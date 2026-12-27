import { EventBus, ArcadeKernel, ArcadeState } from '@arcadekernel/core';
import { getGameAccentColors } from "../../../../../src/theme/gameAccents";

describe('Arcade Transitions & Game Accents Integration', () => {
  let eventBus: EventBus;
  let kernel: ArcadeKernel;

  beforeEach(() => {
    eventBus = new EventBus();
    kernel = new ArcadeKernel(eventBus);
  });

  it('subscribes to arcade:state_changed and fires state change handlers', () => {
    let receivedData: { from: string; to: string } | null = null;
    const unsubscribe = eventBus.on('arcade:state_changed', (data) => {
      receivedData = data;
    });

    // Valid state flow: BOOT -> LOADING -> MENU -> PLAYING
    kernel.transitionTo(ArcadeState.LOADING);
    kernel.transitionTo(ArcadeState.MENU);
    kernel.transitionTo(ArcadeState.PLAYING);

    expect(receivedData).toEqual({
      from: ArcadeState.MENU,
      to: ArcadeState.PLAYING,
    });

    unsubscribe();
  });

  it('resolves accent colors from GAME_ACCENTS correctly for all games', () => {
    const asteroidsColors = getGameAccentColors('asteroids');
    expect(asteroidsColors.primary.toLowerCase()).toBe('#f97316');
    expect(asteroidsColors.secondary.toLowerCase()).toBe('#ffffff');
    expect(asteroidsColors.accent.toLowerCase()).toBe('#ef4444');

    const spaceInvadersColors = getGameAccentColors('space-invaders');
    expect(spaceInvadersColors.primary.toLowerCase()).toBe('#00ff41');

    const flappyBirdColors = getGameAccentColors('flappy-bird');
    expect(flappyBirdColors.primary.toLowerCase()).toBe('#ff006e');

    const pongColors = getGameAccentColors('pong');
    expect(pongColors.primary.toLowerCase()).toBe('#ffffff');
  });
});
