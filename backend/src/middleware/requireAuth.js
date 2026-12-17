import { getSessionUser, isAdmin, toPublicUser } from '../services/authService.js';
import AppError from '../utils/AppError.js';
import {
  clearSessionCookies,
  readSessionCookies,
  setSessionCookies,
} from '../utils/authCookies.js';

// Lets the request through only for a logged-in admin; sets req.user.
// Refreshes expired access tokens transparently using the refresh cookie.
export default async function requireAuth(req, res, next) {
  const cookies = readSessionCookies(req);
  if (!cookies.accessToken && !cookies.refreshToken) {
    return next(new AppError('Log in to continue.', 401, 'UNAUTHENTICATED'));
  }

  const result = await getSessionUser(cookies);
  if (!result || !isAdmin(result.user)) {
    clearSessionCookies(res);
    return next(new AppError('Your session has ended. Log in again.', 401, 'UNAUTHENTICATED'));
  }

  if (result.session) setSessionCookies(res, result.session, cookies.remember);
  req.user = toPublicUser(result.user);
  return next();
}
