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

// Resolves the user from the session cookies. Returns { user, session } where
// session is set only when the tokens were refreshed, or null if not logged in.
export async function getSessionUser({ accessToken, refreshToken }) {
  if (accessToken) {
    const { data, error } = await db().auth.getUser(accessToken);
    if (!error && data.user) return { user: data.user, session: null };
    if (error && isServiceError(error)) throw serviceUnavailable();
  }

  if (!refreshToken) return null;

  const { data, error } = await createAuthClient().auth.refreshSession({
    refresh_token: refreshToken,
  });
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
