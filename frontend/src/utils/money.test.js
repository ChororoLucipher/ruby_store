import {
  centsToInput,
  formatCents,
  formatPriceRange,
  parsePesoToCents,
  parseWholeNumber,
} from './money.js';

describe('parsePesoToCents', () => {
  it.each([
    ['12', 1200],
    ['12.5', 1250],
    ['12.50', 1250],
    ['0.05', 5],
    ['.5', 50],
    ['1,250.75', 125075],
    ['₱ 15', 1500],
    ['0', 0],
  ])('%s -> %i', (input, cents) => {
    expect(parsePesoToCents(input)).toBe(cents);
  });

  it.each(['', 'abc', '-5', '12.345', '1.2.3', '12.'])('rejects %j', (input) => {
    expect(parsePesoToCents(input)).toBeNull();
  });

  it('has no floating point drift', () => {
    expect(parsePesoToCents('19.99')).toBe(1999);
    expect(parsePesoToCents('0.29')).toBe(29);
  });
});

describe('formatting', () => {
  it('formats pesos', () => {
    expect(formatCents(1250)).toBe('₱12.50');
    expect(formatCents(125075)).toBe('₱1,250.75');
  });

  it('shows a single price or a range', () => {
    expect(formatPriceRange([{ priceCents: 1800 }])).toBe('₱18.00');
    expect(formatPriceRange([{ priceCents: 4500 }, { priceCents: 1500 }])).toBe('₱15.00 – ₱45.00');
  });

  it('converts centavos back to input text', () => {
    expect(centsToInput(1250)).toBe('12.50');
    expect(centsToInput(null)).toBe('');
  });

  it('parses whole numbers only', () => {
    expect(parseWholeNumber('48')).toBe(48);
    expect(parseWholeNumber('4.5')).toBeNull();
    expect(parseWholeNumber('-1')).toBeNull();
  });
});
