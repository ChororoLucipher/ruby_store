import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // Tests never use a real database: DATABASE_URL is blanked here.
    env: { NODE_ENV: 'test', DATABASE_URL: '' },
  },
});
