import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/integration",
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:5174",
    browserName: "chromium",
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "node tests/integration/fixtures/mock-school.mjs",
      url: "http://127.0.0.1:3202/health",
      reuseExistingServer: false,
    },
    {
      command: "node tests/integration/fixtures/start-local-service.mjs",
      url: "http://127.0.0.1:3201/api/health",
      reuseExistingServer: false,
    },
    {
      command: "npm run dev -- --host 127.0.0.1 --port 5174 --strictPort",
      url: "http://127.0.0.1:5174",
      reuseExistingServer: false,
      env: {
        ...process.env,
        VITE_TIMETABLE_API_BASE: "http://127.0.0.1:3201",
      },
    },
  ],
  reporter: [
    ["list"],
    ["html", { outputFolder: "playwright-report/integration", open: "never" }],
    ["junit", { outputFile: "test-results/integration-junit.xml" }],
  ],
  outputDir: "test-results/integration-artifacts",
});
