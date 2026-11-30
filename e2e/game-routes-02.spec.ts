import { registerGameRouteTests } from "./helpers/registerGameRouteTests";

registerGameRouteTests([
  { name: "Arkanoid", path: "/arkanoid" },
  { name: "Geometry Wars", path: "/geometrywars" },
  { name: "Hit and Run", path: "/hitandrun" },
  { name: "Echo Runner", path: "/echorunner" },
  { name: "Platformer", path: "/platformer" },
  { name: "Frogger", path: "/frogger" },
]);
