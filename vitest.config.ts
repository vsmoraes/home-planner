import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'domain',
          include: ['tests/**/*.test.{mjs,mts,ts}'],
          exclude: ['tests/browser/**', 'node_modules/**'],
          environment: 'node',
        },
      },
      {
        test: {
          name: 'browser',
          include: ['tests/browser/**/*.test.ts'],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright({
              launchOptions: {
                args: ['--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
              },
            }),
            instances: [{ browser: 'chromium' }],
          },
          testTimeout: 90000,
        },
      },
    ],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{mts,ts}'],
      exclude: [
        'src/vendor/**',
        'src/catalog/generated.mts',
        'src/catalog/generated-credits.mts',
        'src/i18n/translations.mts',
        'src/**/*.d.ts',
      ],
      reporter: ['text', 'html', 'json-summary', 'lcov'],
      thresholds: { lines: 68, statements: 65, functions: 69, branches: 53 },
    },
  },
});
