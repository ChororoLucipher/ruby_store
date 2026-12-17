import { createClient } from '@supabase/supabase-js';
import { generateKeyPairSync, sign } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const supabase = vi.hoisted(() => ({
  shared: {
    auth: {
      getUser: vi.fn(),
      getClaims: vi.fn(),
      admin: { signOut: vi.fn(), updateUserById: vi.fn() },
    },
  },
  throwaway: {
    auth: {
      signInWithPassword: vi.fn(),
      refreshSession: vi.fn(),
      resetPasswordForEmail: vi.fn(),
    },
  },
}));

vi.mock('../src/models/db.js', () => ({
  getSupabase: () => supabase.shared,
  db: () => supabase.shared,
  createAuthClient: () => supabase.throwaway,
}));

// The access-token checks compare the issuer with this URL.
process.env.SUPABASE_URL = 'https://test.supabase.co';
const ISSUER = 'https://test.supabase.co/auth/v1';

const { createApp } = await import('../src/app.js');

// Real ES256 signing keys, so getClaims() really verifies signatures. The
// public key is handed to it as the JWKS, so no network request is made.
const KID = 'test-key';
const signingKeys = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const attackerKeys = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const JWKS = {
  keys: [
    { ...signingKeys.publicKey.export({ format: 'jwk' }), alg: 'ES256', kid: KID, use: 'sig' },
  ],
};
const verifier = createClient('https://test.supabase.co', 'test-key', {
  auth: { persistSession: false, autoRefreshToken: false },
});

const base64url = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

function makeToken(overrides = {}, { privateKey = signingKeys.privateKey, alg = 'ES256' } = {}) {
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    iss: ISSUER,
    aud: 'authenticated',
    role: 'authenticated',
    sub: 'u1',
    email: 'owner@ruby.test',
    app_metadata: { role: 'admin' },
    iat: now,
    exp: now + 3600,
    ...overrides,
  };
  const unsigned = `${base64url({ alg, typ: 'JWT', kid: KID })}.${base64url(claims)}`;
  const signature = sign('sha256', Buffer.from(unsigned), {
    key: privateKey,
    dsaEncoding: 'ieee-p1363',
  }).toString('base64url');
  return `${unsigned}.${signature}`;
}

const ADMIN = { id: 'u1', email: 'owner@ruby.test', app_metadata: { role: 'admin' } };
const SESSION = { access_token: 'access-1', refresh_token: 'refresh-1' };

function cookieHeader(res) {
  return res.headers['set-cookie'] ?? [];
}

