import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import express from "express";
import { createServer } from "http";
import { AsteroidsRoom } from "./AsteroidsRoom";
import { PongRoom } from "./PongRoom";
import { SpaceInvadersRoom } from "./SpaceInvadersRoom";
import { GeometryWarsRoom } from "./GeometryWarsRoom";

const port = Number(process.env.PORT || 2567);
const app = express();

app.use(express.json({ limit: "64kb" }));

const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

if (allowedOrigins.length > 0) {
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.includes(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
    }
    if (req.method === "OPTIONS") {
      res.sendStatus(204);
      return;
    }
    next();
  });
}

const gameServer = new Server({
  transport: new WebSocketTransport({
    server: createServer(app)
  })
});

gameServer.define("asteroids", AsteroidsRoom);
gameServer.define("pong", PongRoom);
gameServer.define("spaceinvaders", SpaceInvadersRoom);
gameServer.define("geometrywars", GeometryWarsRoom);

gameServer.listen(port);
console.log(`Listening on ws://localhost:${port}`);
