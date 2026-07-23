import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FlatCompat } from '@eslint/eslintrc';

// eslint-config-next 15 still ships the legacy (eslintrc) format, so it is
// bridged into ESLint 9's flat config through FlatCompat.
const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

const config = [
  {
    // Globbed with `**/` so the patterns still resolve when ESLint is invoked
    // from the repo root (lint-staged does exactly that).
    ignores: ['**/.next/**', '**/node_modules/**', '**/coverage/**', '**/next-env.d.ts', '**/*.tsbuildinfo']
  },
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  {
    rules: {
      // Underscore-prefixed bindings are the repo's convention for
      // deliberately-unused values (kept props, destructured leftovers).
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }
      ],
      // Surfaced as a warning so it blocks nothing today, but stays visible.
      '@typescript-eslint/no-explicit-any': 'warn',
      // Off by design: the UI renders French, Arabic and Spanish copy that is
      // full of apostrophes. React already escapes text nodes safely, so the
      // rule would only force `&apos;` noise through every translated string.
      'react/no-unescaped-entities': 'off'
    }
  },
  {
    // CommonJS config files legitimately use require().
    files: ['**/*.config.js', '**/*.config.cjs'],
    languageOptions: { sourceType: 'commonjs' },
    rules: { '@typescript-eslint/no-require-imports': 'off' }
  },
  {
    // Test files may reach for looser typing around mocks.
    files: ['**/*.test.ts', '**/*.test.tsx', '**/vitest.setup.ts'],
    rules: { '@typescript-eslint/no-explicit-any': 'off' }
  }
];

export default config;
