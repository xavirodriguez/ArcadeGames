import { registerGameRouteTests } from "./helpers/registerGameRouteTests";

registerGameRouteTests([
  { name: "CYOA", path: "/cyoa" },
  { name: "Blind Station", path: "/blindstation" },
  { name: "Out Run", path: "/outrun" },
  { name: "Racing", path: "/racing" },
  { name: "Centipede", path: "/centipede" },
  { name: "Vertical Shmup", path: "/vertical-shmup" },
]);
