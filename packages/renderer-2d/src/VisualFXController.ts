import type { IRenderSurface2D, SurfacePoint2D } from "./IRenderSurface2D";

/** Random number source compatible with `SeededRandom` (`presentationRng`). @public */
export interface VisualRandomSource {
  next(): number;
}

/** Ephemeral particle record managed by {@link VisualFXController}. @public */
export interface VisualParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

/** Ephemeral rotating shrapnel shard managed by {@link VisualFXController}. @public */
export interface VisualShardFX {
  readonly polygon: readonly SurfacePoint2D[];
  x: number;
  y: number;
  rotation: number;
  vx: number;
  vy: number;
  spin: number;
  life: number;
  maxLife: number;
  color: string;
}

/** Directional shield deflection wave managed by {@link VisualFXController}. @public */
export interface VisualDeflectWave {
  readonly x: number;
  readonly y: number;
  readonly angle: number;
  readonly radius: number;
  readonly arcHalfSpan: number;
  life: number;
  maxLife: number;
  readonly color: string;
}

/** Capacity limits preventing unbounded ephemeral VFX allocations. @public */
export interface VisualFXControllerConfig {
  readonly maxParticles?: number;
  readonly maxCraters?: number;
  readonly maxShards?: number;
  readonly maxWaves?: number;
  readonly craterFillColor?: string;
  readonly craterRimColor?: string;
}

/**
 * Headless ephemeral VFX state & renderer shared between Web (Canvas 2D) and Mobile (Skia).
 *
 * @remarks
 * Strictly presentation-only: must be driven by `presentationRng` and clamped `rawDt`
 * so visual FX never mutate gameplay state or replay determinism.
 * @public
 */
export class VisualFXController {
  private readonly maxParticles: number;
  private readonly maxCraters: number;
  private readonly maxShards: number;
  private readonly maxWaves: number;
  private readonly craterFillColor: string;
  private readonly craterRimColor?: string;

  private readonly particles: VisualParticle[] = [];
  private readonly craters: Array<readonly SurfacePoint2D[]> = [];
  private readonly shards: VisualShardFX[] = [];
  private readonly waves: VisualDeflectWave[] = [];

  private batchXs: Float32Array;
  private batchYs: Float32Array;
  private batchRadii: Float32Array;

  private lastSeenTick = -1;
  private lastSeenSeed = "";

  constructor(config: VisualFXControllerConfig = {}) {
    this.maxParticles = Math.max(1, config.maxParticles ?? 256);
    this.maxCraters = Math.max(0, config.maxCraters ?? 22);
    this.maxShards = Math.max(0, config.maxShards ?? 110);
    this.maxWaves = Math.max(0, config.maxWaves ?? 32);
    this.craterFillColor = config.craterFillColor ?? "black";
    this.craterRimColor = config.craterRimColor;

    this.batchXs = new Float32Array(this.maxParticles);
    this.batchYs = new Float32Array(this.maxParticles);
    this.batchRadii = new Float32Array(this.maxParticles);
  }

  /** Clears all ephemeral VFX buffers (e.g. on new run, sector change, or seek backward). */
  public reset(): void {
    this.particles.length = 0;
    this.craters.length = 0;
    this.shards.length = 0;
    this.waves.length = 0;
  }

  /**
   * Synchronizes reset boundaries automatically when a simulation rewinds (`tick < lastSeenTick`)
   * or switches seed/sector. Returns `true` if a reset occurred.
   */
  public syncSimulationBoundary(tick: number, seedKey = ""): boolean {
    if (this.lastSeenTick < 0 || tick < this.lastSeenTick || seedKey !== this.lastSeenSeed) {
      this.reset();
      this.lastSeenTick = tick;
      this.lastSeenSeed = seedKey;
      return true;
    }
    this.lastSeenTick = tick;
    return false;
  }

  /** Emits a burst of radial particles using `presentationRng`. */
  public emitParticleBurst(
    x: number,
    y: number,
    count: number,
    rng: VisualRandomSource,
    options: {
      readonly minSpeed: number;
      readonly maxSpeed: number;
      readonly minLife: number;
      readonly maxLife: number;
      readonly minSize: number;
      readonly maxSize: number;
      readonly color: string;
    }
  ): void {
    const n = Math.max(0, Math.floor(count));
    for (let i = 0; i < n; i++) {
      const angle = rng.next() * Math.PI * 2;
      const speed = options.minSpeed + (options.maxSpeed - options.minSpeed) * rng.next();
      const life = options.minLife + (options.maxLife - options.minLife) * rng.next();
      const size = options.minSize + (options.maxSize - options.minSize) * rng.next();
      this.pushParticle({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life,
        maxLife: Math.max(1e-4, life),
        size,
        color: options.color,
      });
    }
  }

