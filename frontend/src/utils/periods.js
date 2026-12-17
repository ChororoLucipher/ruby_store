// Report periods for the Sales tab. Dates are store days written YYYY-MM-DD.

export const PERIODS = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'week', label: 'This week' },
  { id: 'month', label: 'This month' },
  { id: 'custom', label: 'Custom' },
];

export const MAX_PERIOD_DAYS = 367;

const DAY_MS = 24 * 60 * 60 * 1000;

const weekday = new Intl.DateTimeFormat('en-PH', { weekday: 'short', timeZone: 'UTC' });
const shortDay = new Intl.DateTimeFormat('en-PH', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
const fullDay = new Intl.DateTimeFormat('en-PH', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});
const monthDay = new Intl.DateTimeFormat('en-PH', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

const toDate = (isoDate) => new Date(`${isoDate}T00:00:00Z`);

export function addDays(isoDate, days) {
  return new Date(toDate(isoDate).getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

// Days from..to, both included.
export function dayCount(from, to) {
  return Math.round((toDate(to) - toDate(from)) / DAY_MS) + 1;
}

// { from, to } for a preset; weeks run Monday to Sunday.
export function presetRange(periodId, today) {
  switch (periodId) {
    case 'yesterday': {
      const day = addDays(today, -1);
      return { from: day, to: day };
    }
    case 'week': {
      const monday = addDays(today, -((toDate(today).getUTCDay() + 6) % 7));
      return { from: monday, to: addDays(monday, 6) };
    }
    case 'month': {
      const first = `${today.slice(0, 8)}01`;
      const next = toDate(first);
      next.setUTCMonth(next.getUTCMonth() + 1);
      return { from: first, to: addDays(next.toISOString().slice(0, 10), -1) };
    }
    default:
      return { from: today, to: today };
  }
}

// Message for a custom range the report can't show, or null when it is fine.
export function customRangeError(from, to) {
  if (!from || !to) return 'Choose a start and end date.';
  if (from > to) return 'The start date must be on or before the end date.';
  if (dayCount(from, to) > MAX_PERIOD_DAYS) return 'Choose a period of at most one year.';
  return null;
}

// "Mon, Dec 14 – Sun, Dec 20, 2026", or one day when from = to.
export function formatRange(from, to) {
  if (from === to) return fullDay.format(toDate(from));
  return `${shortDay.format(toDate(from))} – ${fullDay.format(toDate(to))}`;
}

// Bars for the sales chart: one per day for up to 31 days (labelled by
// weekday for a week or less, else by day number), one per 7 days after that.
export function chartBars(byDay) {
  if (byDay.length <= 31) {
    return byDay.map((day) => ({
      key: day.day,
      label:
        byDay.length <= 7 ? weekday.format(toDate(day.day)) : String(toDate(day.day).getUTCDate()),
      title: fullDay.format(toDate(day.day)),
      revenueCents: day.revenueCents,
      saleCount: day.saleCount,
      profitCents: day.profitCents,
    }));
  }
  const bars = [];
  for (let index = 0; index < byDay.length; index += 7) {
    const week = byDay.slice(index, index + 7);
    const first = week[0].day;
    const last = week[week.length - 1].day;
    bars.push({
      key: first,
      label: monthDay.format(toDate(first)),
      title: formatRange(first, last),
      revenueCents: week.reduce((sum, day) => sum + day.revenueCents, 0),
      saleCount: week.reduce((sum, day) => sum + day.saleCount, 0),
      profitCents: week.reduce((sum, day) => sum + day.profitCents, 0),
    });
  }
  return bars;
}
