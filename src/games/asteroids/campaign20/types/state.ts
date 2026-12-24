import type {
  AsteroidsCampaignCommonFields,
  SolarPhase,
} from './components';

export interface AsteroidsInputMap {
  left: boolean;
  right: boolean;
  thrust: boolean;
  brake: boolean;
  fire: boolean;
  shield: boolean;
  hyperspace: boolean;
}

export interface AsteroidsStateSnapshot extends AsteroidsCampaignCommonFields {
  combo: number;
  multiplier: number;
  shieldEnergy: number;
  shieldMax: number;
  shieldActive: boolean;
  hyperspaceCooldown: number;
  asteroidsRemaining: number;
  enemiesRemaining: number;
  interactablesRemaining: number;
  asteroidsDestroyed: number;
  saucersDestroyed: number;
  enemiesDestroyed: number;
  shardsCollected: number;
  lastStars: number;
  solarPhase: SolarPhase;
  elapsedTime: number;
  tick: number;
  entityCount: number;
  isVictory: boolean;
  isGameOver: boolean;
}
