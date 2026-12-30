import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['src/**/*.test.ts'],
    // Integration tests boot their own in-memory MongoDB; forks keep them isolated.
    pool: 'forks',
    // Plain CommonJS shared with the web app; Node loads it as is.
    server: { deps: { external: [/packages[\\/]types[\\/]wilayas\.js/] } },
    // Integration tests hash real passwords (bcrypt cost 12) and boot MongoDB.
    testTimeout: 30_000,
    // Tests never reach real providers, even when a local .env holds keys
    // (dotenv does not override variables that are already defined).
    env: {
      OPENAI_API_KEY: '',
      GOOGLE_CLIENT_ID: '',
      GITHUB_CLIENT_ID: '',
      CLOUDINARY_API_SECRET: '',
      RESEND_API_KEY: '',
      MAILTRAP_USER: '',
      SENTRY_DSN: ''
    },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/test/**', 'src/scripts/**', 'src/index.ts', 'src/**/*.fixtures.ts'],
      reporter: ['text-summary', 'html', 'json-summary'],
      thresholds: { lines: 80, statements: 80 }
    }
  }
});
