import { defineConfig } from "@playwright/test";

/**
 * End-to-end tests.
 *
 * - `sample`: a build made without Supabase keys, running on the built-in sample data.
 * - `backend`: a build pointed at the local Supabase stack (`npx supabase start`),
 *   on a fresh database (`npx supabase db reset`).
 *
 * Both start `next start` on BASE_URL unless something is already listening there,
 * so build the right mode first (see README, "Tests").
 */
const BASE_URL = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const port = new URL(BASE_URL).port || "3000";

export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: BASE_URL,
    trace: "off",
    viewport: { width: 390, height: 844 },
    launchOptions: {
      // a fake camera for the latte art camera screen
      args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
    },
  },
  projects: [
    { name: "sample", testMatch: "sample.spec.ts" },
    { name: "backend-setup", testMatch: "backend.setup.ts" },
    { name: "backend", testMatch: "*.spec.ts", testIgnore: "sample.spec.ts", dependencies: ["backend-setup"] },
  ],
  webServer: {
    command: `npx next start -H 127.0.0.1 -p ${port}`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
