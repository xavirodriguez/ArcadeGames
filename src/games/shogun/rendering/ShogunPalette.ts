/**
 * Color palettes for Senda del Samurái (Shogun) biomes.
 * Allowlisted in `scripts/color-literals-ratchet.mjs`.
 */

export interface ShogunBiomePalette {
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  mountainFar: string;
  mountainMid: string;
  mountainNear: string;
  grassLight: string;
  grassDark: string;
  roadLight: string;
  roadDark: string;
  rumbleLight: string;
  rumbleDark: string;
  accent: string;
  fogColor: string;
  sunColor: string;
  rimLight: string;
  inkColor: string;
}

export const SHOGUN_BIOME_PALETTES: Record<
  "forest" | "river" | "cliff" | "mountain",
  ShogunBiomePalette
> = {
  forest: {
    skyTop: "#3E484A",
    skyMid: "#7C8684",
    skyHorizon: "#CFD4CB",
    mountainFar: "#9AA49F",
    mountainMid: "#68736C",
    mountainNear: "#404A42",
    grassLight: "#586752",
    grassDark: "#4B5946",
    roadLight: "#9A9B90",
    roadDark: "#828479",
    rumbleLight: "#5C5B53",
    rumbleDark: "#B3B0A0",
    accent: "#A8261E",
    fogColor: "#C9CEC4",
    sunColor: "rgba(235, 230, 212, 0.2)",
    rimLight: "rgba(218, 228, 224, 0.35)",
    inkColor: "#1E1C18",
  },
  river: {
    skyTop: "#E5DCC8",
    skyMid: "#D8CDB5",
    skyHorizon: "#C5CECB",
    mountainFar: "#8D9CA1",
    mountainMid: "#61747B",
    mountainNear: "#3D5056",
    grassLight: "#52737D",
    grassDark: "#44636D",
    roadLight: "#D3C9B3",
    roadDark: "#BCB29A",
    rumbleLight: "#52463A",
    rumbleDark: "#89745B",
    accent: "#B5382A",
    fogColor: "#C7CECA",
    sunColor: "rgba(181, 62, 46, 0.72)",
    rimLight: "rgba(238, 216, 184, 0.38)",
    inkColor: "#211E19",
  },
  cliff: {
    skyTop: "#23272B",
    skyMid: "#4A5156",
    skyHorizon: "#9FA6A2",
    mountainFar: "#7E8686",
    mountainMid: "#515859",
    mountainNear: "#303638",
    grassLight: "#6F8284",
    grassDark: "#596C6E",
    roadLight: "#A8A292",
    roadDark: "#8E8878",
    rumbleLight: "#3B3731",
    rumbleDark: "#9A9380",
    accent: "#C43228",
    fogColor: "#8E9694",
    sunColor: "rgba(206, 214, 212, 0.14)",
    rimLight: "rgba(196, 210, 214, 0.32)",
    inkColor: "#191A1B",
  },
  mountain: {
    skyTop: "#141D26",
    skyMid: "#21303B",
    skyHorizon: "#3B4952",
    mountainFar: "#27343E",
    mountainMid: "#1D2730",
    mountainNear: "#151B20",
    grassLight: "#282B2E",
    grassDark: "#1E2124",
    roadLight: "#565F67",
    roadDark: "#414951",
    rumbleLight: "#2A2521",
    rumbleDark: "#6A5B4B",
    accent: "#D99438",
    fogColor: "#2B3842",
    sunColor: "rgba(235, 224, 194, 0.24)",
    rimLight: "rgba(244, 186, 98, 0.42)",
    inkColor: "#111214",
  },
};
