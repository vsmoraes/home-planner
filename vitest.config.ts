import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    include: ['tests/**/*.test.{mjs,mts,ts}'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{mjs,mts,ts}'],
      exclude: ['src/vendor/**', 'src/i18n/translations.mts'],
      reporter: ['text', 'html', 'json-summary', 'lcov'],
      thresholds: { lines: 52, statements: 38, functions: 44, branches: 36 },
    },
  },
});
