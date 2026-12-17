import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // Tests never use the real database: the Supabase settings are blanked here.
    env: { NODE_ENV: 'test', SUPABASE_URL: '', SUPABASE_SECRET_KEY: '' },
  },
});
