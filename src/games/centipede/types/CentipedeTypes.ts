import { CoreComponentRegistry, EventRegistry } from "@arcadekernel/core";

export interface CentipedeInput {
  up?: boolean;
  down?: boolean;
  left?: boolean;
  right?: boolean;
  fire?: boolean;
  p1Up?: boolean;
  p1Down?: boolean;
  p1Left?: boolean;
  p1Right?: boolean;
  p1Fire?: boolean;
}

export interface CentipedeStateComponent {
  type: "CentipedeState";
  score: number;
  lives: number;
  level: number;
  status: "playing" | "dying" | "level_complete" | "game_over";
  mushroomsRemaining: number;
  respawnTimerMs: number;
  // --- Arcade wave model (rev4 ROM: CENTPC / SHOOT / NEWHD / SCORNG) ---
  /** Main-chain length of the current wave composition (1..12). */
  waveChainLength: number;
  /** 1 = slow (1 px/frame), 2 = fast (2 px/frame). */
  waveSpeed: 1 | 2;
  /** NEWD flag: a head segment has reached the bottom row. */
  looseHeadsActive: boolean;
  /** Countdown (frames @60Hz) until the next loose head replaces a dead segment. */
  looseHeadTimerFrames: number;
  /** Loose heads spawned this wave (drives the delay decrement). */
  headsSpawnedThisWave: number;
  /** Score threshold at which the next bonus life is awarded. */
  nextBonusLifeAt: number;
  /** Countdown (frames) while no spider is on screen. */
  spiderCooldownFrames: number;
  /** Countdown (frames) between scorpion spawn attempts. */
  scorpionCheckTimerFrames: number;
}

export interface GridPosComponent {
  type: "GridPos";
  row: number;
  col: number;
}

export interface MushroomComponent {
  type: "Mushroom";
  hp: number;
  maxHp: number;
  isPoisoned: boolean;
  row: number;
  col: number;
  hashSeed: number;
}

export interface CentipedeSegmentComponent {
  type: "CentipedeSegment";
  chainId: string;
  segmentIndex: number; // 0 = head, 1..N-1 = body
  totalInChain: number;
  isHead: boolean;
  dirX: 1 | -1;
  dirY: 1 | -1;
  targetRow: number;
  targetCol: number;
  moveProgress: number; // 0 to 1 between cells
  isDiving: boolean;    // straight down dive when hitting poisoned mushroom
  /** Chain speed in cells/second (arcade: 1 or 2 px/frame on 8px tiles -> 7.5 / 15 cells/s). */
  speedCps: number;
}

export interface ShooterComponent {
  type: "Shooter";
  fireCooldownMs: number;
}

export interface DartComponent {
  type: "Dart";
}

export interface SpiderComponent {
  type: "Spider";
  dirX: number;
  dirY: number;
  changeTimer: number; // frames since the last direction change
  /** Entry direction: the arcade spider never reverses horizontally ("spiders never turn back"). */
  entryDirX: 1 | -1;
}

export interface FleaComponent {
  type: "Flea";
  hp: number;
  maxHp: number;
  lastMushroomRow: number;
  /** Number of hits taken; the first hit doubles the descent speed (arcade: 2 -> 4 px/frame). */
  hits: number;
  /** Frame counter driving the every-N-frames mushroom drop check. */
  frameCounter: number;
}

export interface ScorpionComponent {
  type: "Scorpion";
  dirX: 1 | -1;
  /** Horizontal speed in px/s, decided once at spawn (arcade: 1 or 2 px/frame). */
  speedPx: number;
}

// Pure presentation / visual components (NOT read by gameplay logic)
export interface SegmentVisualComponent {
  type: "SegmentVisual";
  visualX: number;
  visualY: number;
  vx: number;
  vy: number;
  popTimerMs: number;
  angle: number;
}

export interface MushroomVisualComponent {
  type: "MushroomVisual";
  growProgress: number; // 0 to 1
  flashTimerMs: number;
}

export interface SegmentDeathVisualComponent {
  type: "SegmentDeathVisual";
  timerMs: number;
  x: number;
  y: number;
  row: number;
  col: number;
}

export interface FloatingScoreVisualComponent {
  type: "FloatingScoreVisual";
  text: string;
  x: number;
  y: number;
  offsetY: number;
  timerMs: number;
  maxTimerMs: number;
}

export interface AmbientParticleVisualComponent {
  type: "AmbientParticleVisual";
  particles: Array<{ x: number; y: number; vx: number; vy: number; radius: number; alpha: number }>;
}

export interface CentipedeComponentRegistry extends CoreComponentRegistry {
  CentipedeState: CentipedeStateComponent;
  GridPos: GridPosComponent;
  Mushroom: MushroomComponent;
  CentipedeSegment: CentipedeSegmentComponent;
  Shooter: ShooterComponent;
  Dart: DartComponent;
  Spider: SpiderComponent;
  Flea: FleaComponent;
  Scorpion: ScorpionComponent;
  SegmentVisual: SegmentVisualComponent;
  MushroomVisual: MushroomVisualComponent;
  SegmentDeathVisual: SegmentDeathVisualComponent;
  FloatingScoreVisual: FloatingScoreVisualComponent;
  AmbientParticleVisual: AmbientParticleVisualComponent;
}

export interface CentipedeEventRegistry extends EventRegistry {
  "segment:destroyed": { row: number; col: number; chainId: string; score: number };
  "mushroom:hit": { row: number; col: number; remainingHp: number };
  "enemy:killed": { type: "spider" | "flea" | "scorpion"; score: number; x: number; y: number };
  "player:hit": Record<string, never>;
  "wave:cleared": { level: number };
  "wave:started": { level: number; chainLength: number; looseHeads: number; speed: 1 | 2 };
  "bonus:life": { lives: number; score: number };
  "loose:head": { row: number; col: number };
  "game:over": { score: number };
}
