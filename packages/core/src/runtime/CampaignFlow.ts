import type { StorageResult } from "../persistence/TypedStorage";

/**
 * High-level campaign phase states complementing {@link ArcadeKernel}.
 * @public
 */
export type CampaignPhase =
  | "menu"
  | "interlude"
  | "playing"
  | "chapter_cleared"
  | "victory"
  | "defeat";

/**
 * Chapter descriptor managed by {@link CampaignFlow}.
 * @public
 */
export interface CampaignChapterSpec {
  readonly id: string;
  readonly index: number;
  readonly hasInterlude?: boolean;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

/**
 * Serializable campaign progress persisted via `VersionedStore`.
 * @public
 */
export interface CampaignProgressRecord {
  readonly unlockedChapterIndex: number;
  readonly completedChapters: readonly string[];
  readonly bestScoresByChapter: Readonly<Record<string, number>>;
}

/**
 * Structural persistence store interface matching `VersionedStore<CampaignProgressRecord>`.
 * @public
 */
export interface CampaignProgressStoreLike {
  load(): StorageResult<CampaignProgressRecord> | Promise<StorageResult<CampaignProgressRecord>>;
  save(value: CampaignProgressRecord): StorageResult<CampaignProgressRecord> | Promise<StorageResult<CampaignProgressRecord>>;
}

/**
 * EventBus-like emitter consumed optionally by {@link CampaignFlow}.
 * @public
 */
export interface CampaignEventEmitterLike {
  emit(event: string, payload?: unknown): void;
}

/**
 * Multi-chapter campaign progression coordinator with interludes, chapter completion,
 * best-score tracking, and optional `VersionedStore` persistence.
 * @public
 */
export class CampaignFlow {
  private readonly chapters: readonly CampaignChapterSpec[];
  private readonly emitter?: CampaignEventEmitterLike;
  private phase: CampaignPhase = "menu";
  private currentChapterIndex = 0;
  private unlockedChapterIndex = 0;
  private readonly completedChapters = new Set<string>();
  private readonly bestScores = new Map<string, number>();

  constructor(
    chapters: readonly CampaignChapterSpec[],
    options?: { emitter?: CampaignEventEmitterLike }
  ) {
    this.chapters = [...chapters].sort((a, b) => a.index - b.index);
    this.emitter = options?.emitter;
  }

  public getPhase(): CampaignPhase {
    return this.phase;
  }

  public getCurrentChapterIndex(): number {
    return this.currentChapterIndex;
  }

  public getCurrentChapter(): CampaignChapterSpec | undefined {
    return this.chapters[this.currentChapterIndex];
  }

  public getUnlockedChapterIndex(): number {
    return this.unlockedChapterIndex;
  }

  public getProgress(): CampaignProgressRecord {
    const scores: Record<string, number> = {};
    this.bestScores.forEach((score, id) => {
      scores[id] = score;
    });
    return {
      unlockedChapterIndex: this.unlockedChapterIndex,
      completedChapters: Array.from(this.completedChapters),
      bestScoresByChapter: scores,
    };
  }

  public startChapter(chapterIndexOrId: number | string): CampaignChapterSpec | undefined {
    const idx =
      typeof chapterIndexOrId === "number"
        ? chapterIndexOrId
        : this.chapters.findIndex((c) => c.id === chapterIndexOrId);
    if (idx < 0 || idx >= this.chapters.length) return undefined;

    this.currentChapterIndex = idx;
    const chapter = this.chapters[idx];
    this.setPhase(chapter.hasInterlude ? "interlude" : "playing");
    return chapter;
  }

  public completeInterlude(): void {
    if (this.phase === "interlude") {
      this.setPhase("playing");
    }
  }

  public markChapterCleared(score = 0): void {
    const chapter = this.getCurrentChapter();
    if (chapter) {
      this.completedChapters.add(chapter.id);
      const prev = this.bestScores.get(chapter.id) ?? 0;
      if (score > prev) {
        this.bestScores.set(chapter.id, score);
      }
    }

    const hasNext = this.currentChapterIndex + 1 < this.chapters.length;
    if (hasNext && this.currentChapterIndex + 1 > this.unlockedChapterIndex) {
      this.unlockedChapterIndex = this.currentChapterIndex + 1;
    }

    this.setPhase(hasNext ? "chapter_cleared" : "victory");
  }

  public advanceToNextChapter(): CampaignChapterSpec | undefined {
    const nextIdx = this.currentChapterIndex + 1;
    if (nextIdx >= this.chapters.length) {
      this.setPhase("victory");
      return undefined;
    }
    return this.startChapter(nextIdx);
  }

  public markDefeat(): void {
    this.setPhase("defeat");
  }

  public returnToMenu(): void {
    this.setPhase("menu");
  }

  public async loadFromStore(store: CampaignProgressStoreLike): Promise<boolean> {
    const result = await store.load();
    if (!result.ok) return false;
    this.unlockedChapterIndex = Math.max(0, result.value.unlockedChapterIndex);
    this.completedChapters.clear();
    for (const id of result.value.completedChapters) {
      this.completedChapters.add(id);
    }
    this.bestScores.clear();
    for (const [id, score] of Object.entries(result.value.bestScoresByChapter)) {
      this.bestScores.set(id, score);
    }
    return true;
  }

  public async saveToStore(store: CampaignProgressStoreLike): Promise<boolean> {
    const result = await store.save(this.getProgress());
    return result.ok;
  }

  private setPhase(next: CampaignPhase): void {
    const prev = this.phase;
    this.phase = next;
    this.emitter?.emit("campaign:phase_changed", {
      from: prev,
      to: next,
      chapterIndex: this.currentChapterIndex,
      chapterId: this.getCurrentChapter()?.id,
    });
  }
}
