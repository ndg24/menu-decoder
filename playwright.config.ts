import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: 'html',
  use: {
    baseURL: 'http://127.0.0.1:3100',
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-chrome', use: { ...devices['Pixel 5'] } },
  ],
  webServer: [
    {
      command: 'firebase emulators:start --only auth --project demo-test',
      port: 9099,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      // `next dev`, not `next start` — next-pwa's service worker is only
      // disabled in development (see next.config.js); a real SW would fight
      // Playwright's route mocking/caching across test runs.
      command: 'npm run dev -- -p 3100',
      port: 3100,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
      env: {
        NEXT_PUBLIC_USE_AUTH_EMULATOR: 'true',
        NEXT_PUBLIC_FIREBASE_API_KEY: 'demo-api-key',
        NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: 'demo-test.firebaseapp.com',
        NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'demo-test',
      },
    },
  ],
});
