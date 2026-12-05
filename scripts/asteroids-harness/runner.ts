import type { World } from "@tiny-aster/core";
import { AsteroidsGame } from "../../src/games/asteroids/AsteroidsGame";
import type { AsteroidsComponentRegistry, AsteroidsEventRegistry } from "../../src/games/asteroids/types/AsteroidRegistry";
import type { DeathCause, Observation, RunConfig, RunMetrics } from "./types";
import { buildObservation, toroidalDelta } from "./observation";
import { createBuyPolicy, applyMagnetPolicy, tryPurchase, getMineralOnlyUpgrades } from "./policies";
import { ROGUELITE_UPGRADES } from "../../src/games/asteroids/economy/UpgradeCatalog";

const ASTEROID_DEATH_CAUSE: Record<"large" | "medium" | "small", DeathCause> = {
  large: "asteroid-large",
  medium: "asteroid-medium",
  small: "asteroid-small",
};

const SHIP_COLLISION_RADIUS = 15;
const UFO_COLLISION_RADIUS = 20;

/**
 * Reads the collision records left on the colliding asteroid/UFO for this tick.
 * Asteroid records persist after the ship entity is removed, so this also works on
 * the fatal hit.
 */
function deathCauseFromCollisionEvents(
  world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>,
  shipEntity: number
): DeathCause | null {
  const best: { cause: DeathCause | null; depth: number } = { cause: null, depth: -Infinity };

  const consider = (entity: number, cause: DeathCause | null): void => {
    if (cause === null) return;
    const events = world.getComponent(entity, "CollisionEvents");
    if (!events) return;
    const hit = events.collisions.find((collision) => collision.otherEntity === shipEntity);
    if (!hit) return;
    if (hit.depth > best.depth) {
      best.cause = cause;
      best.depth = hit.depth;
    }
  };

  for (const entity of world.query("Asteroid")) {
    const asteroid = world.getComponent(entity, "Asteroid");
    const size = asteroid?.size;
    if (size === "large" || size === "medium" || size === "small") {
      consider(entity, ASTEROID_DEATH_CAUSE[size]);
    }
  }
  for (const entity of world.query("Ufo")) {
    consider(entity, "ufo");
  }

  return best.cause;
}

/** Proximity fallback for ticks where collision records are unavailable. */
function deathCauseFromProximity(obs: Observation): DeathCause {
  if (!obs.ship) return "unknown";

  const worldWidth = obs.config.worldWidth ?? 800;
  const worldHeight = obs.config.worldHeight ?? 600;
  let best: { cause: DeathCause; penetration: number } | null = null;

  for (const asteroid of obs.asteroids) {
    const { dist } = toroidalDelta(
      obs.ship.x,
      obs.ship.y,
      asteroid.x,
      asteroid.y,
      worldWidth,
      worldHeight
    );
    const penetration = SHIP_COLLISION_RADIUS + asteroid.radius - dist;
    if (penetration > 0 && (best === null || penetration > best.penetration)) {
      best = { cause: ASTEROID_DEATH_CAUSE[asteroid.size], penetration };
    }
  }
  for (const ufo of obs.ufos) {
    const { dist } = toroidalDelta(
      obs.ship.x,
      obs.ship.y,
      ufo.x,
      ufo.y,
      worldWidth,
      worldHeight
    );
    const penetration = SHIP_COLLISION_RADIUS + UFO_COLLISION_RADIUS - dist;
    if (penetration > 0 && (best === null || penetration > best.penetration)) {
      best = { cause: "ufo", penetration };
    }
  }

  return best?.cause ?? "unknown";
}

/**
 * Runs a single simulation with the given config.
 * Returns RunMetrics.
 */
