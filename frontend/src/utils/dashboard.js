// Numbers and labels for the Dashboard. Days are store days (YYYY-MM-DD),
// listed oldest first with today last.

const STORE_TIMEZONE = 'Asia/Manila';

const hourFormatter = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  hourCycle: 'h23',
  timeZone: STORE_TIMEZONE,
});
const timeFormatter = new Intl.DateTimeFormat('en-PH', {
  hour: 'numeric',
  minute: '2-digit',
  timeZone: STORE_TIMEZONE,
});
const weekday = new Intl.DateTimeFormat('en-PH', { weekday: 'short', timeZone: 'UTC' });
const monthDay = new Intl.DateTimeFormat('en-PH', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
const fullDay = new Intl.DateTimeFormat('en-PH', {
  weekday: 'long',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

const toDate = (isoDate) => new Date(`${isoDate}T00:00:00Z`);
const sum = (days, field) => days.reduce((total, day) => total + day[field], 0);

export const TREND_LENGTHS = [7, 30];
// The 30-day trend shows one bar per 6 days, so both periods split evenly.
const GROUP_DAYS = 6;

// Hour of day (0-23) in Manila.
export function storeHour(timestamp) {
  return Number(hourFormatter.format(new Date(timestamp)));
}

export function greeting(timestamp) {
  const hour = storeHour(timestamp);
  if (hour < 12) return 'Magandang umaga!';
  if (hour < 18) return 'Magandang hapon!';
  return 'Magandang gabi!';
}

// "Thursday, Dec 17, 2026"
export function formatLongDay(isoDate) {
  return fullDay.format(toDate(isoDate));
}

// "3:42 PM" in Manila time.
export function formatTime(timestamp) {
  return timeFormatter.format(new Date(timestamp));
}

// Change from previous to current: { direction: 'up' | 'down' | 'same', text }.
// asCount shows the difference ("3 more"), otherwise a percentage. When
// there was nothing to compare with, the text says so.
export function compare(current, previous, { asCount = false } = {}) {
  if (current === previous) return { direction: 'same', text: 'same as yesterday' };
  const direction = current > previous ? 'up' : 'down';
  if (asCount) {
    const difference = Math.abs(current - previous);
    return { direction, text: `${difference} ${direction === 'up' ? 'more' : 'fewer'}` };
  }
  if (previous <= 0) return { direction, text: 'none yesterday by now' };
  const percent = Math.round((Math.abs(current - previous) / previous) * 100);
  return { direction, text: `${percent}%` };
}

// The last `length` days against the `length` days before them, with bars
// that pair each part of this period with the same part of the previous one.
export function trend(days, length) {
  const current = days.slice(-length);
  const previous = days.slice(-2 * length, -length);
  const size = length <= 7 ? 1 : GROUP_DAYS;
  const bars = [];
  for (let index = 0; index < current.length; index += size) {
    const part = current.slice(index, index + size);
    const before = previous.slice(index, index + size);
    const first = part[0].day;
    const last = part[part.length - 1].day;
    const isToday = last === days[days.length - 1].day;
    bars.push({
      key: first,
      label:
        size === 1
          ? isToday
            ? 'Today'
            : weekday.format(toDate(first))
          : monthDay.format(toDate(first)),
      title:
        size === 1
          ? monthDay.format(toDate(first))
          : `${monthDay.format(toDate(first))} – ${monthDay.format(toDate(last))}`,
      revenueCents: sum(part, 'revenueCents'),
      saleCount: sum(part, 'saleCount'),
      previousCents: sum(before, 'revenueCents'),
    });
  }
  return {
    revenueCents: sum(current, 'revenueCents'),
    previousCents: sum(previous, 'revenueCents'),
    bars,
  };
}

// "7 AM", "12 NN", "5 PM"
export function hourLabel(hour) {
  if (hour === 0) return '12 AM';
  if (hour === 12) return '12 NN';
  return hour < 12 ? `${hour} AM` : `${hour - 12} PM`;
}

// "5–6 PM"
export function hourRange(hour) {
  const end = (hour + 1) % 24;
  const suffix = (value) => (value < 12 ? 'AM' : 'PM');
  const short = (value) => (value % 12 === 0 ? 12 : value % 12);
  if (suffix(hour) === suffix(end) && end !== 12)
    return `${short(hour)}–${short(end)} ${suffix(end)}`;
  return `${hourLabel(hour)} – ${hourLabel(end)}`;
}

// Every hour from the first to the last one with sales (gaps as zero), the
// top 3 by revenue marked with their rank.
export function hourBars(busiestHours) {
  if (busiestHours.length === 0) return [];
  const byHour = new Map(busiestHours.map((entry) => [entry.hour, entry]));
  const ranked = [...busiestHours]
    .sort((a, b) => b.revenueCents - a.revenueCents || a.hour - b.hour)
    .slice(0, 3)
    .map((entry) => entry.hour);
  const first = Math.min(...byHour.keys());
  const last = Math.max(...byHour.keys());
  const bars = [];
  for (let hour = first; hour <= last; hour += 1) {
    const entry = byHour.get(hour);
    const rank = ranked.indexOf(hour);
    bars.push({
      hour,
      revenueCents: entry?.revenueCents ?? 0,
      saleCount: entry?.saleCount ?? 0,
      rank: rank === -1 ? null : rank + 1,
    });
  }
  return bars;
}

// "3:42 PM", "Yesterday 6:30 PM" or "Dec 15, 3:42 PM" for a recent sale.
export function saleWhen(timestamp, today) {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: STORE_TIMEZONE }).format(
    new Date(timestamp),
  );
  const time = formatTime(timestamp);
  if (day === today) return time;
  const yesterday = new Date(toDate(today).getTime() - 86400000).toISOString().slice(0, 10);
  if (day === yesterday) return `Yesterday ${time}`;
  return `${monthDay.format(toDate(day))}, ${time}`;
}
