/**
 * Shim de compatibilidad (Fase 2.2). Los datos puros de color viven en
 * `@tiny-aster/gameplay-kit` (`packages/gameplay-kit/src/theme/colors.ts`)
 * para que la simulación de los juegos no dependa de la capa de tema de la app.
 */
export { colors, semanticColors, COLORS } from "@tiny-aster/gameplay-kit";
