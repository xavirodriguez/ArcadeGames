# ADR-009 — Unified `AssetSource` contract across asset providers and loader

**Date:** 2026-12-17
**Status:** Accepted (Phase 1, Wave 2 — P1)

## Context

The asset boundary disagrees about what a resource source is:

- `IAssetProvider` (`packages/core/src/assets/AssetLoader.ts`) declares
  `loadImage/loadAudio/loadFont/load?(path: string)`.
- `WebAssetProvider` (`packages/core/src/assets/WebAssetProvider.ts`) declares
  every method as `path: string | unknown` (a union that collapses to `unknown`)
  and re-derives locators per method (`uri || localUri || src || default`,
  audio only `default`, etc.).
- `AssetDescriptorSchema.path` is `z.unknown()`; `AssetLoader` bridges it with
  four `asset.path as string` assertions.
- `NativeAssetProvider` and `ExpoAssetProvider` (`src/providers/ExpoAssetProvider.ts`)
  accept different runtime shapes, including Expo module IDs (numbers) and
  `{ uri | localUri | src | default }` descriptors, and `ExpoAssetProvider`
  passes `path as any` to `Font.loadAsync`.
- ADR-008 introduced `AudioAssetSource` for audio sources with the shape native
  audio resolution actually accepts (`string | number | { uri | path | source }`).

Each backend and the schema disagree, so the declared contract is either
`unknown` (no safety) or `string` (lies about module IDs and descriptors).

## Decision

1. **One shared type** in `packages/core/src/assets/AssetTypes.ts`:

   ```ts
   export type AssetSource =
     | string
     | number
     | {
         uri?: string | number;
         localUri?: string | number;
         src?: string | number;
         default?: string | number;
         path?: string | number;
         source?: string | number;
       };
   ```

   It represents the union of shapes actually handled by web and native
   providers (path/URI strings, bundler module IDs, import objects).
2. **Audio aliases assets.** `AudioAssetSource` in `AudioTypes.ts` becomes an
   alias of `AssetSource`; `resolveNativeAudioSource`'s object lookup covers
   the shared descriptor keys (`uri | localUri | path | src | source | default`).
3. **Schema validates the union.** Add `AssetSourceSchema` (Zod union for
   string, number, and the descriptor object with optional string-or-number
   locator keys) and use it for `AssetDescriptorSchema.path`
   (`AssetDescriptor.path: AssetSource`). Non-source values (null, booleans,
   arbitrary objects without locators) are rejected instead of accepted silently.
4. **Provider interface and implementations** use `source: AssetSource` for all
   methods; `WebAssetProvider` normalizes via one typed helper instead of
   per-method `string | unknown` branches; `NativeAssetProvider` and
   `ExpoAssetProvider` accept the same union with no `any` casts.
   Documented behavior: web has no module IDs, so numeric/descriptor sources
   resolve to their locator string (or fall back as today).
5. **Loader removes assertions**: `AssetLoader` passes `asset.path` directly to
   providers; the four `as string` casts disappear.
6. **`StoryPackageLoader.load(source: string | unknown)`** is simplified to
   `load(source: unknown)` (the union is meaningless; raw unvalidated content is
   genuinely unknown), JSDoc keeps the accepted shapes (path, JSON string, raw
   object). No behavior change.
7. **Tests**: contract test covering every implementation against all
   `AssetSource` shapes with `@ts-expect-error` negatives; schema rejects
   non-source paths; existing AssetLoader and StoryPackageLoader suites stay
   green.

## Consequences

- Positive: one source contract across schema, loader, web, native, Expo and
  audio; malformed descriptor paths fail early; casts eliminated.
- Negative: stricter `AssetDescriptorSchema.path` can reject values that were
  previously accepted without a source shape (intended fix); web now also
  accepts descriptor locators where it only accepted a subset before.

## Alternatives Considered

- **Keep per-backend unions:** rejected — recreates drift and casts.
- **`z.custom<AssetSource>()`:** rejected — types the field without runtime
  validation; the union is small enough to validate.

## Acceptance Criteria

- No `string | unknown`, `as string` (on `asset.path`), or `as any` remains on
  these boundaries.
- `WebAssetProvider`, `NativeAssetProvider`, `ExpoAssetProvider` and test
  doubles compile against `IAssetProvider` with `AssetSource`.
- Regression tests cover all `AssetSource` shapes and rejection of non-source
  descriptor paths.
- `check:agent-guardrails`, `typecheck:core`, native/app typechecks (no new
  errors), `build:core`, affected Jest suites, `docs:build` pass; `pnpm run ci`
  fails only on known pre-existing unrelated `typecheck:app` errors.