---
type: adr
status: accepted
owner: architecture
date: 2026-12-28
---

# ADR-026: App-owned localization

## Status

Accepted

## Context

ArcadeKernel runs the same game simulation in client and headless environments. The simulation must remain deterministic and independent from React, React Native, Expo storage, navigation, and application presentation.

The application already provides a localization system:

- `src/services/I18nService.ts` owns the current `Locale` (`"en" | "es"`) and persists the selection through AsyncStorage using `settings:locale`.
- The service starts with English as its default locale and loads a previously saved supported locale during initialization.
- `src/hooks/useTranslation.ts` exposes the selected locale, the typed translation dictionary, and language-change operations to React components.
- `src/locales/en.ts` and `src/locales/es.ts` hold the application dictionaries.
- Game-specific presentation strings are grouped into namespaces such as `shogunHud` and `streetsHud`.

The i18n service and hook depend on application/runtime facilities. Importing them into `@arcadekernel/core` or the pure game simulation would couple the kernel to a client platform and make headless execution less reliable.

## Decision

**Localization is owned by the application composition and presentation layers. The engine and game simulation remain language-agnostic.**

This is a mandatory contract for every game built on ArcadeKernel, not an optional convention.

### 1. Ownership and dependency boundaries

| Area | Localization responsibility |
| --- | --- |
| `packages/core` / `@arcadekernel/core` | No locale, translation, React, React Native, or app-i18n dependency. |
| `packages/games` / `src/games` simulation | Emits stable state, identifiers, enums, and data. Never owns translated UI text or resolves a locale. |
| `src/services/I18nService.ts` | Owns the selected supported locale and persistence. |
| `src/hooks/useTranslation.ts` | Exposes translations to React composition/presentation code. |
| `src/locales/en.ts`, `src/locales/es.ts` | Own the localized player-facing strings. |
| `src/app/<game>/index.tsx` | Composition root: obtains translations and passes them down. |
| Game presentation components | Render localized strings supplied through props or an explicitly defined presentation resource. Shared app-level widgets may use the hook for their own generic copy. |

No production module inside `packages/*/src` or game-domain/simulation code under `src/games/**` may import `I18nService`, `useTranslation`, locale dictionaries, or i18n libraries. Tests may import locale dictionaries to assert localization contracts. Application routes are the composition boundary for game-specific text. Existing shared app widgets under `src/components` may use `useTranslation` for generic copy; new game-specific components should receive localized strings through props, and legacy game-specific hook usage in that folder should be migrated when those components are changed.

### 2. Translation data contract

Every player-facing string must live in the locale dictionaries, not as a hardcoded UI label in a game component or presentation system.

Each game owns a distinct namespace. Use a consistent, game-specific name, for example:

- `shogunHud`
- `streetsHud`
- `<game>Hud`

For each namespace:

1. Add the same nested key paths to `src/locales/en.ts` and `src/locales/es.ts`.
2. Translate the value; do not copy the source-language text as a silent fallback.
3. Preserve interpolation placeholders exactly (for example, both languages must define the same `{gameId}` placeholder).
4. Cover HUD, title/menu screens, pause/results overlays, instructions, accessibility labels, settings, and other player-facing messages.
5. Keep shared generic strings in the existing shared namespace where appropriate; do not duplicate them under every game.

The dictionary shape is inferred from `typeof en` by `TranslationDict`. Treat the English and Spanish dictionaries as one typed contract; do not weaken the type with broad casts to work around missing keys.

### 3. App-to-game presentation flow

The route for a game obtains the dictionary:

```tsx
export default function ExampleGameScreen() {
  const { t } = useTranslation();

  // Compose the simulation and pass localized strings to presentation.
  return <ExampleGameView strings={t.exampleGameHud} />;
}
```

A presentational component receives the strings explicitly:

```tsx
interface ExampleGameViewProps {
  strings: {
    score: string;
    pause: string;
  };
}

function ExampleGameView({ strings }: ExampleGameViewProps) {
  return (
    <>
      <Text>{strings.score}</Text>
      <Text>{strings.pause}</Text>
    </>
  );
}
```

When an existing ECS presentation system reads its labels through a World resource, the app entrypoint may inject a presentation-only resource after obtaining the translations. Follow the established pattern, for example:

```ts
game.getWorld().setResource("StreetsHudStrings", t.streetsHud);
```

