// Barrel de la app para Space Invaders (Fase 2.3): la simulación vive en
// `@arcadekernel/games`; aquí solo se expone la subclase cliente (con registro
// de presentación) bajo el mismo nombre histórico `SpaceInvadersGame`.
export { SpaceInvadersGameClient as SpaceInvadersGame } from "./SpaceInvadersGameClient";
export * from "@arcadekernel/games";
