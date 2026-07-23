import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    // Globbed with `**/` so the patterns still resolve when ESLint is invoked
    // from the repo root (lint-staged does exactly that).
    ignores: ['**/dist/**', '**/node_modules/**', '**/coverage/**']
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      globals: { ...globals.node },
      parserOptions: { ecmaVersion: 2022, sourceType: 'module' }
    },
    rules: {
      // Underscore-prefixed bindings are the repo's convention for
      // deliberately-unused values.
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }
      ],
      // The Express/Mongoose/BullMQ boundaries carry a handful of deliberate
      // casts; kept visible as warnings rather than silently allowed.
      '@typescript-eslint/no-explicit-any': 'warn'
    }
  },
  {
    files: ['**/*.test.ts'],
    rules: { '@typescript-eslint/no-explicit-any': 'off' }
  }
);
