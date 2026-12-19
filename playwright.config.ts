
import { defineConfig, devices } from '@playwright/test';
import dotenv from 'dotenv';

dotenv.config();

const isCI = !!process.env.CI;

console.log('BASE URL:', process.env.BASE_URL);
console.log('Running environment:', isCI ? 'CI' : 'LOCAL');

export default defineConfig({
  testDir: './tests',

  fullyParallel: true,

  forbidOnly: isCI,

  retries: isCI ? 2 : 0,

  // Capped locally too: the full default (half the CPU cores) hits the live
  // site with enough concurrent traffic to slow its responses past test
  // timeouts (stale totals, late shipping rates, etc. - not locator bugs).
  workers: isCI ? 1 : 3,

  reporter: 'html',

  use: {
    baseURL: process.env.BASE_URL,

    // CI and normal test execution run headless by default.
    // Use --headed when you want to see the browser locally.
    headless: true,

    trace: 'on-first-retry',
  },

  projects: [

    // Setup project: only runs locally.
    ...(!isCI ? [
      {
        name: 'setup',
        testMatch: /.*\.setup\.ts/,
      },
    ] : []),

    // Guest tests: run locally and in CI.
    {
      name: 'guest',
      testMatch: /guest\/.*\.spec\.ts/,

      // Exclude manual OTP login test in CI.
      ...(isCI ? {
        testIgnore: '**/login.spec.ts',
      } : {}),

      use: {
        ...devices['Desktop Chrome'],
        headless: true,
      },
    },

    // Authenticated tests: only run locally.
    ...(!isCI ? [
      {
        name: 'authenticated',
        testMatch: /authenticated\/.*\.spec\.ts/,
        dependencies: ['setup'],

        // One account = one server-side cart and wishlist.
        workers: 1,

        use: {
          ...devices['Desktop Chrome'],
          storageState: 'playwright/.auth/user.json',
        },
      },
    ] : []),

  ],
});
