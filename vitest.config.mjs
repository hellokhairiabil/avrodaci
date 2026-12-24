import { defineConfig } from 'vitest/config';

// The .spec files next to these need a browser and belong to Playwright.
export default defineConfig({ test: { include: ['tests/**/*.test.mjs'] } });
