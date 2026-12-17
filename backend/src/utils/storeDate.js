import AppError from './AppError.js';

// The store is in the Philippines (UTC+8, no daylight saving time).
const STORE_TIMEZONE = 'Asia/Manila';
const STORE_UTC_OFFSET = '+08:00';
const DAY_MS = 24 * 60 * 60 * 1000;

// Today's date in the store's timezone, as YYYY-MM-DD.
export function storeToday(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: STORE_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

// [start, end) of a store-timezone day as ISO timestamps.
export function dayRange(date) {
  const start = new Date(`${date}T00:00:00${STORE_UTC_OFFSET}`);
  if (Number.isNaN(start.getTime())) {
    throw new AppError('Enter a valid date.', 400, 'VALIDATION_ERROR');
  }
  return { from: start.toISOString(), to: new Date(start.getTime() + DAY_MS).toISOString() };
}

// A YYYY-MM-DD date moved by a number of days.
export function addDays(date, days) {
  const moved = new Date(`${date}T00:00:00Z`);
  moved.setUTCDate(moved.getUTCDate() + days);
  return moved.toISOString().slice(0, 10);
}
