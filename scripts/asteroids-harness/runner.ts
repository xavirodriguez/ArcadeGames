import { AsteroidsGame } from "../../src/games/asteroids/AsteroidsGame";
import type { RunConfig, RunMetrics } from "./types";
import { buildObservation } from "./observation";
import { createBuyPolicy, applyMagnetPolicy, tryPurchase, getMineralOnlyUpgrades } from "./policies";
import { ROGUELITE_UPGRADES } from "../../src/games/asteroids/economy/UpgradeCatalog";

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

  for (let tick = 0; tick < maxTicks; tick++) {
    if (game.isGameOver()) break;

    // Find player entity
    const playerEntities = world.query("LocalPlayer");
    if (playerEntities.length === 0) break;
    const currentPlayerEntity = playerEntities[0];

    // Build observation
    const obs = buildObservation(world, game);

    // Apply magnet policy
    applyMagnetPolicy(config.magnetPolicy, obs, world, currentPlayerEntity);

    // Get bot input (includes reaction delay)
    const botInput = config.bot(obs);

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

    // Sample minerals every 5 simulated seconds (300 ticks)
    if (tick % 300 === 0 && tick > 0) {
      const inv = world.getComponent(currentPlayerEntity, "PlayerInventory") as { minerals: number } | undefined;
      const minerals = inv?.minerals ?? 0;
      metrics.mineralSamples.push({ tSec: tick / 60, minerals });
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
  if (world.tick >= maxTicks) timedOut = true;

  // Final mineral sample
  if (metrics.mineralSamples.length === 0 || metrics.mineralSamples[metrics.mineralSamples.length - 1].tSec !== durationSec) {
    const playerEntities = world.query("LocalPlayer");
    let finalMinerals = metrics.lastMinerals;
    if (playerEntities.length > 0) {
      const inv = world.getComponent(playerEntities[0], "PlayerInventory") as { minerals: number } | undefined;
      if (inv) finalMinerals = inv.minerals;
    }
    metrics.mineralSamples.push({ tSec: durationSec, minerals: finalMinerals });
  }

  const gameState = game.getGameState();
  const wallClockMs = Math.round(performance.now() - wallClockStart);

  // Cleanup
  game.destroy();

  return {
    seed: config.seed,
    bot: config.bot.name ?? "custom",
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
    structuralZeros: {
      missions: ["rey_del_caos", "cazador", "velocista", "sobreviviente", "artillero", "esquivador", "recolector", "perfeccionista", "hyperspace_abuser", "pacifista", "combo_master"],
      ufosKilled: true,
      componentsCollectedTotal: true,
    },
    wallClockMs,
  };
}