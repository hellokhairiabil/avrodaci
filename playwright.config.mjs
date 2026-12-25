import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.mjs',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  // WebKit is the engine of Safari, so of every iPhone.
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'webkit', use: devices['Desktop Safari'] },
  ],
  // The docs, the way they go online. npm run test:browser builds them first.
  webServer: { command: 'npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173', cwd: import.meta.dirname, reuseExistingServer: !process.env.CI },
});
