import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const supabase = vi.hoisted(() => ({
  shared: {
    auth: {
      getUser: vi.fn(),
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

const { createApp } = await import('../src/app.js');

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

  describe('GET /api/auth/me', () => {
    it('returns 401 without session cookies', async () => {
      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(401);
    });

    it('returns the user for a valid access token', async () => {
      supabase.shared.auth.getUser.mockResolvedValue({ data: { user: ADMIN }, error: null });

      const res = await request(app).get('/api/auth/me').set('Cookie', 'rs_access=access-1');

      expect(res.status).toBe(200);
      expect(res.body.data.user.email).toBe('owner@ruby.test');
    });

    it('refreshes an expired access token using the refresh cookie', async () => {
      supabase.shared.auth.getUser.mockResolvedValue({
        data: { user: null },
        error: { status: 401, message: 'expired' },
      });
      supabase.throwaway.auth.refreshSession.mockResolvedValue({
        data: { user: ADMIN, session: { access_token: 'access-2', refresh_token: 'refresh-2' } },
        error: null,
      });

      const res = await request(app)
        .get('/api/auth/me')
        .set('Cookie', 'rs_access=old; rs_refresh=refresh-1');

      expect(res.status).toBe(200);
      expect(cookieHeader(res).some((c) => c.startsWith('rs_access=access-2'))).toBe(true);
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
