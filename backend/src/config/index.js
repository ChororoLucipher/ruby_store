import { z } from 'zod';

// The only place that reads process.env. Everything else imports `config`.
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  APP_URL: z.string().default('http://localhost:5173'),
  SUPABASE_URL: z.string().optional(),
  SUPABASE_SECRET_KEY: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // Lists only the names of invalid variables, never their values.
  const names = parsed.error.issues.map((issue) => issue.path.join('.')).join(', ');
  throw new Error(`Invalid environment variables: ${names}`);
}

const env = parsed.data;

export const config = {
  env: env.NODE_ENV,
  isProduction: env.NODE_ENV === 'production',
  port: env.PORT,
  corsOrigins: env.CORS_ORIGIN.split(',').map((origin) => origin.trim()),
  // Public address of the frontend; used for links in emails (password reset).
  appUrl: env.APP_URL.replace(/\/+$/, ''),
  supabase: {
    url: env.SUPABASE_URL ? env.SUPABASE_URL.replace(/\/+$/, '') : null,
    secretKey: env.SUPABASE_SECRET_KEY || null,
  },
};