  /** Appends a single particle respecting `maxParticles`. */
  public pushParticle(particle: VisualParticle): void {
    if (this.particles.length >= this.maxParticles) {
      this.particles.shift();
    }
    this.particles.push(particle);
  }

  /** Appends a baked crater polygon respecting `maxCraters`. */
  public emitCrater(polygon: readonly SurfacePoint2D[]): void {
    if (this.maxCraters === 0 || polygon.length < 3) return;
    if (this.craters.length >= this.maxCraters) {
      this.craters.shift();
    }
    this.craters.push(polygon);
  }

  /** Appends Voronoi/debris shards respecting `maxShards`. */
  public emitShards(shards: readonly VisualShardFX[]): void {
    if (this.maxShards === 0 || shards.length === 0) return;
    for (let i = 0; i < shards.length; i++) {
      this.shards.push(shards[i]);
    }
    if (this.shards.length > this.maxShards) {
      this.shards.splice(0, this.shards.length - this.maxShards);
    }
  }

  /** Appends a directional deflect arc wave respecting `maxWaves`. */
  public emitDeflectWave(wave: VisualDeflectWave): void {
    if (this.maxWaves === 0) return;
    if (this.waves.length >= this.maxWaves) {
      this.waves.shift();
    }
    this.waves.push(wave);
  }

  /** Advances all active ephemeral particles, shards, and waves by clamped `rawDt` (seconds). */
  public step(rawDt: number): void {
    if (rawDt <= 0) return;
    const damping = Math.exp(-3.5 * rawDt);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= rawDt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * rawDt;
      p.y += p.vy * rawDt;
      p.vx *= damping;
      p.vy *= damping;
    }

    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      s.life -= rawDt;
      if (s.life <= 0) {
        this.shards.splice(i, 1);
        continue;
      }
      s.x += s.vx * rawDt;
      s.y += s.vy * rawDt;
      s.rotation += s.spin * rawDt;
      s.vx *= damping;
      s.vy *= damping;
    }

    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      w.life -= rawDt;
      if (w.life <= 0) {
        this.waves.splice(i, 1);
      }
    }
  }

  /** Renders all ephemeral VFX layers onto any {@link IRenderSurface2D}. */
  public render(surface: IRenderSurface2D): void {
    surface.save();
    try {
      // 1. Craters
      for (let i = 0; i < this.craters.length; i++) {
        const crater = this.craters[i];
        surface.setAlpha(0.75);
        surface.setFill(this.craterFillColor);
        surface.fillPolygon(crater);
        if (this.craterRimColor) {
          surface.setStroke(this.craterRimColor, 1.5);
          surface.strokePolygon(crater, true);
        }
      }

      // 2. Shards
      for (let i = 0; i < this.shards.length; i++) {
        const s = this.shards[i];
        const ratio = Math.max(0, Math.min(1, s.life / s.maxLife));
        surface.save();
        surface.translate(s.x, s.y);
        surface.rotate(s.rotation);
        surface.setAlpha(ratio);
        surface.setFill(s.color);
        surface.fillPolygon(s.polygon);
        surface.restore();
      }

      // 3. Particles (batched by color using preallocated typed arrays)
      if (this.particles.length > 0) {
        const byColor = new Map<string, number[]>();
        for (let i = 0; i < this.particles.length; i++) {
          const c = this.particles[i].color;
          let bucket = byColor.get(c);
          if (!bucket) {
            bucket = [];
            byColor.set(c, bucket);
          }
          bucket.push(i);
        }

        byColor.forEach((indices, color) => {
          const count = Math.min(indices.length, this.batchXs.length);
          for (let j = 0; j < count; j++) {
            const p = this.particles[indices[j]];
            const ratio = Math.max(0, Math.min(1, p.life / p.maxLife));
            this.batchXs[j] = p.x;
            this.batchYs[j] = p.y;
            this.batchRadii[j] = Math.max(0.5, p.size * ratio);
          }
          surface.setAlpha(0.9);
          surface.fillCirclesBatch(this.batchXs, this.batchYs, this.batchRadii, count, color);
        });
      }

      // 4. Shield deflect waves
      for (let i = 0; i < this.waves.length; i++) {
        const w = this.waves[i];
        const ratio = Math.max(0, Math.min(1, w.life / w.maxLife));
        const r = w.radius + (1 - ratio) * 14;
        surface.setAlpha(ratio);
        surface.setStroke(w.color, 2.5);
        surface.strokeArc(w.x, w.y, r, w.angle - w.arcHalfSpan, w.angle + w.arcHalfSpan);
      }
    } finally {
      surface.restore();
    }
  }

  /** Returns active ephemeral item counts for telemetry and tests. */
  public getCounts(): {
    readonly particles: number;
    readonly craters: number;
    readonly shards: number;
    readonly waves: number;
  } {
    return {
      particles: this.particles.length,
      craters: this.craters.length,
      shards: this.shards.length,
      waves: this.waves.length,
    };
  }
}
