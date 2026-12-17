import { describe, expect, it } from 'vitest';
import {
  compare,
  formatLongDay,
  greeting,
  hourBars,
  hourLabel,
  hourRange,
  saleWhen,
  trend,
} from './dashboard.js';

function days(count, revenueOf = (index) => index * 100) {
  const start = Date.UTC(2026, 9, 19); // Oct 19, so the last of 60 is Dec 17
  return Array.from({ length: count }, (_, index) => ({
    day: new Date(start + index * 86400000).toISOString().slice(0, 10),
    saleCount: 1,
    revenueCents: revenueOf(index),
  }));
}

describe('greeting', () => {
  it('follows the time of day in Manila', () => {
    expect(greeting('2026-12-16T23:30:00Z')).toBe('Magandang umaga!'); // 7:30 AM
    expect(greeting('2026-12-17T07:42:00Z')).toBe('Magandang hapon!'); // 3:42 PM
    expect(greeting('2026-12-17T11:00:00Z')).toBe('Magandang gabi!'); // 7 PM
  });
});

describe('compare', () => {
  it('gives a percentage or a count', () => {
    expect(compare(1845, 1647)).toEqual({ direction: 'up', text: '12%' });
    expect(compare(402, 419)).toEqual({ direction: 'down', text: '4%' });
    expect(compare(14, 11, { asCount: true })).toEqual({ direction: 'up', text: '3 more' });
    expect(compare(5, 5)).toEqual({ direction: 'same', text: 'same as yesterday' });
  });

  it('says when yesterday had nothing to compare with', () => {
    expect(compare(500, 0)).toEqual({ direction: 'up', text: 'none yesterday by now' });
  });
});

describe('trend', () => {
  it('compares the last 7 days with the 7 before, day by day', () => {
    const result = trend(days(60), 7);
    expect(result.bars).toHaveLength(7);
    expect(result.bars[6]).toMatchObject({
      label: 'Today',
      revenueCents: 5900,
      previousCents: 5200,
    });
    expect(result.bars[0].label).toBe('Fri');
    expect(result.revenueCents).toBe([53, 54, 55, 56, 57, 58, 59].reduce((a, b) => a + b) * 100);
    expect(result.previousCents).toBe([46, 47, 48, 49, 50, 51, 52].reduce((a, b) => a + b) * 100);
  });

  it('groups 30 days into 5 bars of 6 days', () => {
    const result = trend(
      days(60, () => 100),
      30,
    );
    expect(result.bars).toHaveLength(5);
    expect(result.bars[0]).toMatchObject({
      revenueCents: 600,
      previousCents: 600,
      label: 'Nov 18',
    });
    expect(result.bars[4].title).toBe('Dec 12 – Dec 17');
    expect(result).toMatchObject({ revenueCents: 3000, previousCents: 3000 });
  });
});

describe('hours', () => {
  it('labels hours the Filipino way', () => {
    expect([0, 7, 12, 17].map(hourLabel)).toEqual(['12 AM', '7 AM', '12 NN', '5 PM']);
    expect(hourRange(17)).toBe('5–6 PM');
    expect(hourRange(11)).toBe('11 AM – 12 NN');
  });

  it('fills gaps and ranks the top 3 hours', () => {
    const bars = hourBars([
      { hour: 9, saleCount: 2, revenueCents: 300 },
      { hour: 12, saleCount: 5, revenueCents: 900 },
      { hour: 17, saleCount: 9, revenueCents: 1200 },
      { hour: 18, saleCount: 1, revenueCents: 100 },
    ]);
    expect(bars.map((bar) => bar.hour)).toEqual([9, 10, 11, 12, 13, 14, 15, 16, 17, 18]);
    expect(bars.find((bar) => bar.hour === 17).rank).toBe(1);
    expect(bars.find((bar) => bar.hour === 12).rank).toBe(2);
    expect(bars.find((bar) => bar.hour === 9).rank).toBe(3);
    expect(bars.find((bar) => bar.hour === 10)).toMatchObject({ revenueCents: 0, rank: null });
    expect(hourBars([])).toEqual([]);
  });
});

describe('dates', () => {
  it('formats the day and when a sale happened', () => {
    expect(formatLongDay('2026-12-17')).toBe('Thursday, Dec 17, 2026');
    expect(saleWhen('2026-12-17T07:42:00Z', '2026-12-17')).toBe('3:42 PM');
    expect(saleWhen('2026-12-16T10:30:00Z', '2026-12-17')).toBe('Yesterday 6:30 PM');
    expect(saleWhen('2026-12-14T17:00:00Z', '2026-12-17')).toBe('Dec 15, 1:00 AM');
  });
});
