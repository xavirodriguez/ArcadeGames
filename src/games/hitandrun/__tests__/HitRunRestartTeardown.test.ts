import { HitAndRunGame } from "../HitAndRunGame";
import {
  HIT_RUN_PRESENTATION_SESSION_RESOURCE,
  type HitRunPresentationSession
} from "../rendering/theme/HitRunPresentationSession";

function requireSession(game: HitAndRunGame): HitRunPresentationSession {
  const session = game.getPresentationSession();
  if (session === undefined) {
    throw new Error("HitAndRunGame did not create a presentation session during init().");
  }
  return session;
}

describe("HitAndRunGame restart() presentation session teardown (characterization)", () => {
  test("tras restart(), la presentationSession anterior queda disposed y se crea una nueva activa", async () => {
    const game = new HitAndRunGame({ seed: 12345 });
    await game.init();

    try {
      const firstSession = requireSession(game);
      expect(firstSession.disposed).toBe(false);

      await game.restart();

      // Estado observable actual (pre-refactor): restart() pasa por destroy(),
      // cuyo override dispone la session del mundo anterior y la desregistra.
      expect(firstSession.disposed).toBe(true);

      const secondSession = requireSession(game);
      expect(secondSession).not.toBe(firstSession);
      expect(secondSession.disposed).toBe(false);
    } finally {
      game.destroy();
    }
  });

  test("ciclos repetidos restart -> restart disponen cada session anterior y dejan una activa", async () => {
    const game = new HitAndRunGame({ seed: 12345 });
    await game.init();

    try {
      const firstSession = requireSession(game);

      await game.restart();
      const secondSession = requireSession(game);
      expect(firstSession.disposed).toBe(true);
      expect(secondSession).not.toBe(firstSession);
      expect(secondSession.disposed).toBe(false);
      expect(game.getWorld().getResource(HIT_RUN_PRESENTATION_SESSION_RESOURCE)).toBe(secondSession);

      await game.restart();
      const thirdSession = requireSession(game);
      expect(secondSession.disposed).toBe(true);
      expect(thirdSession).not.toBe(secondSession);
      expect(thirdSession.disposed).toBe(false);
      expect(game.getWorld().getResource(HIT_RUN_PRESENTATION_SESSION_RESOURCE)).toBe(thirdSession);
    } finally {
      game.destroy();
    }
  });

  test("destroy() dispone la presentationSession activa, la desregistra y es idempotente", async () => {
    const game = new HitAndRunGame({ seed: 12345 });
    await game.init();

    const session = requireSession(game);

    game.destroy();

    expect(session.disposed).toBe(true);
    expect(game.getPresentationSession()).toBeUndefined();
    expect(game.getWorld().getResource(HIT_RUN_PRESENTATION_SESSION_RESOURCE)).toBeUndefined();

    // Idempotent: a second destroy() neither throws nor resurrects a session.
    expect(() => game.destroy()).not.toThrow();
    expect(game.getPresentationSession()).toBeUndefined();
    expect(session.disposed).toBe(true);
  });
});