export async function runSimulation(config: RunConfig): Promise<RunMetrics> {
  const wallClockStart = performance.now();

  // Create and initialize game
  const game = new AsteroidsGame({
    headless: true,
    manualLoop: true,
    gameOptions: { seed: config.seed },
  });

  try {
    await game.init();
    const world = game.getWorld();

    // Seed renderRandom for deterministic hash (VFX still runs in headless)
    world.renderRandom.setSeed(config.seed ^ 0x9e3779b9);

    // Optional: reduce VFX overhead for performance (comment out for fidelity)
    // getVFXState(world).lowStimulationMode = true;

    // Metrics accumulators
    const metrics = {
      mineralsCollectedTotal: 0,
      mineralsSpentTotal: 0,
      componentsCollectedTotal: 0,
      upgradesBought: [] as Array<{ id: string; tSec: number }>,
      firstPurchaseSec: null as number | null,
      allAffordablePurchasesSec: null as number | null,
      missionsCompleted: [] as Array<{ id: string; tSec: number }>,
      ufosKilled: 0,
      hyperspaceUses: 0,
      mineralSamples: [] as Array<{ tSec: number; minerals: number }>,
      lastMinerals: 0,
      lastHyperspaceCooldown: 0,
      mineralOnlyUpgradeIds: new Set(getMineralOnlyUpgrades().map(u => u.id)),
      allMineralOnlyBought: false,
      deathCause: null as DeathCause | null,
      maxComboMultiplier: 1,
      waveTransitionTimesSec: [] as number[],
      shotsFired: 0,
      shotsHit: 0,
      killsBySize: { large: 0, medium: 0, small: 0 },
      liveAsteroidsSamples: [] as Array<{ tSec: number; count: number }>,
      shipDistanceTraveled: 0,
      lastShipX: null as number | null,
      lastShipY: null as number | null,
      lastShootInput: false,
    };

    // Subscribe to events
    const eventBus = world.getEventBus();
    eventBus.on("resource:collected", (e: unknown) => {
      const ev = e as { resourceType: "energy" | "minerals" | "components"; amount: number };
      if (ev.resourceType === "minerals") metrics.mineralsCollectedTotal += ev.amount;
      else if (ev.resourceType === "components") metrics.componentsCollectedTotal += ev.amount;
    });

    eventBus.on("mission:completed", (e: unknown) => {
      const ev = e as { missionId: string; reward?: { scoreBonus?: number; mutatorId?: string } };
      const tSec = world.tick / 60;
      metrics.missionsCompleted.push({ id: ev.missionId, tSec });
    });

    eventBus.on("ufo:destroyed", () => {
      metrics.ufosKilled++;
    });

    eventBus.on("asteroid:destroyed", (e: unknown) => {
      const ev = e as { size?: "large" | "medium" | "small" };
      metrics.shotsHit++;
      if (ev.size === "large") metrics.killsBySize.large++;
      else if (ev.size === "medium") metrics.killsBySize.medium++;
      else if (ev.size === "small") metrics.killsBySize.small++;
    });

    // Wait for player entity to exist
    let playerEntity: number | null = null;
    for (let i = 0; i < 10 && playerEntity === null; i++) {
      const entities = world.query("LocalPlayer");
      if (entities.length > 0) playerEntity = entities[0];
      else world.update(1 / 60);
    }

    const buyPolicy = createBuyPolicy(config.buyPolicy);

    // Main simulation loop
    const maxTicks = config.maxSimSeconds * 60;
    let timedOut = false;
    let reachedIterationCap = true;

    for (let tick = 0; tick < maxTicks; tick++) {
      if (game.isGameOver()) {
        reachedIterationCap = false;
        break;
      }

      // Find player entity
      const playerEntities = world.query("LocalPlayer");
      if (playerEntities.length === 0) {
        reachedIterationCap = false;
        break;
      }
      const currentPlayerEntity = playerEntities[0];

      const stateBefore = world.getSingleton("GameState");
      const livesBefore = stateBefore?.lives ?? 0;
      const levelBefore = stateBefore?.level ?? 1;

      // Build observation
      const obs = buildObservation(world, game);

      // Apply magnet policy
      applyMagnetPolicy(config.magnetPolicy, obs, world, currentPlayerEntity);

      // Get bot input (includes reaction delay)
      const botInput = config.bot(obs);

      // Track shots fired via shoot input edges
      if (botInput.shoot && !metrics.lastShootInput) {
        metrics.shotsFired++;
      }
      metrics.lastShootInput = botInput.shoot;

      // Track ship distance traveled (toroidal-aware)
      if (obs.ship) {
        const w = obs.config.worldWidth ?? 800;
        const h = obs.config.worldHeight ?? 600;
        if (metrics.lastShipX !== null && metrics.lastShipY !== null) {
          const { dx, dy } = toroidalDelta(metrics.lastShipX, metrics.lastShipY, obs.ship.x, obs.ship.y, w, h);
          metrics.shipDistanceTraveled += Math.sqrt(dx * dx + dy * dy);
        }
        metrics.lastShipX = obs.ship.x;
        metrics.lastShipY = obs.ship.y;
      }

      // Inject input - convert BotInput to the format expected by setInputState
      game.setInputState({
        rotateLeft: botInput.rotateLeft,
        rotateRight: botInput.rotateRight,
        thrust: botInput.thrust,
        shoot: botInput.shoot,
        hyperspace: botInput.hyperspace,
      });

      // Track hyperspace usage via cooldown flank
      const shipComp = world.getComponent(currentPlayerEntity, "Ship") as { hyperspaceCooldownRemaining?: number } | undefined;
      const currentHyperspaceCd = shipComp?.hyperspaceCooldownRemaining ?? 0;
      if (metrics.lastHyperspaceCooldown <= 0 && currentHyperspaceCd > 0) {
        metrics.hyperspaceUses++;
      }
      metrics.lastHyperspaceCooldown = currentHyperspaceCd;

      // Step simulation
      world.update(1 / 60);

      const stateAfter = world.getSingleton("GameState");
      if (stateAfter) {
        if (stateAfter.lives < livesBefore) {
          const cause = deathCauseFromCollisionEvents(world, currentPlayerEntity)
            ?? deathCauseFromProximity(obs);
          if (stateAfter.isGameOver) {
            metrics.deathCause = cause;
          }
        }
        if (stateAfter.level > levelBefore) {
          metrics.waveTransitionTimesSec.push(world.tick / 60);
        }
      }

      const comboEntities = world.query("Combo");
      if (comboEntities.length > 0) {
        const combo = world.getComponent(comboEntities[0], "Combo");
        if (combo && combo.multiplier > metrics.maxComboMultiplier) {
          metrics.maxComboMultiplier = combo.multiplier;
        }
      }

      // Sample minerals and live asteroid count every 5 simulated seconds (300 ticks)
      if (tick % 300 === 0 && tick > 0) {
        const inv = world.getComponent(currentPlayerEntity, "PlayerInventory") as { minerals: number } | undefined;
        const minerals = inv?.minerals ?? 0;
        metrics.mineralSamples.push({ tSec: tick / 60, minerals });
        metrics.liveAsteroidsSamples.push({ tSec: tick / 60, count: world.query("Asteroid").length });
      }

      // Purchase logic: once per simulated second (60 ticks)
      if (tick % 60 === 0 && tick > 0) {
        const upgradeId = buyPolicy(obs, world, currentPlayerEntity);
        if (upgradeId) {
          const tSec = tick / 60;
          const costMinerals = ROGUELITE_UPGRADES[upgradeId]?.cost.minerals ?? 0;
          const success = tryPurchase(world, currentPlayerEntity, upgradeId);
          if (success) {
            metrics.upgradesBought.push({ id: upgradeId, tSec });
            metrics.mineralsSpentTotal += costMinerals;
            if (metrics.firstPurchaseSec === null) {
              metrics.firstPurchaseSec = tSec;
            }
            // Check if all mineral-only upgrades are now bought
            const inventory = world.getComponent(currentPlayerEntity, "PlayerInventory") as { activeUpgrades: string[] } | undefined;
            if (inventory && !metrics.allMineralOnlyBought) {
              const allBought = Array.from(metrics.mineralOnlyUpgradeIds).every(id => inventory.activeUpgrades.includes(id));
              if (allBought) {
                metrics.allMineralOnlyBought = true;
                metrics.allAffordablePurchasesSec = tSec;
              }
            }
          }
        }
      }

      // Track last known minerals for end metric
      const inv = world.getComponent(currentPlayerEntity, "PlayerInventory") as { minerals: number } | undefined;
      if (inv) metrics.lastMinerals = inv.minerals;
    }

    const durationSec = world.tick / 60;
    // Hit-stop skips simulation ticks, so the loop can exhaust its iteration budget
    // before world.tick reaches maxTicks. Both conditions mean the run hit the cap.
    if (reachedIterationCap || world.tick >= maxTicks) timedOut = true;

    // Final mineral sample
    if (metrics.mineralSamples.length === 0 || metrics.mineralSamples[metrics.mineralSamples.length - 1].tSec !== durationSec) {
      const playerEntities = world.query("LocalPlayer");
      let finalMinerals = metrics.lastMinerals;
      if (playerEntities.length > 0) {
        const inv = world.getComponent(playerEntities[0], "PlayerInventory") as { minerals: number } | undefined;
        if (inv) finalMinerals = inv.minerals;
      }
      metrics.mineralSamples.push({ tSec: durationSec, minerals: finalMinerals });
      metrics.liveAsteroidsSamples.push({ tSec: durationSec, count: world.query("Asteroid").length });
    }

    const timeBetweenWavesSec: number[] = [];
    for (let i = 1; i < metrics.waveTransitionTimesSec.length; i++) {
      timeBetweenWavesSec.push(metrics.waveTransitionTimesSec[i] - metrics.waveTransitionTimesSec[i - 1]);
    }

    const survivalAfterFirstPurchaseSec = metrics.firstPurchaseSec !== null
      ? Math.max(0, durationSec - metrics.firstPurchaseSec)
      : null;

    const gameState = game.getGameState();
    const wallClockMs = Math.round(performance.now() - wallClockStart);

    return {
      seed: config.seed,
      bot: config.botName,
      buyPolicy: config.buyPolicy,
      magnetPolicy: config.magnetPolicy,
      durationSec,
      waveReached: gameState.level,
      score: gameState.score,
      timedOut,
      mineralsCollectedTotal: metrics.mineralsCollectedTotal,
      mineralsSpentTotal: metrics.mineralsSpentTotal,
      mineralsUnspentAtEnd: metrics.lastMinerals,
      componentsCollectedTotal: metrics.componentsCollectedTotal,
      upgradesBought: metrics.upgradesBought,
      firstPurchaseSec: metrics.firstPurchaseSec,
      firstPurchaseFrac: metrics.firstPurchaseSec !== null && durationSec > 0
        ? metrics.firstPurchaseSec / durationSec
        : null,
      allAffordablePurchasesSec: metrics.allAffordablePurchasesSec,
      missionsCompleted: metrics.missionsCompleted,
      ufosKilled: metrics.ufosKilled,
      hyperspaceUses: metrics.hyperspaceUses,
      mineralSamples: metrics.mineralSamples,
      deathCause: metrics.deathCause,
      maxComboMultiplier: metrics.maxComboMultiplier,
      shotsFired: metrics.shotsFired,
      shotsHit: metrics.shotsHit,
      killsBySize: metrics.killsBySize,
      liveAsteroidsSamples: metrics.liveAsteroidsSamples,
      shipDistanceTraveled: metrics.shipDistanceTraveled,
      timeBetweenWavesSec,
      survivalAfterFirstPurchaseSec,
      structuralZeros: {
        missions: ["rey_del_caos", "cazador", "velocista", "sobreviviente", "artillero", "esquivador", "recolector", "perfeccionista", "hyperspace_abuser", "pacifista", "combo_master"],
        ufosKilled: true,
        componentsCollectedTotal: true,
      },
      wallClockMs,
    };
  } finally {
    game.destroy();
  }
}