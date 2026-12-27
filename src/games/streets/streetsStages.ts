/**
 * Provenance: verbatim copy from arcade-esteroids (ArcadeKernel Studio)
 * @ ab1164a3589797e63b1309e0edab942dfd4e47ba, file
 * `src/engine/streetsStages.ts`. Migration governed by ADR-022 / EP-010 /
 * ST-031. Stage data is art/balance content: do not edit values here —
 * changes require a documented parity investigation against the archive.
 */
import { LANE_MAX_Z, LANE_MIN_Z } from './streetsRules';
import { STREET_STAGE_PALETTES, STREET_STAGE_SIGNS } from './rendering/StreetPalette';

export type StageBackdropStyle =
  | 'city'
  | 'bridge'
  | 'bar'
  | 'alley'
  | 'arcade'
  | 'dock'
  | 'factory'
  | 'dojo'
  | 'elevator'
  | 'penthouse';

export type EnemyArchetype = 'galsia' | 'signal' | 'donovan' | 'boss';

export interface StageZoneSpec {
  lockX: number;
  triggerX: number;
  enemies: Array<{ archetype: EnemyArchetype; offsetX: number; z: number }>;
}

export interface StagePropSpec {
  x: number;
  z: number;
  kind: 'crate' | 'barrel';
  drop: 'chicken' | 'pipe' | 'cash' | 'none';
}

export interface StageSignSpec {
  x: number;
  w: number;
  h: number;
  text: string;
  bg: string;
  fg: string;
  glow: string;
}

export interface StagePalette {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  horizonGlow: string;
  horizonSecondary: string;
  skylineTint: string;
  wallBg: string;
  wallAlt: string;
  wallAccent: string;
  cornice: string;
  sidewalk: string;
  curbTop: string;
  curbSide: string;
  roadTop: string;
  roadMid: string;
  roadBottom: string;
  laneStripe: string;
  lampPole: string;
  lampBulb: string;
  lampPool: string;
  bottomCurb: string;
  bottomBg: string;
  bossAccent: string;
  accent: string;
}

export interface StreetStageSpec {
  id: number; // 1..10
  name: string;
  subtitle: string;
  backdrop: StageBackdropStyle;
  bossName: string;
  bossHp: number;
  bossDmg: number;
  bossSpeedMult: number;
  enemyHpScale: number;
  enemyDmgScale: number;
  palette: StagePalette;
  signs: StageSignSpec[];
  props: StagePropSpec[];
  zones: [StageZoneSpec, StageZoneSpec, StageZoneSpec];
}

function zLane(frac: number): number {
  return Math.round(LANE_MIN_Z + (LANE_MAX_Z - LANE_MIN_Z) * frac);
}

