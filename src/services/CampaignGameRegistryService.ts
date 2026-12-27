import { GameDefinitionRegistry } from "@arcadekernel/core";
import { EchoRunnerDefinition } from "../games/echorunner/EchoRunnerGame";
import { SpaceInvadersDefinition } from "@arcadekernel/games";
import { AsteroidsDefinition } from "@arcadekernel/games";
import { GeometryWarsDefinition } from "@arcadekernel/games";
import { PongDefinition } from "../games/pong/PongGame";
import { FlappyBirdDefinition } from "../games/flappybird/FlappyBirdGame";
import { PlatformerDefinition } from "../games/platformer/PlatformerGame";
import { FroggerDefinition } from "../games/frogger/FroggerGame";
import { RacingDefinition } from "../games/racing/RacingGame";
import { VerticalShmupDefinition } from "../games/vertical-shmup/VerticalShmupGame";
import { OutrunDefinition } from "../games/outrun/OutrunGame";

let isRegistered = false;

/**
 * Registers standard minigame factories into `GameDefinitionRegistry`.
 */
export function registerDefaultCampaignGames(): void {
  if (isRegistered) return;
  isRegistered = true;

  // GameDefinitionRegistry
  GameDefinitionRegistry.register("asteroids", AsteroidsDefinition);
  GameDefinitionRegistry.register("echorunner", EchoRunnerDefinition);
  GameDefinitionRegistry.register("space-invaders", SpaceInvadersDefinition);
  GameDefinitionRegistry.register("flappybird", FlappyBirdDefinition);
  GameDefinitionRegistry.register("pong", PongDefinition);
  GameDefinitionRegistry.register("geometrywars", GeometryWarsDefinition);
  GameDefinitionRegistry.register("platformer", PlatformerDefinition);
  GameDefinitionRegistry.register("frogger", FroggerDefinition);
  GameDefinitionRegistry.register("racing", RacingDefinition);
  GameDefinitionRegistry.register("vertical-shmup", VerticalShmupDefinition);
  GameDefinitionRegistry.register("outrun", OutrunDefinition);
}
