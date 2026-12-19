# Engineering Mastery Roadmap

> Status: proposed
> Scope: engineering learning and system reliability, not product commercialization.
> Audience: repository maintainers and all human/AI coding agents.
> Canonical entry point: `AGENTS.md`.

## Mission

Use Tiny Aster / ArcadeGames as a practical laboratory for becoming a stronger software engineer. Learn to reason about failures, establish contracts, measure real behavior, design maintainable systems, and prove correctness with executable evidence.

The goal is not to maximize infrastructure, dependencies, dashboards, test counts, or architectural abstraction. The goal is to understand the systems being built and make each important engineering decision explainable and verifiable.

## Learning principles

1. **Understand before abstracting.** Inspect the current implementation, reproduce the behavior, and identify the owning boundary before proposing a new subsystem or dependency.
2. **Evidence over intuition.** Distinguish observed facts, hypotheses, and unknowns. Record commands, test results, traces, and reproduction steps.
3. **Root cause over symptom.** Fix the owner of a broken contract. Do not add game-specific workarounds for shared runtime defects.
4. **Small reversible changes.** One coherent functional unit per PR; sequential PRs; no broad refactors bundled with reliability fixes.
5. **Executable memory.** A recurring defect must leave behind a regression test, static rule, validator, runtime diagnostic, or required CI check. Documentation alone is not prevention.
6. **Measure before optimizing.** Establish a baseline, profile representative workloads, change one variable, and compare results.
7. **Preserve architectural constraints.** Keep Core platform-agnostic; preserve deterministic simulation, fixed timestep, seeded gameplay randomness, typed contracts, ECS structural-mutation rules, and Canvas/Skia parity where shared behavior is involved.
8. **Learn the tool, not just install it.** Every adopted tool must answer a concrete question and have a documented reason, scope, cost, and removal/review condition.

## Working agreement for agents

Before starting any roadmap task, agents MUST:

1. Read `AGENTS.md` and `docs/agents/OPERATING_CONTRACT.md`.
2. Read this roadmap and the relevant domain ledgers / ADRs.
3. Inspect the actual implementation, types, exports, callers, tests, and CI ownership. Treat code and executable checks as the source of truth; treat docs as navigational until verified.
4. Separate observations from hypotheses. Do not assume the shared cause of similar symptoms without evidence.
5. Propose the smallest useful unit of work and its learning objective before implementing.
6. Add a regression test or executable guard for the failure class being addressed.
7. Run targeted tests while iterating and the required repository checks before completion. Report exact commands and outcomes; never claim an unexecuted check passed.
8. Update the relevant ledger / ADR / roadmap status with evidence, not merely a status assertion.
9. Do not add dependencies, vendors, telemetry uploads, or external services without a demonstrated need and explicit rationale.
10. Do not merge PRs or modify `master` directly as part of roadmap execution. Use an isolated branch and a reviewable PR.

Agents should teach through implementation: explain the underlying concept, why the chosen design fits the existing architecture, alternatives considered, and what evidence validates the result. Avoid turning every task into a tutorial essay; keep explanations concise and tied to the code.

## Roadmap overview

The phases are ordered by dependency, not by calendar date. Do not start a later phase merely because a tool is available. The current silent runtime stalls are the first investigation target.

| Phase | Discipline | Primary outcome | Exit evidence |
|---|---|---|---|
| 0 | Incident investigation | Reproducible account of runtime stalls | Reproduction matrix, timeline, evidence bundle, bounded hypotheses |
| 1 | Runtime observability | Know which runtime stage is progressing or stalled | Typed diagnostic snapshot and bounded event history |
| 2 | Reliability design | Explicit runtime health and failure policy | Tested state transitions and no swallowed critical failures |
| 3 | Testing engineering | Detect liveness regressions automatically | Headless tests, browser tests where applicable, soak test |
| 4 | Systems and concurrency | Understand event queues, scheduling, lifecycle and backpressure | Invariant tests and bounded-work guarantees |
| 5 | Performance engineering | Diagnose and improve measured bottlenecks | Reproducible profiles and before/after benchmarks |
| 6 | Engineering practice | Preserve knowledge and improve decision quality | ADRs, ledgers, CI ownership, agent instructions |

## Phase 0 — Investigate the silent stalls

**Learning objective:** practice incident response, hypothesis management, and cross-layer debugging.

Do not assume that the approximately ten-second symptom has one cause or that it is necessarily a timer. Investigate shared and game-specific paths separately.

### Work

- Build a reproduction matrix across representative games, platforms (web / React Native), and renderer backends (Canvas / Skia) where applicable.
- Record whether the main thread is responsive, whether animation frames continue, whether simulation ticks advance, whether rendering submissions/completions advance, and whether input is still consumed.
- Capture the last known successful frame, tick, lifecycle transition, queue sizes, and system execution.
- Inspect shared runtime paths first: GameLoop / FrameScheduler, ArcadeKernel and lifecycle bridges, Schedule / ECS systems, EventBus, CommandBuffer, renderer subscriptions, app focus/background handling, and asynchronous callbacks.
- Use browser Performance and Memory profiles for web reproductions; use the relevant React Native / Hermes profiling tools for native reproductions.
- Distinguish a blocked JavaScript thread from a live thread whose simulation, renderer, or lifecycle has stopped making progress.

