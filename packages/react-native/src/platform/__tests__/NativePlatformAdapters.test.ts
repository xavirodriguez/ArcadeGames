import { VersionedStore } from "@arcadekernel/core";
import {
  createAsyncStorageAdapter,
  createNativeAppLifecycleAdapter,
  createNativeHapticsAdapter,
} from "../NativePlatformAdapters";

describe("NativePlatformAdapters", () => {
  it("integrates createAsyncStorageAdapter with VersionedStore", async () => {
    const map = new Map<string, string>();
    const asyncStorage = {
      getItem: async (k: string) => map.get(k) ?? null,
      setItem: async (k: string, v: string) => {
        map.set(k, v);
      },
      removeItem: async (k: string) => {
        map.delete(k);
      },
    };

    const store = new VersionedStore({
      key: "profile",
      version: 1,
      schema: {
        parse: (input: unknown) => {
          const rec = input as { name?: unknown };
          if (typeof rec?.name !== "string") throw new Error("invalid");
          return { name: rec.name };
        },
      },
      adapter: createAsyncStorageAdapter(asyncStorage),
    });

    expect(await store.load()).toEqual({ ok: false, reason: "missing" });
    expect(await store.save({ name: "Nova" })).toEqual({ ok: true, value: { name: "Nova" } });
    expect(await store.load()).toEqual({ ok: true, value: { name: "Nova" } });
    expect(await store.remove()).toEqual({ ok: true, value: undefined });
    expect(await store.load()).toEqual({ ok: false, reason: "missing" });
  });

  it("wires AppState and AccessibilityInfo in createNativeAppLifecycleAdapter", async () => {
    let onAppState: ((state: string) => void) | undefined;
    let onReduceMotion: ((enabled: boolean) => void) | undefined;
    const removeAppState = jest.fn();
    const removeReduceMotion = jest.fn();

    const adapter = createNativeAppLifecycleAdapter({
      appState: {
        currentState: "active",
        addEventListener: (_type, listener) => {
          onAppState = listener;
          return { remove: removeAppState };
        },
      },
      accessibilityInfo: {
        isReduceMotionEnabled: async () => true,
        addEventListener: (_event, listener) => {
          onReduceMotion = listener;
          return { remove: removeReduceMotion };
        },
      },
    });

    await Promise.resolve();
    expect(adapter.prefersReducedMotion()).toBe(true);

    onReduceMotion?.(false);
    expect(adapter.prefersReducedMotion()).toBe(false);

    let bg = 0;
    let fg = 0;
    adapter.onBackground(() => bg++);
    adapter.onForeground(() => fg++);

    onAppState?.("background");
    onAppState?.("inactive"); // duplicate background ignored
    expect(bg).toBe(1);

    onAppState?.("active");
    expect(fg).toBe(1);

    adapter.dispose?.();
    expect(removeAppState).toHaveBeenCalledTimes(1);
    expect(removeReduceMotion).toHaveBeenCalledTimes(1);
  });

  it("maps semantic cues to expo-haptics methods", () => {
    const selectionAsync = jest.fn(async () => undefined);
    const impactAsync = jest.fn(async () => undefined);
    const notificationAsync = jest.fn(async () => undefined);

    const adapter = createNativeHapticsAdapter({
      ImpactFeedbackStyle: { Light: "L", Medium: "M", Heavy: "H" },
      NotificationFeedbackType: { Success: "S", Warning: "W", Error: "E" },
      selectionAsync,
      impactAsync,
      notificationAsync,
    });

    expect(adapter.isSupported()).toBe(true);
    adapter.trigger("tap");
    adapter.trigger("fire_light");
    adapter.trigger("graze");
    adapter.trigger("fire_heavy");
    adapter.trigger("boost");
    adapter.trigger("impact_heavy");
    adapter.trigger("victory");
    adapter.trigger("warning");

    expect(selectionAsync).toHaveBeenCalledTimes(1);
    expect(impactAsync).toHaveBeenNthCalledWith(1, "L");
    expect(impactAsync).toHaveBeenNthCalledWith(2, "L");
    expect(impactAsync).toHaveBeenNthCalledWith(3, "M");
    expect(impactAsync).toHaveBeenNthCalledWith(4, "M");
    expect(impactAsync).toHaveBeenNthCalledWith(5, "H");
    expect(notificationAsync).toHaveBeenNthCalledWith(1, "S");
    expect(notificationAsync).toHaveBeenNthCalledWith(2, "W");

    adapter.setEnabled?.(false);
    adapter.trigger("tap");
    expect(selectionAsync).toHaveBeenCalledTimes(1);

    expect(createNativeHapticsAdapter(null).isSupported()).toBe(false);
  });
});
