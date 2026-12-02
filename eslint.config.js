import eslint from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'legacy', 'node_modules', 'docs/hoja/reference/**', '_local/**'] },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: {
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // Advisory React Compiler optimisation hint; the imperative board keeps
      // hand-written memoisation on purpose. Correctness rules stay on.
      'react-hooks/preserve-manual-memoization': 'off',
    },
  },
  {
    files: ['public/sw.js'],
    languageOptions: {
      globals: globals.serviceworker,
    },
  },
  {
    files: ['functions/**/*.ts', 'scripts/**/*.mjs', 'content/**/*.mjs', 'vite.config.ts', 'neon.ts'],
    languageOptions: {
      globals: globals.node,
    },
  },
);
