import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    // Plain CommonJS shared with the API; Node loads it as is.
    server: { deps: { external: [/packages[\\/]types[\\/]wilayas\.js/] } },
    setupFiles: ['./vitest.setup.ts'],
    include: ['{app,components,lib,hooks,stores}/**/*.test.{ts,tsx}'],
    // Unit coverage targets logic (lib, hooks, stores, pure helpers). Rendered
    // pages are exercised end-to-end by Playwright in e2e/.
    coverage: {
      provider: 'v8',
      include: ['lib/**/*.ts', 'hooks/**/*.ts', 'stores/**/*.ts', 'components/**/*.ts'],
      exclude: ['**/*.test.*', '**/*.d.ts'],
      reporter: ['text-summary', 'html', 'json-summary'],
      thresholds: { lines: 80, statements: 80 }
    }
  },
  resolve: {
    alias: { '@': path.resolve(__dirname, '.') }
  }
});
