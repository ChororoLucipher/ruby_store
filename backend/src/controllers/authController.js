import * as authService from '../services/authService.js';
import {
  clearSessionCookies,
  readSessionCookies,
  setSessionCookies,
} from '../utils/authCookies.js';

export async function login(req, res) {
  const { email, password, remember } = req.body;
  const { session, user } = await authService.login(email, password);
  setSessionCookies(res, session, remember);
  res.json({ data: { user } });
}

export function me(req, res) {
  res.json({ data: { user: req.user } });
}

export async function logout(req, res) {
  await authService.logout(readSessionCookies(req).accessToken);
  clearSessionCookies(res);
  res.json({ data: { loggedOut: true } });
}

export async function forgotPassword(req, res) {
  await authService.sendPasswordReset(req.body.email);
  res.json({ data: { sent: true } });
}

export async function resetPassword(req, res) {
  await authService.resetPassword(req.body.accessToken, req.body.password);
  clearSessionCookies(res);
  res.json({ data: { passwordUpdated: true } });
}