export const STREET_STAGES: StreetStageSpec[] = [
  // 1. Avenida Central (Classic SoR2 twilight downtown)
  {
    id: 1,
    name: 'Avenida Central',
    subtitle: 'Distrito comercial · Anochecer',
    backdrop: 'city',
    bossName: 'El Carnicero',
    bossHp: 210,
    bossDmg: 15,
    bossSpeedMult: 0.94,
    enemyHpScale: 0.95,
    enemyDmgScale: 0.95,
    palette: STREET_STAGE_PALETTES[0]!,
    signs: STREET_STAGE_SIGNS[0]!,
    props: [
      { x: 430, z: zLane(0.14), kind: 'crate', drop: 'pipe' },
      { x: 660, z: zLane(0.84), kind: 'barrel', drop: 'cash' },
      { x: 1060, z: zLane(0.16), kind: 'crate', drop: 'chicken' },
      { x: 1310, z: zLane(0.82), kind: 'barrel', drop: 'cash' },
      { x: 1720, z: zLane(0.16), kind: 'crate', drop: 'chicken' },
      { x: 1940, z: zLane(0.8), kind: 'barrel', drop: 'pipe' },
    ],
    zones: [
      { lockX: 0, triggerX: 0, enemies: [
        { archetype: 'galsia', offsetX: 540, z: zLane(0.36) },
        { archetype: 'galsia', offsetX: 650, z: zLane(0.69) },
        { archetype: 'signal', offsetX: 740, z: zLane(0.24) },
      ]},
      { lockX: 700, triggerX: 900, enemies: [
        { archetype: 'galsia', offsetX: -70, z: zLane(0.48) },
        { archetype: 'signal', offsetX: 840, z: zLane(0.26) },
        { archetype: 'donovan', offsetX: 880, z: zLane(0.73) },
        { archetype: 'galsia', offsetX: 920, z: zLane(0.38) },
      ]},
      { lockX: 1460, triggerX: 1640, enemies: [
        { archetype: 'boss', offsetX: 840, z: zLane(0.5) },
        { archetype: 'signal', offsetX: -60, z: zLane(0.28) },
        { archetype: 'galsia', offsetX: 900, z: zLane(0.78) },
      ]},
    ],
  },

  // 2. Puente del Puerto (Steel trusses, bay water reflection)
  {
    id: 2,
    name: 'Puente del Puerto',
    subtitle: 'Tramo metálico · Bahía nocturna',
    backdrop: 'bridge',
    bossName: 'Tormenta',
    bossHp: 235,
    bossDmg: 16,
    bossSpeedMult: 1.0,
    enemyHpScale: 1.02,
    enemyDmgScale: 1.0,
    palette: STREET_STAGE_PALETTES[1]!,
    signs: STREET_STAGE_SIGNS[1]!,
    props: [
      { x: 390, z: zLane(0.18), kind: 'barrel', drop: 'pipe' },
      { x: 760, z: zLane(0.84), kind: 'crate', drop: 'cash' },
      { x: 1120, z: zLane(0.2), kind: 'barrel', drop: 'chicken' },
      { x: 1410, z: zLane(0.76), kind: 'crate', drop: 'cash' },
      { x: 1800, z: zLane(0.15), kind: 'barrel', drop: 'chicken' },
    ],
    zones: [
      { lockX: 0, triggerX: 0, enemies: [
        { archetype: 'signal', offsetX: 560, z: zLane(0.32) },
        { archetype: 'galsia', offsetX: 660, z: zLane(0.66) },
        { archetype: 'galsia', offsetX: 740, z: zLane(0.45) },
      ]},
      { lockX: 700, triggerX: 900, enemies: [
        { archetype: 'signal', offsetX: -65, z: zLane(0.3) },
        { archetype: 'donovan', offsetX: 840, z: zLane(0.62) },
        { archetype: 'galsia', offsetX: 890, z: zLane(0.28) },
        { archetype: 'signal', offsetX: 930, z: zLane(0.76) },
      ]},
      { lockX: 1460, triggerX: 1640, enemies: [
        { archetype: 'boss', offsetX: 830, z: zLane(0.48) },
        { archetype: 'donovan', offsetX: -65, z: zLane(0.72) },
        { archetype: 'signal', offsetX: 900, z: zLane(0.25) },
      ]},
    ],
  },

  // 3. Club Neón (Nightclub crimson & magenta spotlights)
  {
    id: 3,
    name: 'Club Neón',
    subtitle: 'Zona de copas · Medianoche',
    backdrop: 'bar',
    bossName: 'Dama Roja',
    bossHp: 255,
    bossDmg: 17,
    bossSpeedMult: 1.06,
    enemyHpScale: 1.08,
    enemyDmgScale: 1.05,
    palette: STREET_STAGE_PALETTES[2]!,
    signs: STREET_STAGE_SIGNS[2]!,
    props: [
      { x: 460, z: zLane(0.16), kind: 'crate', drop: 'cash' },
      { x: 790, z: zLane(0.84), kind: 'crate', drop: 'chicken' },
      { x: 1180, z: zLane(0.18), kind: 'barrel', drop: 'pipe' },
      { x: 1510, z: zLane(0.82), kind: 'crate', drop: 'cash' },
      { x: 1850, z: zLane(0.18), kind: 'crate', drop: 'chicken' },
    ],
    zones: [
      { lockX: 0, triggerX: 0, enemies: [
        { archetype: 'galsia', offsetX: 520, z: zLane(0.3) },
        { archetype: 'signal', offsetX: 650, z: zLane(0.72) },
        { archetype: 'donovan', offsetX: 730, z: zLane(0.46) },
      ]},
      { lockX: 700, triggerX: 900, enemies: [
        { archetype: 'signal', offsetX: -70, z: zLane(0.55) },
        { archetype: 'signal', offsetX: 830, z: zLane(0.24) },
        { archetype: 'donovan', offsetX: 870, z: zLane(0.68) },
        { archetype: 'galsia', offsetX: 920, z: zLane(0.42) },
      ]},
      { lockX: 1460, triggerX: 1640, enemies: [
        { archetype: 'boss', offsetX: 835, z: zLane(0.48) },
        { archetype: 'signal', offsetX: -60, z: zLane(0.28) },
        { archetype: 'signal', offsetX: 910, z: zLane(0.76) },
        { archetype: 'galsia', offsetX: 880, z: zLane(0.62) },
      ]},
    ],
  },

  // 4. Callejón de la Lluvia (Rainy indigo back alley)
  {
    id: 4,
    name: 'Callejón de la Lluvia',
    subtitle: 'Barrio bajo · Tormenta',
    backdrop: 'alley',
    bossName: 'Sombra',
    bossHp: 280,
    bossDmg: 18,
    bossSpeedMult: 1.12,
    enemyHpScale: 1.14,
    enemyDmgScale: 1.08,
    palette: STREET_STAGE_PALETTES[3]!,
    signs: STREET_STAGE_SIGNS[3]!,
    props: [
      { x: 420, z: zLane(0.18), kind: 'barrel', drop: 'pipe' },
      { x: 820, z: zLane(0.84), kind: 'barrel', drop: 'chicken' },
      { x: 1210, z: zLane(0.22), kind: 'crate', drop: 'cash' },
      { x: 1580, z: zLane(0.82), kind: 'barrel', drop: 'chicken' },
      { x: 1930, z: zLane(0.2), kind: 'crate', drop: 'pipe' },
    ],
    zones: [
      { lockX: 0, triggerX: 0, enemies: [
        { archetype: 'galsia', offsetX: 540, z: zLane(0.45) },
        { archetype: 'donovan', offsetX: 640, z: zLane(0.74) },
        { archetype: 'signal', offsetX: 740, z: zLane(0.22) },
        { archetype: 'galsia', offsetX: 780, z: zLane(0.6) },
      ]},
      { lockX: 700, triggerX: 900, enemies: [
        { archetype: 'donovan', offsetX: -70, z: zLane(0.4) },
        { archetype: 'signal', offsetX: 840, z: zLane(0.22) },
        { archetype: 'donovan', offsetX: 880, z: zLane(0.75) },
        { archetype: 'signal', offsetX: 930, z: zLane(0.48) },
      ]},
      { lockX: 1460, triggerX: 1640, enemies: [
        { archetype: 'boss', offsetX: 830, z: zLane(0.48) },
        { archetype: 'donovan', offsetX: -60, z: zLane(0.32) },
        { archetype: 'signal', offsetX: 900, z: zLane(0.76) },
      ]},
    ],
  },

  // 5. Salón Arcade (Electric cyan & indigo retro cabinets)
  {
    id: 5,
    name: 'Salón Arcade',
    subtitle: 'Galería recreativa · Neón',
    backdrop: 'arcade',
    bossName: 'Ciber-K',
    bossHp: 305,
    bossDmg: 19,
    bossSpeedMult: 1.1,
    enemyHpScale: 1.2,
    enemyDmgScale: 1.12,
    palette: STREET_STAGE_PALETTES[4]!,
    signs: STREET_STAGE_SIGNS[4]!,
    props: [
      { x: 480, z: zLane(0.15), kind: 'crate', drop: 'pipe' },
      { x: 740, z: zLane(0.84), kind: 'crate', drop: 'cash' },
      { x: 1150, z: zLane(0.16), kind: 'crate', drop: 'chicken' },
      { x: 1480, z: zLane(0.82), kind: 'barrel', drop: 'cash' },
      { x: 1840, z: zLane(0.15), kind: 'crate', drop: 'chicken' },
    ],
    zones: [
      { lockX: 0, triggerX: 0, enemies: [
        { archetype: 'signal', offsetX: 520, z: zLane(0.28) },
        { archetype: 'signal', offsetX: 650, z: zLane(0.72) },
        { archetype: 'donovan', offsetX: 730, z: zLane(0.48) },
        { archetype: 'galsia', offsetX: 790, z: zLane(0.32) },
      ]},
      { lockX: 700, triggerX: 900, enemies: [
        { archetype: 'galsia', offsetX: -70, z: zLane(0.35) },
        { archetype: 'donovan', offsetX: 830, z: zLane(0.7) },
        { archetype: 'signal', offsetX: 880, z: zLane(0.24) },
        { archetype: 'donovan', offsetX: 940, z: zLane(0.48) },
      ]},
      { lockX: 1460, triggerX: 1640, enemies: [
        { archetype: 'boss', offsetX: 830, z: zLane(0.48) },
        { archetype: 'signal', offsetX: -65, z: zLane(0.3) },
        { archetype: 'signal', offsetX: 900, z: zLane(0.74) },
        { archetype: 'galsia', offsetX: 940, z: zLane(0.25) },
      ]},
    ],
  },

  // 6. Muelles de Carga (Teal harbor mist & shipping containers)
  {
    id: 6,
    name: 'Muelles de Carga',
    subtitle: 'Terminal marítima · Niebla',
    backdrop: 'dock',
    bossName: 'Mazo',
    bossHp: 335,
    bossDmg: 20,
    bossSpeedMult: 0.96,
    enemyHpScale: 1.26,
    enemyDmgScale: 1.15,
    palette: STREET_STAGE_PALETTES[5]!,
    signs: STREET_STAGE_SIGNS[5]!,
    props: [
      { x: 400, z: zLane(0.18), kind: 'barrel', drop: 'pipe' },
      { x: 760, z: zLane(0.84), kind: 'crate', drop: 'chicken' },
      { x: 1140, z: zLane(0.18), kind: 'barrel', drop: 'cash' },
      { x: 1490, z: zLane(0.82), kind: 'crate', drop: 'pipe' },
      { x: 1840, z: zLane(0.16), kind: 'crate', drop: 'chicken' },
    ],
    zones: [
      { lockX: 0, triggerX: 0, enemies: [
        { archetype: 'donovan', offsetX: 540, z: zLane(0.38) },
        { archetype: 'galsia', offsetX: 650, z: zLane(0.72) },
        { archetype: 'signal', offsetX: 730, z: zLane(0.24) },
        { archetype: 'donovan', offsetX: 790, z: zLane(0.62) },
      ]},
      { lockX: 700, triggerX: 900, enemies: [
        { archetype: 'donovan', offsetX: -70, z: zLane(0.45) },
        { archetype: 'donovan', offsetX: 840, z: zLane(0.28) },
        { archetype: 'signal', offsetX: 880, z: zLane(0.74) },
        { archetype: 'galsia', offsetX: 920, z: zLane(0.56) },
      ]},
      { lockX: 1460, triggerX: 1640, enemies: [
        { archetype: 'boss', offsetX: 830, z: zLane(0.5) },
        { archetype: 'donovan', offsetX: -65, z: zLane(0.34) },
        { archetype: 'donovan', offsetX: 900, z: zLane(0.74) },
      ]},
    ],
  },

  // 7. Fábrica de Acero (Molten furnace orange & industrial beams)
  {
    id: 7,
    name: 'Fábrica de Acero',
    subtitle: 'Fundición pesada · Altos hornos',
    backdrop: 'factory',
    bossName: 'Vulcano',
    bossHp: 365,
    bossDmg: 21,
    bossSpeedMult: 1.05,
    enemyHpScale: 1.32,
    enemyDmgScale: 1.2,
    palette: STREET_STAGE_PALETTES[6]!,
    signs: STREET_STAGE_SIGNS[6]!,
    props: [
      { x: 430, z: zLane(0.16), kind: 'barrel', drop: 'pipe' },
      { x: 780, z: zLane(0.84), kind: 'barrel', drop: 'chicken' },
      { x: 1180, z: zLane(0.18), kind: 'crate', drop: 'chicken' },
      { x: 1510, z: zLane(0.82), kind: 'barrel', drop: 'cash' },
      { x: 1860, z: zLane(0.16), kind: 'barrel', drop: 'pipe' },
    ],
    zones: [
      { lockX: 0, triggerX: 0, enemies: [
        { archetype: 'donovan', offsetX: 540, z: zLane(0.32) },
        { archetype: 'signal', offsetX: 650, z: zLane(0.72) },
        { archetype: 'donovan', offsetX: 740, z: zLane(0.48) },
        { archetype: 'galsia', offsetX: 800, z: zLane(0.24) },
      ]},
      { lockX: 700, triggerX: 900, enemies: [
        { archetype: 'signal', offsetX: -70, z: zLane(0.36) },
        { archetype: 'donovan', offsetX: 830, z: zLane(0.68) },
        { archetype: 'donovan', offsetX: 880, z: zLane(0.26) },
        { archetype: 'signal', offsetX: 930, z: zLane(0.54) },
      ]},
      { lockX: 1460, triggerX: 1640, enemies: [
        { archetype: 'boss', offsetX: 830, z: zLane(0.48) },
        { archetype: 'donovan', offsetX: -65, z: zLane(0.26) },
        { archetype: 'signal', offsetX: 900, z: zLane(0.74) },
        { archetype: 'donovan', offsetX: 935, z: zLane(0.42) },
      ]},
    ],
  },

  // 8. Dojo del Dragón (Lacquer crimson, shoji screens & lanterns)
  {
    id: 8,
    name: 'Dojo del Dragón',
    subtitle: 'Templo antiguo · Linternas rojas',
    backdrop: 'dojo',
    bossName: 'Shiva X',
    bossHp: 395,
    bossDmg: 22,
    bossSpeedMult: 1.22,
    enemyHpScale: 1.38,
    enemyDmgScale: 1.24,
    palette: STREET_STAGE_PALETTES[7]!,
    signs: STREET_STAGE_SIGNS[7]!,
    props: [
      { x: 450, z: zLane(0.16), kind: 'crate', drop: 'pipe' },
      { x: 790, z: zLane(0.84), kind: 'crate', drop: 'chicken' },
      { x: 1160, z: zLane(0.18), kind: 'crate', drop: 'cash' },
      { x: 1520, z: zLane(0.82), kind: 'crate', drop: 'chicken' },
      { x: 1850, z: zLane(0.16), kind: 'crate', drop: 'pipe' },
    ],
    zones: [
      { lockX: 0, triggerX: 0, enemies: [
        { archetype: 'signal', offsetX: 520, z: zLane(0.32) },
        { archetype: 'signal', offsetX: 650, z: zLane(0.74) },
        { archetype: 'donovan', offsetX: 730, z: zLane(0.46) },
        { archetype: 'signal', offsetX: 790, z: zLane(0.24) },
      ]},
      { lockX: 700, triggerX: 900, enemies: [
        { archetype: 'signal', offsetX: -70, z: zLane(0.3) },
        { archetype: 'signal', offsetX: 830, z: zLane(0.74) },
        { archetype: 'donovan', offsetX: 880, z: zLane(0.42) },
        { archetype: 'donovan', offsetX: 930, z: zLane(0.62) },
      ]},
      { lockX: 1460, triggerX: 1640, enemies: [
        { archetype: 'boss', offsetX: 830, z: zLane(0.48) },
        { archetype: 'signal', offsetX: -65, z: zLane(0.28) },
        { archetype: 'signal', offsetX: 900, z: zLane(0.76) },
        { archetype: 'donovan', offsetX: 940, z: zLane(0.55) },
      ]},
    ],
  },

  // 9. Torre Sindicato (High-altitude glass elevator)
  {
    id: 9,
    name: 'Torre Sindicato',
    subtitle: 'Ascensor panorámico · Piso 42',
    backdrop: 'elevator',
    bossName: 'Centinela',
    bossHp: 425,
    bossDmg: 23,
    bossSpeedMult: 1.14,
    enemyHpScale: 1.44,
    enemyDmgScale: 1.28,
    palette: STREET_STAGE_PALETTES[8]!,
    signs: STREET_STAGE_SIGNS[8]!,
    props: [
      { x: 420, z: zLane(0.18), kind: 'barrel', drop: 'pipe' },
      { x: 770, z: zLane(0.84), kind: 'crate', drop: 'chicken' },
      { x: 1170, z: zLane(0.18), kind: 'barrel', drop: 'chicken' },
      { x: 1520, z: zLane(0.82), kind: 'crate', drop: 'cash' },
      { x: 1850, z: zLane(0.16), kind: 'barrel', drop: 'pipe' },
    ],
    zones: [
      { lockX: 0, triggerX: 0, enemies: [
        { archetype: 'donovan', offsetX: 520, z: zLane(0.32) },
        { archetype: 'donovan', offsetX: 650, z: zLane(0.74) },
        { archetype: 'signal', offsetX: 730, z: zLane(0.46) },
        { archetype: 'signal', offsetX: 800, z: zLane(0.24) },
      ]},
      { lockX: 700, triggerX: 900, enemies: [
        { archetype: 'donovan', offsetX: -70, z: zLane(0.35) },
        { archetype: 'signal', offsetX: 830, z: zLane(0.22) },
        { archetype: 'donovan', offsetX: 880, z: zLane(0.74) },
        { archetype: 'donovan', offsetX: 940, z: zLane(0.48) },
      ]},
      { lockX: 1460, triggerX: 1640, enemies: [
        { archetype: 'boss', offsetX: 830, z: zLane(0.48) },
        { archetype: 'donovan', offsetX: -65, z: zLane(0.3) },
        { archetype: 'signal', offsetX: 900, z: zLane(0.74) },
        { archetype: 'signal', offsetX: 940, z: zLane(0.24) },
      ]},
    ],
  },

  // 10. Ático del Jefe (Grand golden-crimson finale vs Sr. X)
  {
    id: 10,
    name: 'Ático del Jefe',
    subtitle: 'Cumbre del Sindicato · Batalla final',
    backdrop: 'penthouse',
    bossName: 'Sr. X',
    bossHp: 520,
    bossDmg: 25,
    bossSpeedMult: 1.24,
    enemyHpScale: 1.5,
    enemyDmgScale: 1.32,
    palette: STREET_STAGE_PALETTES[9]!,
    signs: STREET_STAGE_SIGNS[9]!,
    props: [
      { x: 420, z: zLane(0.16), kind: 'crate', drop: 'pipe' },
      { x: 760, z: zLane(0.84), kind: 'crate', drop: 'chicken' },
      { x: 1140, z: zLane(0.16), kind: 'crate', drop: 'chicken' },
      { x: 1490, z: zLane(0.82), kind: 'crate', drop: 'chicken' },
      { x: 1850, z: zLane(0.16), kind: 'crate', drop: 'pipe' },
    ],
    zones: [
      { lockX: 0, triggerX: 0, enemies: [
        { archetype: 'donovan', offsetX: 520, z: zLane(0.32) },
        { archetype: 'signal', offsetX: 640, z: zLane(0.74) },
        { archetype: 'donovan', offsetX: 730, z: zLane(0.46) },
        { archetype: 'signal', offsetX: 800, z: zLane(0.24) },
      ]},
      { lockX: 700, triggerX: 900, enemies: [
        { archetype: 'signal', offsetX: -70, z: zLane(0.3) },
        { archetype: 'donovan', offsetX: 830, z: zLane(0.72) },
        { archetype: 'donovan', offsetX: 880, z: zLane(0.26) },
        { archetype: 'signal', offsetX: 930, z: zLane(0.5) },
        { archetype: 'galsia', offsetX: 960, z: zLane(0.68) },
      ]},
      { lockX: 1460, triggerX: 1640, enemies: [
        { archetype: 'boss', offsetX: 840, z: zLane(0.48) },
        { archetype: 'donovan', offsetX: -65, z: zLane(0.3) },
        { archetype: 'signal', offsetX: 900, z: zLane(0.76) },
        { archetype: 'donovan', offsetX: 940, z: zLane(0.24) },
      ]},
    ],
  },
];

export function getTotalStreetStages(): number {
  return STREET_STAGES.length;
}

export function clampStageIndex(index: number): number {
  if (!Number.isFinite(index)) return 0;
  const rounded = Math.trunc(index);
  if (rounded < 0) return 0;
  if (rounded >= STREET_STAGES.length) return STREET_STAGES.length - 1;
  return rounded;
}

export function getStreetStage(index: number): StreetStageSpec {
  return STREET_STAGES[clampStageIndex(index)];
}