describe('auth API', () => {
  let app;

  beforeEach(() => {
    vi.resetAllMocks();
    supabase.shared.auth.admin.signOut.mockResolvedValue({ error: null });
    supabase.shared.auth.getClaims.mockImplementation((jwt) =>
      verifier.auth.getClaims(jwt, { jwks: JWKS }),
    );
    app = createApp();
  });

  describe('POST /api/auth/login', () => {
    it('logs in an admin and sets httpOnly session cookies', async () => {
      supabase.throwaway.auth.signInWithPassword.mockResolvedValue({
        data: { user: ADMIN, session: SESSION },
        error: null,
      });

      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: ' Owner@Ruby.test ', password: 'secret123' });

      expect(res.status).toBe(200);
      expect(res.body.data.user).toEqual({ id: 'u1', email: 'owner@ruby.test' });
      expect(supabase.throwaway.auth.signInWithPassword).toHaveBeenCalledWith({
        email: 'owner@ruby.test',
        password: 'secret123',
      });
      const cookies = cookieHeader(res);
      expect(
        cookies.some((c) => c.startsWith('rs_access=access-1') && c.includes('HttpOnly')),
      ).toBe(true);
      expect(cookies.some((c) => c.startsWith('rs_access=') && c.includes('Max-Age'))).toBe(false);
    });

    it('uses 30-day cookies when "remember me" is checked', async () => {
      supabase.throwaway.auth.signInWithPassword.mockResolvedValue({
        data: { user: ADMIN, session: SESSION },
        error: null,
      });

      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'owner@ruby.test', password: 'secret123', remember: true });

      expect(cookieHeader(res).find((c) => c.startsWith('rs_refresh='))).toContain(
        'Max-Age=2592000',
      );
    });

    it('rejects wrong credentials with 401', async () => {
      supabase.throwaway.auth.signInWithPassword.mockResolvedValue({
        data: { user: null, session: null },
        error: { status: 400, message: 'Invalid login credentials' },
      });

      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'owner@ruby.test', password: 'wrong' });

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('rejects users who are not admins with 403', async () => {
      supabase.throwaway.auth.signInWithPassword.mockResolvedValue({
        data: { user: { ...ADMIN, app_metadata: {} }, session: SESSION },
        error: null,
      });

      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'owner@ruby.test', password: 'secret123' });

      expect(res.status).toBe(403);
      expect(cookieHeader(res).some((c) => c.startsWith('rs_access=access-1'))).toBe(false);
    });

    it('validates the email', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'not-an-email', password: 'x' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/auth/me (local JWT verification)', () => {
    function getMe(cookie) {
      const req = request(app).get('/api/auth/me');
      return cookie ? req.set('Cookie', cookie) : req;
    }

    it('returns 401 without session cookies', async () => {
      expect((await getMe()).status).toBe(401);
    });

    it('accepts a validly signed admin token without calling Supabase Auth', async () => {
      const res = await getMe(`rs_access=${makeToken()}`);

      expect(res.status).toBe(200);
      expect(res.body.data.user).toEqual({ id: 'u1', email: 'owner@ruby.test' });
      expect(supabase.shared.auth.getUser).not.toHaveBeenCalled();
    });

    it.each([
      ['signed with another key', () => makeToken({}, { privateKey: attackerKeys.privateKey })],
      [
        'with an edited payload',
        () => {
          const [header, , signature] = makeToken().split('.');
          return `${header}.${base64url({ sub: 'u1', role: 'authenticated', app_metadata: { role: 'admin' } })}.${signature}`;
        },
      ],
      ['expired', () => makeToken({ exp: Math.floor(Date.now() / 1000) - 10 })],
      ['from another issuer', () => makeToken({ iss: 'https://evil.example/auth/v1' })],
      ['for another audience', () => makeToken({ aud: 'something-else' })],
      ['for the anon role', () => makeToken({ role: 'anon' })],
      ['not valid yet', () => makeToken({ nbf: Math.floor(Date.now() / 1000) + 600 })],
      ['for a non-admin user', () => makeToken({ app_metadata: {} })],
      ['that is not a JWT', () => 'not-a-jwt'],
    ])('rejects a token %s', async (_label, buildToken) => {
      const res = await getMe(`rs_access=${buildToken()}`);

      expect(res.status).toBe(401);
      expect(cookieHeader(res).some((c) => c.startsWith('rs_access=;'))).toBe(true);
    });

    it('rejects HS256 tokens without sending them to Supabase', async () => {
      const unsigned = `${base64url({ alg: 'HS256', typ: 'JWT' })}.${base64url({ sub: 'u1' })}`;

      const res = await getMe(`rs_access=${unsigned}.c2lnbmF0dXJl`);

      expect(res.status).toBe(401);
      expect(supabase.shared.auth.getClaims).not.toHaveBeenCalled();
      expect(supabase.shared.auth.getUser).not.toHaveBeenCalled();
    });

    it('refreshes an expired access token using the refresh cookie', async () => {
      supabase.throwaway.auth.refreshSession.mockResolvedValue({
        data: { user: ADMIN, session: { access_token: 'access-2', refresh_token: 'refresh-2' } },
        error: null,
      });
      const expired = makeToken({ exp: Math.floor(Date.now() / 1000) - 10 });

      const res = await getMe(`rs_access=${expired}; rs_refresh=refresh-1`);

      expect(res.status).toBe(200);
      expect(supabase.throwaway.auth.refreshSession).toHaveBeenCalledWith({
        refresh_token: 'refresh-1',
      });
      expect(cookieHeader(res).some((c) => c.startsWith('rs_access=access-2'))).toBe(true);
    });

    it('shares one renewal between requests that arrive together', async () => {
      let finish;
      supabase.throwaway.auth.refreshSession.mockReturnValue(
        new Promise((resolve) => {
          finish = resolve;
        }),
      );
      const expired = makeToken({ exp: Math.floor(Date.now() / 1000) - 10 });
      const cookie = `rs_access=${expired}; rs_refresh=refresh-shared`;

      const requests = [getMe(cookie), getMe(cookie), getMe(cookie)].map((req) => req.then());
      await vi.waitFor(() => expect(supabase.throwaway.auth.refreshSession).toHaveBeenCalled());
      finish({
        data: { user: ADMIN, session: { access_token: 'access-3', refresh_token: 'refresh-3' } },
        error: null,
      });
      const responses = await Promise.all(requests);

      expect(responses.map((res) => res.status)).toEqual([200, 200, 200]);
      expect(supabase.throwaway.auth.refreshSession).toHaveBeenCalledTimes(1);
      for (const res of responses) {
        expect(cookieHeader(res).some((c) => c.startsWith('rs_access=access-3'))).toBe(true);
      }
    });

    it('answers 503 when the signing keys cannot be fetched', async () => {
      supabase.shared.auth.getClaims.mockRejectedValue(new TypeError('fetch failed'));

      const res = await getMe(`rs_access=${makeToken()}`);

      expect(res.status).toBe(503);
    });
  });

  it('POST /api/auth/logout clears the cookies', async () => {
    const res = await request(app).post('/api/auth/logout').set('Cookie', 'rs_access=access-1');

    expect(res.status).toBe(200);
    expect(supabase.shared.auth.admin.signOut).toHaveBeenCalledWith('access-1', 'local');
    expect(cookieHeader(res).some((c) => c.startsWith('rs_access=;'))).toBe(true);
  });

  describe('password reset', () => {
    it('always answers the same for forgot-password', async () => {
      supabase.throwaway.auth.resetPasswordForEmail.mockResolvedValue({
        error: { status: 400, message: 'User not found' },
      });
      vi.spyOn(console, 'warn').mockImplementation(() => {});

      const res = await request(app)
        .post('/api/auth/forgot-password')
        .send({ email: 'nobody@ruby.test' });

      expect(res.status).toBe(200);
      expect(supabase.throwaway.auth.resetPasswordForEmail).toHaveBeenCalledWith(
        'nobody@ruby.test',
        { redirectTo: 'http://localhost:5173/reset-password' },
      );
    });

    it('sets the new password for a valid reset token', async () => {
      supabase.shared.auth.getUser.mockResolvedValue({ data: { user: ADMIN }, error: null });
      supabase.shared.auth.admin.updateUserById.mockResolvedValue({ error: null });

      const res = await request(app)
        .post('/api/auth/reset-password')
        .send({ accessToken: 'recovery-token', password: 'new-password-1' });

      expect(res.status).toBe(200);
      expect(supabase.shared.auth.admin.updateUserById).toHaveBeenCalledWith('u1', {
        password: 'new-password-1',
      });
    });

    it('rejects an invalid reset token', async () => {
      supabase.shared.auth.getUser.mockResolvedValue({
        data: { user: null },
        error: { status: 401, message: 'bad jwt' },
      });

      const res = await request(app)
        .post('/api/auth/reset-password')
        .send({ accessToken: 'bad', password: 'new-password-1' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_RESET_LINK');
    });

    it('requires at least 8 characters', async () => {
      const res = await request(app)
        .post('/api/auth/reset-password')
        .send({ accessToken: 'token', password: 'short' });

      expect(res.status).toBe(400);
    });
  });
});