That resource is presentation data only. It must not be read by gameplay systems, affect state transitions or simulation decisions, or become part of deterministic snapshots, hashes, replay/rollback state, or network payloads. World resources are excluded from snapshots unless explicitly registered; never register a localization resource through the snapshot-resource API. Prefer typed resource contracts over ad-hoc casts. Do not introduce a World resource merely to avoid passing ordinary component props.

### 4. Simulation output and identifiers

Simulation code may expose stable identifiers that presentation maps to localized text:

- enum/state identifiers such as `"captured"`, `"timeout"`, or `"boss_defeated"`;
- numeric IDs or stable content keys;
- structured gameplay values such as score, remaining time, level, or objective progress.

It must not return English/Spanish display labels, choose translations, read the current locale, or use localized strings as machine-readable IDs. Presentation resolves an identifier through the appropriate locale namespace.

### 5. Game registration and menu labels

A game exposed by the application menu must:

1. Register its definition through the existing `GameDefinitionRegistry` path.
2. Have a matching `menu.<key>` entry in both `en.ts` and `es.ts`.
3. Use that key in the application menu rather than hardcoding a title.

A game that is intentionally not exposed in the menu does not need a menu entry, but all player-facing text inside that game still follows this ADR.

### 6. Required verification

Every change that adds or modifies game-facing text must verify:

- English and Spanish contain identical nested key paths for the new or changed namespace.
- Interpolation placeholders match between the languages.
- No visible UI string remains hardcoded in the changed presentation surface.
- The game entrypoint obtains translations with `useTranslation()` and supplies them to the relevant presentation components/resources.
- The menu key and `GameDefinitionRegistry` registration exist when the game appears in the menu.
- Tests cover localization structure and the relevant presentation flow.

Run:

```bash
pnpm run check:i18n-contract
pnpm run check:agent-guardrails
```

The `check:i18n-contract` guard scans production source under `packages/**` and `src/games/**` (excluding tests) for forbidden localization imports and checks locale key paths. It does not scan shared app widgets under `src/components`. The existing `scripts/release-gate.ts` checks that the actual game entrypoint contains `useTranslation` when the locale infrastructure exists. This is a minimum integration signal only; it does not detect every hardcoded string or prove complete namespace parity. It does not replace the contract guard, targeted tests, or review.

### 7. Existing locale-schema debt

The current dictionaries contain known historical key drift in the `missions` namespace. The i18n guard preserves this baseline as an explicit ratchet, so existing applications are not made newly red while new drift is blocked.

- Present in `en.ts` but missing from `es.ts`: `missions.doble_amenaza.{title,description}` and `missions.escudo_ofensivo.{title,description}`.
- Present in `es.ts` but missing from `en.ts`: `missions.chaos_king.{title,description}`, `missions.extreme_survival.{title,description}`, `missions.close_hunt.{title,description}`, `missions.against_clock.{title,description}`, `missions.mult_master.{title,description}`, `missions.precision_pressure.{title,description}`, `missions.core_hunter.{title,description}`, `missions.ghost_ship.{title,description}`, `missions.space_dancer.{title,description}`, `missions.double_threat.{title,description}`, `missions.perfect_shield.{title,description}`, `missions.offensive_shield.{title,description}`, `missions.completed`, `missions.failed`, and `missions.title_label`.

These exceptions are temporary compatibility debt, not a pattern to copy. Repair them by aligning the actual mission identifiers and providing both translations, then remove the corresponding entries from the guard's legacy exception list. Do not add new exception paths without an approved architectural decision.

## Consequences

### Positive

- Core, game simulation, and headless server execution remain independent of the app's selected locale.
- Language changes affect presentation without changing deterministic gameplay state.
- All games share one localization lifecycle and dictionary structure.
- Agents have an explicit implementation pattern and a CI-enforced boundary/parity ratchet.

### Trade-offs

- The application composition layer must pass localized strings explicitly.
- New game namespaces require updates in both language dictionaries and tests.
- Existing mission-key drift remains visible as documented debt until repaired.

## Related decisions

- [ADR-007: Module Boundaries](ADR-007-module-boundaries.md)
- [ADR-015: Games Simulation Package](ADR-015-games-simulation-package.md)
- [ADR-025: Architecture Governance](ADR-025-architecture-governance.md)
