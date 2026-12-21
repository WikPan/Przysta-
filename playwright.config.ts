import { defineConfig } from '@playwright/test';
import path from 'node:path';

// Calibration snaps tokens to a new grid and character creation persists across reloads.
const setupScenarios = /(?:adventure-expansion|equipment-ribbon|growth-readability)\.spec\.ts$/;

export default defineConfig({
  testDir: './tests/browser',
  timeout: 60000,
  expect: { timeout: 12000 },
  workers: 1,
  fullyParallel: false,
  reporter: 'list',
  use: {
    actionTimeout: 30000,
    baseURL: 'http://127.0.0.1:3211',
    viewport: { width: 1440, height: 960 },
    channel: 'chrome',
    launchOptions: { args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'table', testIgnore: setupScenarios },
    { name: 'setup', testMatch: setupScenarios, use: { baseURL: 'http://127.0.0.1:3212' } },
  ],
  webServer: ['3211', '3212'].map((port) => ({
    command: 'npm start',
    url: `http://127.0.0.1:${port}/api/health`,
    env: {
      PORT: port,
      HOST: '127.0.0.1',
      DATA_DIR: path.resolve('.test-data', `browser-${port}-${Date.now()}`),
    },
    reuseExistingServer: false,
    timeout: 30000,
  })),
});
