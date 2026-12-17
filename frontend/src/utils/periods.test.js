import { describe, expect, it } from 'vitest';
import { chartBars, customRangeError, dayCount, formatRange, presetRange } from './periods.js';

describe('presetRange', () => {
  it('handles today and yesterday', () => {
    expect(presetRange('today', '2026-12-17')).toEqual({ from: '2026-12-17', to: '2026-12-17' });
    expect(presetRange('yesterday', '2027-01-01')).toEqual({
      from: '2026-12-31',
      to: '2026-12-31',
    });
  });

  it('runs weeks Monday to Sunday', () => {
    // 2026-12-17 is a Thursday, 2026-12-20 a Sunday, 2026-12-14 a Monday.
    expect(presetRange('week', '2026-12-17')).toEqual({ from: '2026-12-14', to: '2026-12-20' });
    expect(presetRange('week', '2026-12-20')).toEqual({ from: '2026-12-14', to: '2026-12-20' });
    expect(presetRange('week', '2026-12-14')).toEqual({ from: '2026-12-14', to: '2026-12-20' });
  });

  it('covers the whole month', () => {
    expect(presetRange('month', '2026-12-17')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(presetRange('month', '2028-02-10')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
  });
});

describe('customRangeError', () => {
  it('accepts a valid range up to a year', () => {
    expect(customRangeError('2026-12-01', '2026-12-01')).toBeNull();
    expect(customRangeError('2026-01-01', '2027-01-02')).toBeNull();
  });

  it('rejects missing, reversed and too-long ranges', () => {
    expect(customRangeError('', '2026-12-01')).toMatch(/start and end/);
    expect(customRangeError('2026-12-02', '2026-12-01')).toMatch(/on or before/);
    expect(customRangeError('2026-01-01', '2027-01-03')).toMatch(/one year/);
  });
});

describe('formatRange / dayCount', () => {
  it('formats one day or a range', () => {
    expect(formatRange('2026-12-17', '2026-12-17')).toBe('Thu, Dec 17, 2026');
    expect(formatRange('2026-12-14', '2026-12-20')).toBe('Mon, Dec 14 – Sun, Dec 20, 2026');
    expect(dayCount('2026-12-14', '2026-12-20')).toBe(7);
  });
});

describe('chartBars', () => {
  const days = (count) =>
    Array.from({ length: count }, (_, index) => ({
      day: `2026-12-${String(index + 1).padStart(2, '0')}`,
      saleCount: 1,
      revenueCents: 100,
      profitCents: 10,
    }));

  it('labels a week by weekday and a month by day number', () => {
    expect(chartBars(days(7)).map((bar) => bar.label)).toEqual([
      'Tue',
      'Wed',
      'Thu',
      'Fri',
      'Sat',
      'Sun',
      'Mon',
    ]);
    expect(chartBars(days(31)).at(-1).label).toBe('31');
  });

  it('groups longer periods into weeks', () => {
    const many = [
      ...days(31),
      ...days(10).map((day) => ({ ...day, day: day.day.replace('2026-12', '2027-01') })),
    ];
    const bars = chartBars(many);
    expect(bars).toHaveLength(6);
    expect(bars[0]).toMatchObject({
      label: 'Dec 1',
      saleCount: 7,
      revenueCents: 700,
      profitCents: 70,
    });
    expect(bars.at(-1)).toMatchObject({ label: 'Jan 5', saleCount: 6 });
  });
});
