/**
 * vitest.config.ts
 * Vitest configuration for JobsInn Backend
 */

import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['./tests/setup.ts'],
    coverage: {
      provider: 'v8',
      reportsDirectory: './coverage',
    },
    globals: true,
    clearMocks: true,
  },
});
