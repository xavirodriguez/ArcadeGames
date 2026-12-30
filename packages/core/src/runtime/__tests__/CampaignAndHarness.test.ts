import { BaseGame } from "../BaseGame";
import { CampaignFlow } from "../CampaignFlow";
import { installWindowTestHarness } from "../TestHarness";
import { InMemoryKeyValueStorage, VersionedStore } from "../../persistence/TypedStorage";
import { EventBus } from "../../events/EventBus";

class HarnessTestGame extends BaseGame<{ score: number; attackInput: boolean }, { attack: boolean }> {
  private score = 0;

  public override update(dt: number): void {
    this.runDeterministicStep(dt);
    if (this.unifiedInput.getAction("attack")) {
      this.score += 10;
    }
  }

  public override getGameState() {
    return {
      score: this.score,
      attackInput: this.unifiedInput.getAction("attack"),
    };
  }

  public override isGameOver(): boolean {
    return false;
  }
}

describe("CampaignFlow & GameTestHarness", () => {
  it("progresses chapters through interludes, clears, best scores, and VersionedStore persistence", async () => {
    const bus = new EventBus();
    const phases: string[] = [];
    bus.on("campaign:phase_changed", (p: unknown) => {
      phases.push((p as { to: string }).to);
    });

    const flow = new CampaignFlow(
      [
        { id: "ch1", index: 0, hasInterlude: true },
        { id: "ch2", index: 1, hasInterlude: false },
      ],
      { emitter: bus }
    );

    flow.startChapter(0);
    expect(flow.getPhase()).toBe("interlude");
    flow.completeInterlude();
    expect(flow.getPhase()).toBe("playing");
    flow.markChapterCleared(500);
    expect(flow.getPhase()).toBe("chapter_cleared");
    expect(flow.getUnlockedChapterIndex()).toBe(1);

    const store = new VersionedStore({
      key: "campaign_test",
      version: 1,
      adapter: new InMemoryKeyValueStorage(),
      schema: {
        parse: (raw: unknown) => raw as ReturnType<CampaignFlow["getProgress"]>,
      },
    });
    expect(await flow.saveToStore(store)).toBe(true);

    const flow2 = new CampaignFlow([
      { id: "ch1", index: 0, hasInterlude: true },
      { id: "ch2", index: 1, hasInterlude: false },
    ]);
    expect(await flow2.loadFromStore(store)).toBe(true);
    expect(flow2.getUnlockedChapterIndex()).toBe(1);
    expect(flow2.getProgress().bestScoresByChapter.ch1).toBe(500);

    flow.advanceToNextChapter();
    expect(flow.getPhase()).toBe("playing");
    flow.markChapterCleared(900);
    expect(flow.getPhase()).toBe("victory");
    expect(phases).toEqual(["interlude", "playing", "chapter_cleared", "playing", "victory"]);
  });

  it("installs and tears down window TestHarness cleanly", async () => {
    const fakeGlobal: Record<string, unknown> = {};
    const game = new HarnessTestGame({ headless: true, autoStart: false });
    game.initSync();

    const harness = installWindowTestHarness(game, fakeGlobal, "__juego");
    expect(fakeGlobal.__juego).toBe(harness);

    harness.setInput({ attack: true });
    const state = harness.step(1 / 60, 3);
    expect(state.score).toBe(30);
    expect(harness.getState().tick).toBe(3);

    await harness.restart(99);
    expect(harness.getState().tick).toBe(0);

    harness.dispose();
    expect(fakeGlobal.__juego).toBeUndefined();
    game.destroy();
  });
});
