import { ComboComponent } from "@tiny-aster/core";
import { MissionDefinition } from "../shared/missions/MissionTypes";
import { createComboMultiplierMissionOnUpdate } from "../shared/missions/MissionHelpers";
import { GameStateComponent } from "./types/AsteroidTypes";
import { AsteroidsComponentRegistry } from "./types/AsteroidRegistry";

/**
 * Loose payload shape of the destruction/collection events consumed by the
 * Asteroids missions (asteroid:destroyed, combat:death, loot:collected, ...).
 */
interface AsteroidsMissionPayload {
  type?: string;
  entityType?: string;
  category?: string;
  size?: string;
  asteroidSize?: string;
  isUfo?: boolean;
  x?: number;
  y?: number;
  entity?: number;
}

/** Narrows an unknown event payload into the loose mission payload shape. */
function asMissionPayload(payload: unknown): AsteroidsMissionPayload | undefined {
  return typeof payload === "object" && payload !== null ? (payload as AsteroidsMissionPayload) : undefined;
}

/**
 * Registry of the 12 Asteroids minimissions.
 * @public
 */
export const ASTEROIDS_MINI_MISSIONS: MissionDefinition<AsteroidsComponentRegistry>[] = [
  {
    id: "rey_del_caos",
    titleKey: "missions.rey_del_caos.title",
    descriptionKey: "missions.rey_del_caos.description",
    title: "Rey del Caos",
    description: "Genera una nube de escombros al destruir un asteroide grande y permanece dentro de su radio durante 5 segundos.",
    conditionType: "continuous_time",
    targetTime: 5,
    eventKeys: ["asteroid:destroyed", "combat:death"],
    reward: { scoreBonus: 500, mutatorId: "hyper_drift" },
    onInit: (_world, state) => {
      state.customData = { cloudX: 0, cloudY: 0, cloudActive: false, stayTimer: 0 };
    },
    onEvent: (world, state, _eventName, payload) => {
      const p = asMissionPayload(payload);
      if (!state.customData.cloudActive && p && (p.size === "large" || p.asteroidSize === "large")) {
        let x = p.x;
        let y = p.y;
        if (x === undefined && p.entity !== undefined) {
          const t = world.getComponent(p.entity, "Transform");
          if (t) {
            x = t.x;
            y = t.y;
          }
        }
        if (x !== undefined && y !== undefined) {
          state.customData.cloudX = x;
          state.customData.cloudY = y;
          state.customData.cloudActive = true;
          state.customData.stayTimer = 0;
        }
      }
    },
    onUpdate: (world, state, deltaTime) => {
      const cd = state.customData as { cloudX: number; cloudY: number; cloudActive: boolean; stayTimer: number };
      if (!cd.cloudActive) return;

      const ships = world.query("Ship", "Transform");
      if (ships.length === 0) return;

      const shipTransform = world.getComponent(ships[0], "Transform");
      if (!shipTransform) return;

      const dx = shipTransform.x - cd.cloudX;
      const dy = shipTransform.y - cd.cloudY;
      const dist = Math.hypot(dx, dy);

      if (dist <= 150) {
        cd.stayTimer += deltaTime;
        state.currentCount = Math.min(5, Math.floor(cd.stayTimer));
        if (cd.stayTimer >= 5) {
          state.completed = true;
        }
      } else {
        cd.stayTimer = 0;
        state.currentCount = 0;
      }
    }
  },
  {
    id: "supervivencia_extrema",
    titleKey: "missions.supervivencia_extrema.title",
    descriptionKey: "missions.supervivencia_extrema.description",
    title: "Supervivencia Extrema",
    description: "Llega a 1 vida y sobrevive durante 15 segundos sin morir.",
    conditionType: "continuous_time",
    targetTime: 15,
    reward: { scoreBonus: 1000, mutatorId: "speed_run" },
    onInit: (_world, state) => {
      state.customData = { surviveTimer: 0 };
    },
    onUpdate: (world, state, deltaTime) => {
      const gs = world.getSingleton("GameState") as GameStateComponent | undefined;
      if (!gs) return;

      const cd = state.customData as { surviveTimer: number };
      if (gs.lives === 1) {
        cd.surviveTimer += deltaTime;
        state.currentCount = Math.min(15, Math.floor(cd.surviveTimer));
        state.currentTimer = Math.max(0, 15 - cd.surviveTimer);
        if (cd.surviveTimer >= 15) {
          state.completed = true;
        }
      } else if (gs.lives === 0) {
        state.failed = true;
      }
    }
  },
  {
    id: "caza_cercana",
    titleKey: "missions.caza_cercana.title",
    descriptionKey: "missions.caza_cercana.description",
    title: "Caza Cercana",
    description: "Destruye un asteroide grande a menos de 100px de distancia de tu nave.",
    conditionType: "event_count",
    targetCount: 1,
    eventKeys: ["asteroid:destroyed", "combat:death"],
    reward: { scoreBonus: 600 },
    onEvent: (world, state, _eventName, payload) => {
      const p = asMissionPayload(payload);
      if (!p) return;
      const isLarge = p.size === "large" || p.asteroidSize === "large";
      if (!isLarge) return;

      const ships = world.query("Ship", "Transform");
      if (ships.length === 0) return;
      const shipTransform = world.getComponent(ships[0], "Transform");
      if (!shipTransform) return;

      let astX = p.x;
      let astY = p.y;
      if ((astX === undefined || astY === undefined) && p.entity !== undefined) {
        const t = world.getComponent(p.entity, "Transform");
        if (t) {
          astX = t.x;
          astY = t.y;
        }
      }

      if (astX !== undefined && astY !== undefined) {
        const dist = Math.hypot(shipTransform.x - astX, shipTransform.y - astY);
        if (dist <= 100) {
          state.currentCount = 1;
          state.completed = true;
        }
      }
    }
  },
  {
    id: "contra_el_reloj",
    titleKey: "missions.contra_el_reloj.title",
    descriptionKey: "missions.contra_el_reloj.description",
    title: "Contra el Reloj",
    description: "Destruye 6 asteroides en menos de 20 segundos.",
    conditionType: "event_count",
    targetCount: 6,
    targetTime: 20,
    eventKeys: ["asteroid:destroyed", "combat:death"],
    reward: { scoreBonus: 750, mutatorId: "speed_run" },
    onInit: (_world, state) => {
      state.customData = { remainingTimer: 20 };
      state.targetTimer = 20;
      state.currentTimer = 20;
    },
    onEvent: (_world, state, _eventName, payload) => {
      const p = asMissionPayload(payload);
      if (p && (p.type === "Asteroid" || p.asteroidSize || p.size)) {
        state.currentCount++;
        if (state.currentCount >= 6) {
          state.completed = true;
        }
      }
    },
    onUpdate: (_world, state, deltaTime) => {
      const cd = state.customData as { remainingTimer: number };
      cd.remainingTimer -= deltaTime;
      state.currentTimer = Math.max(0, cd.remainingTimer);
      if (cd.remainingTimer <= 0 && !state.completed) {
        state.failed = true;
      }
    }
  },
  {
    id: "maestro_multiplicador",
    titleKey: "missions.maestro_multiplicador.title",
    descriptionKey: "missions.maestro_multiplicador.description",
    title: "Maestro del Multiplicador",
    description: "Alcanza un multiplicador de combo de x5 sin reiniciar el combo.",
    conditionType: "state_threshold",
    targetCount: 5,
    reward: { scoreBonus: 800, achievementId: "combo_king" },
    onUpdate: createComboMultiplierMissionOnUpdate(5)
  },
  {
    id: "precision_bajo_presion",
    titleKey: "missions.precision_bajo_presion.title",
    descriptionKey: "missions.precision_bajo_presion.description",
    title: "Precisión Bajo Presión",
    description: "Mantén un multiplicador >= x3 durante 8 segundos consecutivos.",
    conditionType: "continuous_time",
    targetTime: 8,
    reward: { scoreBonus: 900 },
    onInit: (_world, state) => {
      state.customData = { holdTimer: 0 };
    },
    onUpdate: (world, state, deltaTime) => {
      const cd = state.customData as { holdTimer: number };
      const combos = world.query("Combo");
      if (combos.length > 0) {
        const c = world.getComponent(combos[0], "Combo") as ComboComponent | undefined;
        if (c && c.multiplier >= 3) {
          cd.holdTimer += deltaTime;
          state.currentCount = Math.min(8, Math.floor(cd.holdTimer));
          if (cd.holdTimer >= 8) {
            state.completed = true;
          }
        } else {
          cd.holdTimer = 0;
          state.currentCount = 0;
        }
      }
    }
  },
  {
    id: "cazador_nucleos",
    titleKey: "missions.cazador_nucleos.title",
    descriptionKey: "missions.cazador_nucleos.description",
    title: "Cazador de Núcleos",
    description: "Destruye 5 asteroides y recolecta 2 power-ups.",
    conditionType: "composite",
    targetCount: 7,
    eventKeys: ["asteroid:destroyed", "combat:death", "loot:collected", "powerup:collected"],
    reward: { scoreBonus: 850 },
    onInit: (_world, state) => {
      state.customData = { asteroids: 0, powerups: 0 };
    },
    onEvent: (_world, state, eventName, payload) => {
      const p = asMissionPayload(payload);
      const cd = state.customData as { asteroids: number; powerups: number };
      if (eventName === "asteroid:destroyed" || (eventName === "combat:death" && (p?.type === "Asteroid" || p?.size))) {
        cd.asteroids++;
      } else if (eventName === "loot:collected" || eventName === "powerup:collected") {
        cd.powerups++;
      }
      state.currentCount = Math.min(5, cd.asteroids) + Math.min(2, cd.powerups);
      if (cd.asteroids >= 5 && cd.powerups >= 2) {
        state.completed = true;
      }
    }
  },
  {
    id: "nave_fantasma",
    titleKey: "missions.nave_fantasma.title",
    descriptionKey: "missions.nave_fantasma.description",
    title: "Nave Fantasma",
    description: "Sobrevive 15 segundos sin disparar una sola bala.",
    conditionType: "continuous_time",
    targetTime: 15,
    eventKeys: ["bullet:spawned"],
    reward: { scoreBonus: 700, mutatorId: "ghost_ball" },
    onInit: (_world, state) => {
      state.customData = { ghostTimer: 0 };
    },
    onEvent: (_world, state) => {
      state.customData.ghostTimer = 0;
      state.currentCount = 0;
    },
    onUpdate: (_world, state, deltaTime) => {
      const cd = state.customData as { ghostTimer: number };
      cd.ghostTimer += deltaTime;
      state.currentCount = Math.min(15, Math.floor(cd.ghostTimer));
      if (cd.ghostTimer >= 15) {
        state.completed = true;
      }
    }
  },
  {
    id: "bailarin_espacial",
    titleKey: "missions.bailarin_espacial.title",
    descriptionKey: "missions.bailarin_espacial.description",
    title: "Bailarín Espacial",
    description: "Usa el salto al hiperspacio 3 veces sin morir.",
    conditionType: "event_count",
    targetCount: 3,
    eventKeys: ["hyperspace:used", "ship:destroyed"],
    reward: { scoreBonus: 650 },
    onEvent: (_world, state, eventName) => {
      if (eventName === "hyperspace:used") {
        state.currentCount++;
        if (state.currentCount >= 3) {
          state.completed = true;
        }
      } else if (eventName === "ship:destroyed") {
        state.failed = true;
      }
    }
  },
  {
    id: "doble_amenaza",
    titleKey: "missions.doble_amenaza.title",
    descriptionKey: "missions.doble_amenaza.description",
    title: "Doble Amenaza",
    description: "Destruye un UFO y un asteroide grande en menos de 10s (or 2 asteroides grandes si no hay UFO).",
    conditionType: "composite",
    targetCount: 2,
    eventKeys: ["asteroid:destroyed", "combat:death"],
    reward: { scoreBonus: 1000 },
    onInit: (_world, state) => {
      state.customData = { ufoKilled: false, largeAsteroids: 0, timer: 10 };
      state.targetTimer = 10;
      state.currentTimer = 10;
    },
    onEvent: (_world, state, _eventName, payload) => {
      const p = asMissionPayload(payload);
      if (!p) return;
      const cd = state.customData as { ufoKilled: boolean; largeAsteroids: number; timer: number };
      if (p.type === "Ufo" || p.entityType === "Ufo" || p.category === "Ufo" || p.isUfo) {
        cd.ufoKilled = true;
      }
      if (p.size === "large" || p.asteroidSize === "large") {
        cd.largeAsteroids++;
      }
      const count = (cd.ufoKilled ? 1 : 0) + Math.min(1, cd.largeAsteroids);
      state.currentCount = Math.max(count, Math.min(2, cd.largeAsteroids));
      if ((cd.ufoKilled && cd.largeAsteroids >= 1) || cd.largeAsteroids >= 2) {
        state.completed = true;
      }
    },
    onUpdate: (_world, state, deltaTime) => {
      const cd = state.customData as { timer: number };
      cd.timer -= deltaTime;
      state.currentTimer = Math.max(0, cd.timer);
      if (cd.timer <= 0 && !state.completed) {
        state.failed = true;
      }
    }
  },
  {
    id: "escudo_perfecto",
    titleKey: "missions.escudo_perfecto.title",
    descriptionKey: "missions.escudo_perfecto.description",
    title: "Escudo Perfecto",
    description: "Sobrevive la duración completa de un escudo de invulnerabilidad mientras absorbes un impacto.",
    conditionType: "composite",
    targetCount: 1,
    eventKeys: ["combat:death", "ship:hit"],
    reward: { scoreBonus: 800 },
    onInit: (_world, state) => {
      state.customData = { shieldTimer: 0, hitAbsorbed: false };
    },
    onEvent: (_world, state, eventName) => {
      if (eventName === "ship:hit") {
        state.customData.hitAbsorbed = true;
      }
    },
    onUpdate: (world, state, deltaTime) => {
      const cd = state.customData as { shieldTimer: number; hitAbsorbed: boolean };
      const ships = world.query("Ship", "Invulnerable");
      if (ships.length > 0) {
        cd.shieldTimer += deltaTime;
        state.currentCount = Math.min(1, cd.shieldTimer / 5.0);
        if (cd.shieldTimer >= 4.5 && cd.hitAbsorbed) {
          state.completed = true;
        }
      }
    }
  },
  {
    id: "escudo_ofensivo",
    titleKey: "missions.escudo_ofensivo.title",
    descriptionKey: "missions.escudo_ofensivo.description",
    title: "Escudo Ofensivo",
    description: "Destruye 3 asteroides mientras tienes el escudo de invulnerabilidad activo.",
    conditionType: "event_count",
    targetCount: 3,
    eventKeys: ["asteroid:destroyed", "combat:death"],
    reward: { scoreBonus: 850 },
    onEvent: (world, state, _eventName, payload) => {
      const p = asMissionPayload(payload);
      if (p && (p.type === "Asteroid" || p.asteroidSize || p.size)) {
        const ships = world.query("Ship", "Invulnerable");
        if (ships.length > 0) {
          state.currentCount++;
          if (state.currentCount >= 3) {
            state.completed = true;
          }
        }
      }
    }
  }
];

/**
 * Record map of missions for lookup by ID.
 * @public
 */
export const ASTEROIDS_MISSIONS: Record<string, MissionDefinition<AsteroidsComponentRegistry>> = ASTEROIDS_MINI_MISSIONS.reduce(
  (acc, mission) => {
    acc[mission.id] = mission;
    return acc;
  },
  {} as Record<string, MissionDefinition<AsteroidsComponentRegistry>>
);

/**
 * Ordered list of mission definitions.
 * @public
 */
export const ALL_ASTEROIDS_MISSIONS: MissionDefinition<AsteroidsComponentRegistry>[] = ASTEROIDS_MINI_MISSIONS;
