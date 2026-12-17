import { config } from '../config/index.js';
import { createAuthClient, db } from '../models/db.js';
import AppError from '../utils/AppError.js';

// Only users whose app_metadata.role is "admin" may use the app. app_metadata
// can only be set with the secret key (see scripts/make-admin.js), so people
// who sign up to Supabase some other way still cannot get in.
export function isAdmin(user) {
  return user?.app_metadata?.role === 'admin';
}

export function toPublicUser(user) {
  return { id: user.id, email: user.email };
}

// No HTTP status (network failure) or a 5xx means Supabase itself had a problem,
// as opposed to the user giving bad credentials.
function isServiceError(error) {
  return !error.status || error.status >= 500;
}

function serviceUnavailable() {
  return new AppError(
    "Can't reach the login service right now. Try again.",
    503,
    'AUTH_UNAVAILABLE',
  );
}

export async function login(email, password) {
  const { data, error } = await createAuthClient().auth.signInWithPassword({ email, password });

  if (error) {
    if (isServiceError(error)) throw serviceUnavailable();
    throw new AppError('Wrong email or password. Try again.', 401, 'INVALID_CREDENTIALS');
  }

  if (!isAdmin(data.user)) {
    await db()
      .auth.admin.signOut(data.session.access_token, 'local')
      .catch(() => {});
    throw new AppError("This account doesn't have access to the app.", 403, 'NOT_ADMIN');
  }

  return { session: data.session, user: toPublicUser(data.user) };
}

// Only asymmetric algorithms are accepted, so access tokens are always
// verified locally against the project's public keys (JWKS). Tokens claiming
// HS256 or "none" are rejected outright instead of being sent to Supabase.
const ALLOWED_ALGORITHMS = new Set(['ES256', 'RS256', 'EdDSA']);
const EXPECTED_AUDIENCE = 'authenticated';

function readAlgorithm(token) {
  try {
    const header = JSON.parse(Buffer.from(token.split('.')[0], 'base64url').toString('utf8'));
    return typeof header.alg === 'string' ? header.alg : null;
  } catch {
    return null;
  }
}

function hasExpectedAudience(aud) {
  return Array.isArray(aud) ? aud.includes(EXPECTED_AUDIENCE) : aud === EXPECTED_AUDIENCE;
}

// Verifies a Supabase access token without a call to Supabase Auth:
// signature (public key from the cached JWKS), expiry, algorithm, issuer,
// audience and role. Returns a user-like object, or null if the token is
// not valid.
export async function verifyAccessToken(token) {
  if (!ALLOWED_ALGORITHMS.has(readAlgorithm(token))) return null;

  let result;
  try {
    result = await db().auth.getClaims(token);
  } catch {
    // e.g. the JWKS could not be downloaded
    throw serviceUnavailable();
  }

  const { data, error } = result;
  if (error || !data?.claims) {
    if (error && isServiceError(error) && error.name !== 'AuthInvalidJwtError') {
      throw serviceUnavailable();
    }
    return null;
  }

  const { claims, header } = data;
  const now = Math.floor(Date.now() / 1000);
  const valid =
    ALLOWED_ALGORITHMS.has(header?.alg) &&
    claims.iss === `${config.supabase.url}/auth/v1` &&
    hasExpectedAudience(claims.aud) &&
    claims.role === 'authenticated' &&
    typeof claims.sub === 'string' &&
    (claims.nbf === undefined || claims.nbf <= now);

  if (!valid) return null;
  return { id: claims.sub, email: claims.email, app_metadata: claims.app_metadata ?? {} };
}

// When the access token expires, the pages send several requests at once with
// the same refresh token. They share one renewal while it is running, instead
// of each asking Supabase Auth for new tokens.
const pendingRefreshes = new Map();

function refreshOnce(refreshToken) {
  let pending = pendingRefreshes.get(refreshToken);
  if (!pending) {
    pending = createAuthClient()
      .auth.refreshSession({ refresh_token: refreshToken })
      .finally(() => pendingRefreshes.delete(refreshToken));
    pendingRefreshes.set(refreshToken, pending);
  }
  return pending;
}

// Resolves the user from the session cookies. Returns { user, session } where
// session is set only when the tokens were refreshed, or null if not logged in.
export async function getSessionUser({ accessToken, refreshToken }) {
  if (accessToken) {
    const user = await verifyAccessToken(accessToken);
    if (user) return { user, session: null };
  }

  if (!refreshToken) return null;

  const { data, error } = await refreshOnce(refreshToken);
  if (error) {
    if (isServiceError(error)) throw serviceUnavailable();
    return null;
  }
  return data.session ? { user: data.user, session: data.session } : null;
}

export async function logout(accessToken) {
  if (!accessToken) return;
  await db()
    .auth.admin.signOut(accessToken, 'local')
    .catch(() => {});
}

// Always succeeds from the caller's point of view, so the response never
// reveals whether an email has an account.
export async function sendPasswordReset(email) {
  const { error } = await createAuthClient().auth.resetPasswordForEmail(email, {
    redirectTo: `${config.appUrl}/reset-password`,
  });
  if (error) console.warn(`Password reset email not sent: ${error.message}`);
}

// recoveryToken is the access token Supabase puts in the reset link.
export async function resetPassword(recoveryToken, newPassword) {
  const { data, error } = await db().auth.getUser(recoveryToken);
  if (error || !data.user) {
    if (error && isServiceError(error)) throw serviceUnavailable();
    throw new AppError(
      'This reset link is invalid or has expired. Request a new one.',
      400,
      'INVALID_RESET_LINK',
    );
  }

  const { error: updateError } = await db().auth.admin.updateUserById(data.user.id, {
    password: newPassword,
  });
  if (updateError) {
    if (isServiceError(updateError)) throw serviceUnavailable();
    throw new AppError(updateError.message, 400, 'PASSWORD_REJECTED');
  }

  // Log out every existing session after a password change.
  await db()
    .auth.admin.signOut(recoveryToken, 'global')
    .catch(() => {});
}
