# Asteroids Android start-menu layout — investigation and corrective change

Date: 2026-12-25
Repository: `xavirodriguez/ArcadeGames`
Base: `master`
Implementation branch: `fix/asteroids-mobile-start-menu-layout`
Scope: Asteroids start screen; no gameplay, viewport, or renderer changes.

## Executive finding

The screenshot's fragmented labels have a confirmed component-level cause. The Asteroids start screen applies the shared `sharedScreenStyles.startButton` to four compact selector buttons. That shared style sets `paddingHorizontal: spacing.xxxl`; `spacing.xxxl` is **64 logical dp on each side**. Each selector button also has `maxWidth: 160`. At that maximum width, horizontal padding consumes 128 dp and leaves only 32 dp for the text. This directly explains labels such as `CLÁSICO` and `MOD ICEBERG` wrapping into several lines. It is not evidence of an Android pixel-ratio or Canvas/Skia defect.

A separate, confirmed vertical-layout weakness explains clipping: the start screen places a tall stack of controls directly inside `GameScreen`. `GameScreen` centers children in a flex container but does not provide a scrollable content region. When the content stack exceeds the usable landscape height, its top or bottom can extend beyond the visible area. The Daily Challenge banner is part of this stack.

## Evidence from current source

- `src/app/asteroids/index.tsx`: `StartScreen` renders the mode and visual selectors. All four `TouchableOpacity` controls combine `flex: 1`, `maxWidth: 160`, and the shared `startButton` style. Their labels used ordinary wrapping `Text` with no one-line fitting behavior.
- `src/styles/SharedGameScreenStyles.ts`: `startButton.paddingHorizontal` is `spacing.xxxl`.
- `src/theme/spacing.ts`: `spacing.xxxl = 64`.
- `src/components/ui/GameScreen.tsx`: the root uses `flex: 1`, `alignItems: "center"`, and `justifyContent: "center"`; its children are not placed in a scroll container.
- `src/components/DailyChallengeBanner.tsx`: the daily action is an ordinary in-flow component in the Asteroids start-screen stack.
- `app.json`: the application requests landscape orientation. This does not alter React Native's logical-dp layout contract.

The geometry is direct: a 160 dp selector width minus 64 dp left and 64 dp right padding leaves 32 dp of text content width. The vertical failure follows from a non-scrollable centered stack whose total intrinsic height can exceed the parent height.

## Dimension contract findings

| Layer | Finding |
|---|---|
| Physical display | Not directly measured on the supplied Android device in this repository session. |
| Android app window | No evidence currently establishes an incorrect native window size. |
| Safe area | `GameScreen` reads `useSafeAreaInsets()` and applies its values as padding. Insets are not independently added by the Asteroids menu. Device-specific native inset values still require emulator/device capture. |
| React Native layout | Uses logical layout units (dp on Android). The confirmed defect is internal component padding and vertical overflow, not a demonstrated dp-to-pixel conversion failure. |
| Logical game viewport | Not used to size the pre-game Asteroids `StartScreen`. |
| Canvas / Skia surface | Not mounted on the pre-game start screen. It cannot be the cause of the selector-label wrapping shown there. |
| Text layout | Confirmed constrained by excessive button padding; corrected with compact horizontal padding and one-line auto-fit. |
| Scaling | No additional scale multiplier is introduced by this correction. |

## Corrective implementation

1. Override the compact selector buttons' inherited 64 dp horizontal padding with the existing 8 dp spacing token and allow their width to shrink within the row.
2. Keep selector labels to one line and allow React Native to fit the font down to 85% only when the available width requires it.
3. Put the Asteroids start-screen content into a full-width vertical `ScrollView`, with a flex-growing centered content container. Normal-height layouts remain centered; short landscape layouts can scroll to the lower actions rather than clipping them.
4. Keep this change local to Asteroids. Do not modify the shared `GameScreen`, `GameLayoutShell`, viewport contracts, camera transforms, or renderers without evidence of a shared defect.

## Regression coverage

`e2e/asteroids-start-layout.spec.ts` checks portrait, compact landscape, and 16:9, 18:9, 19.5:9, 20:9, and 21:9 viewports. It asserts one rendered line for the two labels from the screenshot, no horizontal page overflow, and that the start-action row can be scrolled fully inside the menu viewport. A separate case changes the viewport from portrait to landscape while the screen is mounted.

These are React Native Web / Playwright geometry tests. They do not substitute for a native Android emulator run, native safe-area inset verification, or a physical-device capture.

## Cross-game impact

- Confirmed affected screen: Asteroids pre-game start menu.
- Shared exposure: other games also consume `GameScreen` and `sharedScreenStyles.startButton`, but this PR does not change those consumers. Their layouts require separate verification before any shared change.
- Geometry Wars, OutRun, and Shogun gameplay surfaces are not modified.
- No changes to gameplay state, ECS, deterministic simulation, Canvas/Skia parity, or game-specific configuration.

## Validation status

Not run in the GitHub source-editing environment: `pnpm run check`, `pnpm run ci`, `pnpm run test:ci`, Jest, Playwright, Android build, and emulator/device validation. The PR must remain draft until these are executed in a checkout and the native landscape screen is verified.

## Remaining risks

1. The supplied screenshot's exact Android logical window dimensions, density, font scale, and safe-area insets were not available as runtime telemetry.
2. Native Android text metrics can differ from Chromium; the Playwright test is a regression guard, not native proof.
3. Other games using the same oversized shared button style may have similar text constraints; this change intentionally does not alter them.
