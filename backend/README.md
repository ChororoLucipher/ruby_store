# Ruby Store POS — Backend

Node.js + Express 5 (JavaScript, ES modules) + PostgreSQL (Supabase).

```bash
npm install
npm run dev      # http://localhost:4000, reloads on change, reads .env if present
npm start        # run without watching
npm test         # Vitest + Supertest
npm run format   # Prettier
```

Copy `.env.example` to `.env` and fill in your values. Without `DATABASE_URL` the API still starts;
`GET /api/health` then reports the database as "not configured".
