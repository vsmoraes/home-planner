import tseslint from 'typescript-eslint';
import globals from 'globals';
export default [
  { ignores: ['dist/**', 'node_modules/**', 'public/**', 'src/vendor/**', 'src/catalog/generated.mts', 'src/catalog/generated-credits.mts', 'coverage/**', 'playwright-report/**', 'test-results/**', '.pw-browsers/**', 'tmp/**'] },
  {
    files: ['**/*.{mjs,cjs,js,ts,mts}'],
    languageOptions: { globals: { ...globals.browser, ...globals.node }, parserOptions: { ecmaVersion: 'latest' } },
    rules: { 'no-debugger': 'error', 'no-var': 'error', 'no-dupe-keys': 'error', 'no-unreachable': 'error', 'no-constant-binary-expression': 'error' },
  },
  ...tseslint.configs.recommended.map(config => ({ ...config, files: ['**/*.{ts,mts}'] })),
];
