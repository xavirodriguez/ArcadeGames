/**
 * Platform-agnostic clipboard and share/seed deep-link utilities.
 * @packageDocumentation
 */

/**
 * Minimal clipboard adapter for copying replay codes, seeds, or share URLs.
 * @public
 */
export interface ClipboardAdapter {
  copyText(text: string): Promise<boolean>;
  readText?(): Promise<string | null>;
}

/**
 * Minimal seed deep-link adapter for reading `?seed=` / custom scheme params and building share links.
 * @public
 */
export interface DeepLinkSeedAdapter {
  getInitialSeedParam(): number | null;
  buildShareUrl(seed: number, extraParams?: Readonly<Record<string, string>>): string;
}

/**
 * Parses a positive finite integer seed string from a query param, returning `null` if invalid.
 * @public
 */
export function parseSeedParam(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!/^-?\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed)) return null;
  return parsed >>> 0;
}

/**
 * Builds a share URL containing `?seed=<seed>` and any extra query parameters.
 * @public
 */
export function appendSeedQueryParams(
  baseUrl: string,
  seed: number,
  extraParams?: Readonly<Record<string, string>>
): string {
  const normalizedSeed = seed >>> 0;
  const pairs: string[] = [`seed=${encodeURIComponent(String(normalizedSeed))}`];
  if (extraParams) {
    const keys = Object.keys(extraParams).sort();
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      pairs.push(`${encodeURIComponent(k)}=${encodeURIComponent(extraParams[k])}`);
    }
  }
  const sep = baseUrl.includes("?") ? "&" : "?";
  return `${baseUrl}${sep}${pairs.join("&")}`;
}

/**
 * Creates a Web {@link ClipboardAdapter} backed by `navigator.clipboard`.
 * Returns `false` / `null` gracefully in unsupported or restricted environments.
 * @public
 */
export function createWebClipboardAdapter(
  clipboard?: { writeText?(text: string): Promise<void>; readText?(): Promise<string> } | null
): ClipboardAdapter {
  const target =
    clipboard !== undefined
      ? clipboard
      : typeof globalThis !== "undefined" && "navigator" in globalThis
        ? ((globalThis as { navigator?: { clipboard?: { writeText?(text: string): Promise<void>; readText?(): Promise<string> } } }).navigator?.clipboard ?? null)
        : null;

  return {
    async copyText(text: string): Promise<boolean> {
      if (!target || typeof target.writeText !== "function") return false;
      try {
        await target.writeText(text);
        return true;
      } catch {
        return false;
      }
    },
    async readText(): Promise<string | null> {
      if (!target || typeof target.readText !== "function") return null;
      try {
        return await target.readText();
      } catch {
        return null;
      }
    },
  };
}

/**
 * Creates a Web {@link DeepLinkSeedAdapter} reading `location.search` and building share URLs from `location.origin + location.pathname`.
 * @public
 */
export function createWebDeepLinkSeedAdapter(
  locationLike?: { search?: string; origin?: string; pathname?: string } | null
): DeepLinkSeedAdapter {
  const loc =
    locationLike !== undefined
      ? locationLike
      : typeof globalThis !== "undefined" && "location" in globalThis
        ? ((globalThis as { location?: { search?: string; origin?: string; pathname?: string } }).location ?? null)
        : null;

  return {
    getInitialSeedParam(): number | null {
      const search = loc?.search;
      if (!search) return null;
      const query = search.startsWith("?") ? search.slice(1) : search;
      const pairs = query.split("&");
      for (let i = 0; i < pairs.length; i++) {
        const [rawKey, rawVal] = pairs[i].split("=");
        if (rawKey === "seed") {
          return parseSeedParam(rawVal ? decodeURIComponent(rawVal) : null);
        }
      }
      return null;
    },
    buildShareUrl(seed: number, extraParams?: Readonly<Record<string, string>>): string {
      const base = `${loc?.origin ?? ""}${loc?.pathname ?? "/"}`;
      return appendSeedQueryParams(base, seed, extraParams);
    },
  };
}
