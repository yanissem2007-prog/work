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
      // Required settings, so the suite also runs without a .env (as on CI).
      MONGODB_URI: 'mongodb://127.0.0.1:27017/unused',
      JWT_ACCESS_SECRET: 'test-access-secret-0123456789',
      JWT_REFRESH_SECRET: 'test-refresh-secret-0123456789',
      REDIS_URL: '',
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