### Deliverables

- `docs/agents/runtime-stall-investigation.md`: reproduction matrix, observations, hypotheses, ruled-out causes, traces/profiles, and next experiment.
- A minimal deterministic or repeatable regression fixture where feasible.
- No speculative runtime redesign in this phase.

### Exit criteria

An agent unfamiliar with the incident can reproduce it or understand why it is currently unreproducible, identify the last progressing subsystem, and see which hypotheses remain open.

## Phase 1 — Runtime observability

**Learning objective:** instrument a system without coupling its core to a vendor or platform.

Build only the minimum diagnostics justified by Phase 0.

### Candidate capabilities

- Typed runtime snapshot: frame ID, simulation tick, lifecycle state, last progress markers, pending work counts, and renderer progress where the renderer exposes a meaningful completion signal.
- Bounded ring buffer for recent state transitions and diagnostic events.
- Per-phase / per-system timing in development and profiling modes; avoid allocations and high-cardinality labels in hot paths.
- Monotonic time for measuring elapsed durations; do not use wall-clock time as deterministic simulation input.
- Explicit distinction between "scheduled", "submitted", and "completed". A requestAnimationFrame callback or render submission alone does not prove a frame was presented.
- Diagnostic export suitable for tests and local inspection.

### Architecture constraints

- Keep `packages/core` platform-agnostic. Platform-specific clocks, worker watchdogs, browser APIs, and native integrations belong in adapters.
- Diagnostics must not mutate ECS state or affect deterministic simulation.
- Do not add Sentry, Grafana, OpenTelemetry exporters, or a hosted backend by default. First define and test the engine's own diagnostic contract. External export can be a later adapter if it solves a real learning or debugging need.

### Exit criteria

A failing test or local reproduction can provide a bounded diagnostic snapshot showing which progress markers advanced and which stopped, without relying on console-log archaeology.

## Phase 2 — Reliability and failure semantics

**Learning objective:** design explicit state machines, failure boundaries, and recovery policies.

### Work

- Define runtime health states only after inspecting the existing lifecycle state machine. Avoid competing state machines that represent the same facts.
- Define what counts as progress for each stage and when a lack of progress is suspicious.
- Handle intentional pause, app backgrounding, debugger pauses, throttled tabs, and renderer suspension explicitly.
- Detect unhandled promise rejections and uncaught exceptions at the correct platform boundary; preserve original error and stack.
- Audit catch blocks and async callbacks for swallowed errors. Do not convert fatal errors into generic warnings.
- Decide which failures can be isolated, which require stopping the session, and which can be recovered safely. Never attempt to continue with corrupted deterministic state.
- A worker-based watchdog may detect main-thread stalls on supported platforms, but it is an adapter-specific capability, not a universal guarantee. Define behavior for platforms without independent execution.

### Exit criteria

Every classified critical failure has a deterministic, tested outcome: explicit stop, safe recovery, or surfaced fatal diagnostic. No ambiguous "healthy" state remains after known loss of progress.

## Phase 3 — Testing engineering

**Learning objective:** test behavior over time and test invariants beyond hand-written examples.

Use the current Jest setup first. Inspect existing Playwright E2E coverage and CI ownership before adding more test infrastructure.

### Work

- Add headless liveness tests for fixed timestep, schedule progress, event dispatch, command flushing, pause/resume, restart, and disposal.
- Add fault-injection tests for a throwing system, rejected async callback, stalled renderer adapter, unbounded event production, and lifecycle interruption.
- Add bounded soak tests that assert progress and resource stability over a controlled interval.
- Use Playwright for real browser lifecycle and renderer integration tests, not as a replacement for deterministic unit tests.
- Evaluate `fast-check` for state-machine / property-based testing after identifying high-value invariants. Introduce it only where generated sequences find cases that example-based tests miss.
- Keep flaky timing tests out of the critical path until their clocks, environment, and failure thresholds are controlled.

### Exit criteria

A deliberate regression that stops ticks, drops renderer completion, strands queued work, or breaks lifecycle transitions causes a clear test failure with diagnostics. Tests must not pass merely because a timeout elapsed.

## Phase 4 — Scheduling, queues, and concurrency

**Learning objective:** understand backpressure, bounded work, ownership, and lifecycle races.

### Work

- Map producers and consumers for EventBus, CommandBuffer, input queues, renderer frame queues, and async asset work.
- Define queue semantics: ordering, capacity, overflow policy, cancellation, ownership, and shutdown behavior.
- Detect queue growth and work that is repeatedly deferred without progress.
- Establish explicit per-frame / per-flush work budgets where required, preserving fixed-timestep determinism.
- Test restart, dispose, pause, background/foreground, and renderer replacement while work is pending.
- Use independent workers only for tasks that can cross a clear typed boundary; do not move ECS simulation to a worker as a reflex.

