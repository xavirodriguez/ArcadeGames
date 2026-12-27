// Barrel de la app para Geometry Wars (Fase 2.3): la simulación vive en
// `@arcadekernel/games`; aquí solo se expone la subclase cliente (con registro
// de presentación) bajo el mismo nombre histórico `GeometryWarsGame`, más
// los drawers de rendering que el barrel original exportaba.
export { GeometryWarsGameClient as GeometryWarsGame } from "./GeometryWarsGameClient";
export * from "@arcadekernel/games";
