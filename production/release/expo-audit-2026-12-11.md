# Expo/EAS Configuration Audit — 2026-12-11

**Auditor:** release-engineer agent
**Scope:** Three release targets — Asteroids, Platformer, Micro Racers
**Mode:** Audit only. No files modified except this report.

## 1. Configuration audit per GAME_ID

Verified by running `EXPO_PUBLIC_GAME_ID=<id> npx expo config --type public` for each target. All three produce independent, distinct identities.

| Field | Asteroids | Platformer | Micro Racers (racing) |
|---|---|---|---|
| `name` | Asteroids | Platformer | Micro Racers |
| `slug` | asteroids | platformer | racing |
| `scheme` | tinyaster-asteroids | tinyaster-platformer | tinyaster-racing |
| `android.package` | com.ensable.asteroids | com.ensable.platformer | com.ensable.racing |
| `ios.bundleIdentifier` | com.ensable.asteroids | com.ensable.platformer | com.ensable.racing |
| `extra.gameId` | asteroids | platformer | racing |
| `extra.usesNetwork` | false | false | false |
| `extra.usesSound` | true | true | true |
| `orientation` | landscape | landscape | landscape |
| `eas.projectId` | 73fa3f33-9fb8-472b-a676-868aaac4e963 (fallback) | same (fallback) | same (fallback) |
| `icon` / `adaptiveIcon` / `splash` / `favicon` | fallback to `./public/images/*` (assets/icons/* missing) | same fallback | same fallback |

**Conclusion:** `EXPO_PUBLIC_GAME_ID` correctly drives independent name/slug/scheme/package/bundleId/gameId per target. No identity collision between the three release products.

**Caveat:** None of the three manifests defines `easProjectId`, so `manifest.easProjectId ?? ARCADE_EAS_PROJECT_ID` resolves to the shared arcade project id for all three. The release-targets.json records `easProjectId` only for asteroids, but the manifest layer does not carry it. See blockers B-EAS-1.

## 2. app.json vs app.config.ts conflict

- Both `app.json` and `app.config.ts` exist at repo root.
- `app.config.ts` documents its own intent: "Sustituye app.json: renombra app.json → app.json.bak y deja este archivo en la raíz."
- Expo precedence: when `app.config.ts` exists, it is evaluated and receives the parsed `app.json` as the base `config` argument. `app.config.ts` does `{ ...config, ...singleGameConfig(manifest) }`, so top-level fields are overridden but nested/unknown fields from `app.json` can still bleed through (e.g. the shared `extra.eas.projectId`, router, owner).
- Risk: drift between two sources of truth; stale `app.json` values (name "asteroides", slug "asteroids", scheme "asteroides", bundle id com.ensable.asteroids) can confuse tooling that reads `app.json` directly (EAS dashboard, `expo config` without the env var, some CI), producing an "arcade" identity instead of the selected game.
- Recommendation: follow the documented migration — rename `app.json` → `app.json.bak` (or delete) so `app.config.ts` is the sole source. If retention is desired, keep `app.json` minimal/empty or strip identity fields. Do not leave both populated with conflicting identity data. No change made in this audit.

## 3. EAS project strategy recommendation

Current state: single shared EAS project id `73fa3f33-9fb8-472b-a676-868aaac4e963` for all targets (arcade + 3 games). `eas.json` has only generic profiles (development/preview/production) with no per-game channels or project scoping.

Recommendation: **one EAS project per release target** (asteroids, platformer, micro-racers), each with its own `easProjectId` recorded in the manifest AND in `release-targets.json`. Rationale:
- Independent app store listings require distinct bundle ids (already present) but EAS project scoping per app avoids cross-target update contamination.
- OTA updates (`updates.enabled`, channel production) must not push an asteroids update to a platformer binary.
- Separate projects give clean build history, credentials, and submission metadata per product.

Short-term acceptable: keep shared project only while targets remain NOT VERIFIED, but assign distinct `easProjectId` values before any production submission. Requires creating 3 EAS projects and updating manifests + release-targets.json. Blocker B-EAS-1.

## 4. Entrypoint verification

`release-targets.json` declares:
- asteroids → `src/app/asteroids/index.tsx`
- platformer → `src/app/platformer/index.tsx`
- racing → `src/app/racing/index.tsx`

Verified:
- Each route file's default export is the game screen for that game (`AsteroidsScreen`/`PlatformerScreen`/`RacingScreen`).
- Each `_layout.tsx` declares a single `Stack.Screen name="index"` for its game (title set per game).
- Each screen instantiates only its own game (`useAsteroidsGame` / `usePlatformerGame` / `useRacingGame`) and renders its own `CanvasRenderer` + controls.
- No cross-game imports between the three entrypoints were found in the audited files.

Caveat: the full asteroids `index.tsx` is large and was only spot-checked at the head; deeper verification (that it does not also mount the arcade menu/router) is out of scope for this audit and should be confirmed by smoke tests. NOT VERIFIED without execution.

## 5. Networking dependency audit — racing (single-player)

Scope: `src/games/racing`, `src/hooks/useRacingGame.ts`, `src/app/racing`.

Findings:
- `useRacingGame` calls `useGame(RacingGame, false, ...)` → `isMultiplayer = false`. Single-player path.
- `RacingGame` implements `INetworkGame` and constructs a `NetworkController` + `NetworkManager.registerGame(..., { transport: isMultiplayer ? undefined : new NullTransport() })`. In single-player, transport is `NullTransport`, so no socket/HTTP traffic.
- `LocalPredictionSystem` and `RemoteInterpolationSystem` are registered only inside `if (this._config.isMultiplayer && this.networkManager)`. Single-player does not register them.
- No `fetch(`, `Colyseus`/`colyseus` references in racing code or its hook.
- `usesNetwork: false` in manifest and release-targets.json is consistent with runtime behavior for v1 single-player (vs AI). Multiplayer head-to-head is out of v1 scope per release-targets notes.

Conclusion: racing single-player runtime does not depend on networking. The network scaffolding remains in code for potential future multiplayer but is inert (NullTransport) in the v1 build. No blocker for single-player release from a networking standpoint, but the unused network code path increases bundle/test surface.

## 6. Technical blockers

- B-EAS-1 (HIGH): No distinct `easProjectId` for platformer and racing; all three fall back to the shared arcade project id. Manifests lack `easProjectId` entirely. Must create per-game EAS projects before production submission.
- B-ICON-1 (HIGH): `assets/icons/` directory does not exist. All manifest icon paths (`./assets/icons/<game>.png`, `-adaptive`, `-splash`) resolve via `resolveIcon` to fallback arcade icons (`./public/images/icon.png`, etc.). Single-game builds would ship with the arcade icon. Blocks store submission identity.
- B-CONFIG-1 (MED): `app.json` and `app.config.ts` both present with conflicting identity data. Migration to `.bak` not performed. Risk of wrong identity in tooling that reads `app.json` directly.
- B-GDD-1 (MED): Platformer GDD status is "PENDIENTE" (not approved) per release-targets.json. Blocks design-gated release.
- B-VERIFY-1 (MED): All platform entries in release-targets.json are `NOT VERIFIED`. No build has been executed/verified for any target on web/android/ios.
- B-ASSET-1 (LOW): Asset manifests for all three targets report status UNKNOWN / no required assets listed; asset audit pending.
- B-NET-1 (LOW/INFO): Racing retains inert network scaffolding (NetworkController/NullTransport) in single-player. Not a release blocker but adds surface; consider gating behind `isMultiplayer` constructor flag or removing for v1.

## 7. What was NOT verified (no execution)

- Actual EAS builds for any target (web/android/ios) — not run.
- Icon file existence beyond filesystem check (no assets/icons dir).
- Runtime smoke test of each entrypoint starting its own game directly.
- OTA update channel isolation.

No builds declared as verified. Status remains NOT VERIFIED per release-targets.json.