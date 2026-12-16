import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import express from "express";
import { createServer } from "http";
import { AsteroidsRoom } from "./AsteroidsRoom";
import { FlappyBirdRoom } from "./FlappyBirdRoom";
import { PongRoom } from "./PongRoom";
import { SpaceInvadersRoom } from "./SpaceInvadersRoom";
import { GeometryWarsRoom } from "./GeometryWarsRoom";

const port = Number(process.env.PORT || 2567);
const app = express();

app.use(express.json());

const gameServer = new Server({
  transport: new WebSocketTransport({
    server: createServer(app)
  })
});

gameServer.define("asteroids", AsteroidsRoom);
gameServer.define("flappybird", FlappyBirdRoom);
gameServer.define("pong", PongRoom);
gameServer.define("spaceinvaders", SpaceInvadersRoom);
gameServer.define("geometrywars", GeometryWarsRoom);

gameServer.listen(port);
console.log(`Listening on ws://localhost:${port}`);
