# Ruby Store POS — Backend

Node.js + Express 5 (JavaScript, ES modules) + Supabase (via `@supabase/supabase-js` with the secret key).

```bash
npm install
npm run dev      # http://localhost:4000, reloads on change, reads .env if present
npm start        # run without watching
npm test         # Vitest + Supertest
npm run format   # Prettier
```

## Admin users

Only Supabase Auth users with the `admin` role can log in.

```bash
npm run create-admin                       # asks for the email, then the password (hidden, twice)
npm run create-admin -- owner@example.com  # same, with the email given up front
npm run make-admin -- owner@example.com    # give an existing Supabase user the admin role
```

If the email in `create-admin` already belongs to a Supabase user, that user keeps their
password and is given the admin role. Passwords are never accepted as command arguments,
so they don't end up in your shell history.

Copy `.env.example` to `.env` and fill in your values. Without `SUPABASE_URL` and `SUPABASE_SECRET_KEY` the API still starts;
`GET /api/health` then reports the database as "not configured".
