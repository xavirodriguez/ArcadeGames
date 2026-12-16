import { AsteroidsGame } from "../AsteroidsGame";
import { AsteroidPool, BulletPool, ParticlePool } from "../EntityPool";

function requirePool<T extends { readonly size: number }>(game: AsteroidsGame, name: string): T {
  const pool = game.getWorld().getResource<T>(name);
  if (pool === undefined) {
    throw new Error(`AsteroidsGame did not register pool resource "${name}" on its world.`);
  }
  return pool;
}

describe("AsteroidsGame restart() pool teardown (characterization)", () => {
  test("tras restart(), los tres pools reciben clear() una vez y se reutilizan las mismas instancias", async () => {
    const game = new AsteroidsGame({ headless: true });
    await game.init();

    try {
      const bulletPool = requirePool<BulletPool>(game, "BulletPool");
      const particlePool = requirePool<ParticlePool>(game, "ParticlePool");
      const asteroidPool = requirePool<AsteroidPool>(game, "AsteroidPool");

      const bulletClear = jest.spyOn(bulletPool, "clear");
      const particleClear = jest.spyOn(particlePool, "clear");
      const asteroidClear = jest.spyOn(asteroidPool, "clear");

      await game.restart();

      // Estado observable actual (pre-refactor): restart() pasa por destroy(),
      // que limpia los pools una vez antes de re-inicializar.
      expect(bulletClear).toHaveBeenCalledTimes(1);
      expect(particleClear).toHaveBeenCalledTimes(1);
      expect(asteroidClear).toHaveBeenCalledTimes(1);

      // Las pools no se recrean: onRegisterSystems las reutiliza
      // (`if (!this.bulletPool) ...`), por lo que clear() es imprescindible
      // para no arrastrar instancias de entidades del mundo anterior.
      expect(requirePool(game, "BulletPool")).toBe(bulletPool);
      expect(requirePool(game, "ParticlePool")).toBe(particlePool);
      expect(requirePool(game, "AsteroidPool")).toBe(asteroidPool);
    } finally {
      game.destroy();
    }
  });

  test("ciclos repetidos restart -> restart y destroy() ejecutan clear() exactamente una vez por teardown", async () => {
    const game = new AsteroidsGame({ headless: true });
    await game.init();

    try {
      const bulletPool = requirePool<BulletPool>(game, "BulletPool");
      const particlePool = requirePool<ParticlePool>(game, "ParticlePool");
      const asteroidPool = requirePool<AsteroidPool>(game, "AsteroidPool");

      const bulletClear = jest.spyOn(bulletPool, "clear");
      const particleClear = jest.spyOn(particlePool, "clear");
      const asteroidClear = jest.spyOn(asteroidPool, "clear");

      await game.restart();
      await game.restart();

      expect(bulletClear).toHaveBeenCalledTimes(2);
      expect(particleClear).toHaveBeenCalledTimes(2);
      expect(asteroidClear).toHaveBeenCalledTimes(2);
      expect(requirePool(game, "BulletPool")).toBe(bulletPool);
      expect(requirePool(game, "ParticlePool")).toBe(particlePool);
      expect(requirePool(game, "AsteroidPool")).toBe(asteroidPool);

      game.destroy();

      expect(bulletClear).toHaveBeenCalledTimes(3);
      expect(particleClear).toHaveBeenCalledTimes(3);
      expect(asteroidClear).toHaveBeenCalledTimes(3);

      // destroy() es idempotente: un segundo teardown no limpia de nuevo.
      game.destroy();

      expect(bulletClear).toHaveBeenCalledTimes(3);
      expect(particleClear).toHaveBeenCalledTimes(3);
      expect(asteroidClear).toHaveBeenCalledTimes(3);
    } finally {
      game.destroy();
    }
  });
});
