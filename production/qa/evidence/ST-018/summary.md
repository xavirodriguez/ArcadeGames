# ST-018 evidence

- Command: `pnpm exec jest --config src/games/flappybird/jest.config.cjs --runInBand`
- Result: 18 suites / 129 tests passed.
- Guardrails: `pnpm run check:agent-guardrails` passed (ratchet, duplication, color-literals).
- New file: `src/games/flappybird/__tests__/FlappyRenderComposition.test.ts` (16 tests).
