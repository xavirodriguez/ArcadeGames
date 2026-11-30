import { registerGameRouteTests } from "./helpers/registerGameRouteTests";

registerGameRouteTests([
  { name: "Story Campaign", path: "/campaign" },
  { name: "Asteroids", path: "/asteroids" },
  { name: "Tower Defense", path: "/tower-defense" },
  { name: "Space Invaders", path: "/space-invaders" },
  { name: "Flappy Bird", path: "/flappybird" },
  { name: "Pong", path: "/pong" },
]);
