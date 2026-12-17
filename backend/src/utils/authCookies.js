import { config } from '../config/index.js';

const ACCESS_COOKIE = 'rs_access';
const REFRESH_COOKIE = 'rs_refresh';
const REMEMBER_COOKIE = 'rs_remember';
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

function baseOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProduction,
    path: '/api',
  };
}

// "Remember me" => cookies last 30 days. Otherwise they are session cookies
// that the browser drops when it closes.
export function setSessionCookies(res, session, remember) {
  const options = remember ? { ...baseOptions(), maxAge: THIRTY_DAYS_MS } : baseOptions();
  res.cookie(ACCESS_COOKIE, session.access_token, options);
  res.cookie(REFRESH_COOKIE, session.refresh_token, options);
  if (remember) res.cookie(REMEMBER_COOKIE, '1', options);
  else res.clearCookie(REMEMBER_COOKIE, baseOptions());
}

export function clearSessionCookies(res) {
  for (const name of [ACCESS_COOKIE, REFRESH_COOKIE, REMEMBER_COOKIE]) {
    res.clearCookie(name, baseOptions());
  }
}

export function readSessionCookies(req) {
  return {
    accessToken: req.cookies?.[ACCESS_COOKIE] ?? null,
    refreshToken: req.cookies?.[REFRESH_COOKIE] ?? null,
    remember: req.cookies?.[REMEMBER_COOKIE] === '1',
  };
}
