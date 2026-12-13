import { HitAndRunGame } from "../HitAndRunGame";
import type { HitRunPresentationSession } from "../rendering/theme/HitRunPresentationSession";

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
});
