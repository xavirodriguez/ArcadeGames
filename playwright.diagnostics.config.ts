import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  testMatch: ["**/tmp-*.spec.ts"],
  testIgnore: [],
  timeout: 180000,
  retries: 0,
  workers: 1,
  fullyParallel: false,
  use: {
    baseURL: "http://localhost:8081",
    headless: true,
    viewport: { width: 1280, height: 720 },
  },
  webServer: {
    command: 'NODE_OPTIONS="--max-old-space-size=4096" EXPO_PUBLIC_E2E_HOOKS=true npx expo start --web --port 8081',
    url: "http://localhost:8081",
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
});
