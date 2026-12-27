/**
 * Shim de compatibilidad (Fase 2.2). Los datos puros de color viven en
 * `@arcadekernel/gameplay-kit` (`packages/gameplay-kit/src/theme/colors.ts`)
 * para que la simulación de los juegos no dependa de la capa de tema de la app.
 */
export { colors, semanticColors, COLORS } from "@arcadekernel/gameplay-kit";
