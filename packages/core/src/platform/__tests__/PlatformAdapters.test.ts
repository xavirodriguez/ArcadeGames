import { bindLifecycleToLoop } from "../AppLifecycle";
import { NullHapticsAdapter, createHapticsAdapterFromDevice } from "../HapticsAdapter";
import { createWebAppLifecycleAdapter, createWebHapticsAdapter } from "../WebPlatformAdapters";

describe("Platform lifecycle and haptics adapters", () => {
  it("auto-pauses and resets input on background without overriding manual pause", () => {
    const bg = new Set<() => void>();
    const fg = new Set<() => void>();
    const lifecycle = {
      onBackground: (fn: () => void) => {
        bg.add(fn);
        return () => bg.delete(fn);
      },
      onForeground: (fn: () => void) => {
        fg.add(fn);
        return () => fg.delete(fn);
      },
      prefersReducedMotion: () => false,
    };

    let paused = false;
    let pauses = 0;
    let resumes = 0;
    let resets = 0;

    const unbind = bindLifecycleToLoop(
      lifecycle,
      {
        isPaused: () => paused,
        pause: () => {
          paused = true;
          pauses++;
        },
        resume: () => {
          paused = false;
          resumes++;
        },
      },
      { onResetInput: () => resets++ }
    );

    // Active -> background -> foreground
    bg.forEach((fn) => fn());
    expect(paused).toBe(true);
    expect(pauses).toBe(1);
    expect(resets).toBe(1);

    fg.forEach((fn) => fn());
    expect(paused).toBe(false);
    expect(resumes).toBe(1);

    // Manual pause -> background -> foreground must stay paused
    paused = true;
    bg.forEach((fn) => fn());
    fg.forEach((fn) => fn());
    expect(paused).toBe(true);
    expect(resumes).toBe(1);

    unbind();
    expect(bg.size).toBe(0);
    expect(fg.size).toBe(0);
  });

  it("handles web visibility, blur/focus, reduced motion, and dispose safely", () => {
    const docListeners = new Map<string, Set<() => void>>();
    const winListeners = new Map<string, Set<() => void>>();
    const doc = {
      visibilityState: "visible",
      addEventListener: (type: string, fn: () => void) => {
        (docListeners.get(type) ?? docListeners.set(type, new Set()).get(type)!).add(fn);
      },
      removeEventListener: (type: string, fn: () => void) => {
        docListeners.get(type)?.delete(fn);
      },
    };
    const win = {
      addEventListener: (type: string, fn: () => void) => {
        (winListeners.get(type) ?? winListeners.set(type, new Set()).get(type)!).add(fn);
      },
      removeEventListener: (type: string, fn: () => void) => {
        winListeners.get(type)?.delete(fn);
      },
      matchMedia: () => ({ matches: true }),
    };

    const adapter = createWebAppLifecycleAdapter({ document: doc, window: win });
    let bgCount = 0;
    let fgCount = 0;
    adapter.onBackground(() => bgCount++);
    adapter.onForeground(() => fgCount++);

    expect(adapter.prefersReducedMotion()).toBe(true);

    doc.visibilityState = "hidden";
    docListeners.get("visibilitychange")?.forEach((fn) => fn());
    // Repeated blur while hidden must not double-fire
    winListeners.get("blur")?.forEach((fn) => fn());
    expect(bgCount).toBe(1);

    // Focus while still hidden must not resume
    winListeners.get("focus")?.forEach((fn) => fn());
    expect(fgCount).toBe(0);

    doc.visibilityState = "visible";
    docListeners.get("visibilitychange")?.forEach((fn) => fn());
    expect(fgCount).toBe(1);

    adapter.dispose?.();
    expect(docListeners.get("visibilitychange")?.size).toBe(0);
    expect(winListeners.get("blur")?.size).toBe(0);
  });

  it("bridges web haptics, legacy IHapticDevice, and NullHapticsAdapter", () => {
    const vibrate = jest.fn(() => true);
    const webHaptics = createWebHapticsAdapter({ navigator: { vibrate } });
    expect(webHaptics.isSupported()).toBe(true);
    webHaptics.trigger("impact_heavy");
    expect(vibrate).toHaveBeenCalledWith(40);
    webHaptics.setEnabled?.(false);
    webHaptics.trigger("tap");
    expect(vibrate).toHaveBeenCalledTimes(1);

    const unsupported = createWebHapticsAdapter({ navigator: null });
    expect(unsupported.isSupported()).toBe(false);
    expect(() => unsupported.trigger("tap")).not.toThrow();

    const legacy = { vibrate: jest.fn() };
    const fromLegacy = createHapticsAdapterFromDevice(legacy);
    fromLegacy.trigger("victory");
    expect(legacy.vibrate).toHaveBeenCalledWith("success");

    const nullAdapter = new NullHapticsAdapter();
    expect(nullAdapter.isSupported()).toBe(false);
    expect(() => nullAdapter.trigger("warning")).not.toThrow();
  });
});
