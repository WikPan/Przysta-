import { defineConfig } from '@playwright/test';
import path from 'node:path';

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
  webServer: {
    command: 'npm start',
    url: 'http://127.0.0.1:3211/api/health',
    env: {
      PORT: '3211',
      HOST: '0.0.0.0',
      DATA_DIR: path.resolve('.test-data', `browser-${Date.now()}`),
    },
    reuseExistingServer: false,
    timeout: 30000,
  },
});
