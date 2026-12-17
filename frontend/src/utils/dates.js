// The store is in the Philippines; dates and times are shown in Manila time.
const STORE_TIMEZONE = 'Asia/Manila';

const dayFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: STORE_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const shortDate = new Intl.DateTimeFormat('en-PH', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
const longDate = new Intl.DateTimeFormat('en-PH', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});
const dateTime = new Intl.DateTimeFormat('en-PH', {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: STORE_TIMEZONE,
});

// Today's date in Manila as YYYY-MM-DD.
export function storeToday(now = new Date()) {
  return dayFormatter.format(now);
}

// "2026-12-17" -> "Dec 17" (or "Dec 17, 2026" with the year).
export function formatDay(isoDate, { withYear = false } = {}) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  return (withYear ? longDate : shortDate).format(date);
}

// Timestamp -> "Dec 17, 3:42 PM" in Manila time.
export function formatDateTime(timestamp) {
  return dateTime.format(new Date(timestamp));
}