### Exit criteria

Every important queue has documented semantics and tests for overload, shutdown, cancellation, and progress. Work budgets cannot silently discard gameplay-affecting operations.

## Phase 5 — Performance engineering

**Learning objective:** profile real bottlenecks and make evidence-based optimizations.

### Work

- Establish repeatable representative workloads and baseline CPU time, frame duration, simulation cost, memory, entity counts, queue depth, and allocation pressure.
- Use Chrome DevTools Performance / Memory for web and React Native DevTools / Hermes sampling profiler for native where supported.
- Separate main-thread long tasks, expensive ECS systems, renderer cost, garbage collection, and memory leaks.
- Optimize only measured bottlenecks. Preserve zero-allocation hot-path expectations where already required.
- Record environment, workload, warm-up, sample count, and before/after results. Avoid universal performance claims from one machine.

### Exit criteria

Every optimization has a reproducible baseline, a measured improvement, and regression coverage for behavior. No performance threshold is introduced without a stable measurement environment.

## Phase 6 — Engineering practice and knowledge retention

**Learning objective:** develop durable engineering judgment and make agent collaboration reliable.

### Work

- Write ADRs for meaningful architectural choices, including rejected alternatives and consequences.
- Keep ledgers evidence-based and classify entries as active, integrated, partial, blocked, superseded, or unknown where appropriate.
- Ensure every recurring defect becomes an executable guard.
- Keep CI validation ownership explicit; avoid duplicate expensive suites and overlapping checks without reason.
- Keep PRs small, sequential, and independently reviewable. Squash when appropriate to reduce unnecessary CI work.
- Require agents to report: problem, evidence, root cause, change, tests run, results, limitations, and learning gained.
- Review this roadmap periodically; archive completed phases with links to implementation and tests rather than deleting historical decisions.

## Tool adoption policy

| Tool / technique | Use when | Do not use it for |
|---|---|---|
| Jest (existing) | Deterministic unit, integration, and headless runtime tests | Real browser rendering or long-lived UI lifecycle alone |
| Playwright (existing, verify current coverage) | Browser E2E, lifecycle, renderer integration, trace capture | Replacing fast unit tests |
| Chrome DevTools | Web CPU, memory, long-task and frame investigation | Proving correctness by itself |
| React Native DevTools / Hermes profiler | Native JS profiling when the runtime supports it | Assuming web and native bottlenecks are identical |
| fast-check (evaluate) | Generating sequences against explicit invariants | Random tests without reproducible seeds or useful properties |
| Stryker (optional later) | Evaluating whether critical tests detect meaningful mutations | A mandatory gate before test quality and runtime contracts are understood |
| Sentry / OpenTelemetry / Grafana (optional later) | External telemetry or cross-session analysis with a demonstrated need | Default dependencies for a learning-focused local engine |

A tool is adopted only after a short decision note answers:
1. What engineering question does it answer?
2. Why are existing tools insufficient?
3. What is the integration and maintenance cost?
4. Does it affect determinism, hot paths, platform boundaries, privacy, or CI time?
5. What measurable evidence would justify keeping it?

## Definition of done for every roadmap PR

- One coherent, reviewable unit; no unrelated cleanup.
- Root cause and owning contract identified from implementation evidence.
- Tests or executable guards cover the defect / invariant.
- Public APIs and platform boundaries preserved or deliberately migrated.
- Relevant Canvas and Skia paths checked when shared contracts are affected.
- No new `any`, unsafe casts, silent fallbacks, skipped tests, or broad mocks to conceal failures.
- Relevant targeted tests run; required repository checks run and reported accurately.
- Relevant docs, ADRs, and ledgers updated with verified evidence.
- PR description includes the engineering concept learned and remaining limitations.

## First execution sequence

1. **RRI-00 — Runtime stall investigation:** reproduce and characterize the current silent stalls. Do not begin with a new dependency.
2. **RRI-01 — Minimal diagnostic contract:** define progress markers and bounded diagnostic snapshots from evidence gathered in RRI-00.
3. **RRI-02 — Liveness regression tests:** add headless tests for the shared runtime paths implicated by the investigation.
4. **RRI-03 — Explicit failure semantics:** define and test health transitions and critical error handling.
5. **RRI-04 — Browser/native integration coverage:** extend existing E2E infrastructure only where platform lifecycle behavior requires it.
6. **RRI-05 — Queue and scheduling hardening:** address demonstrated starvation, runaway catch-up, queue growth, or lifecycle races.
7. **RRI-06 — Profiling and optimization:** establish baselines before making performance changes.

Do not start all workstreams in parallel. Each step should use the findings and artifacts of the previous step. The first active task is RRI-00.
