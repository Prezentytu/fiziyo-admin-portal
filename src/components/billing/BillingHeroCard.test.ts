import { describe, expect, it } from 'vitest';
import { formatPolishMonthYear } from './BillingHeroCard';

describe('formatPolishMonthYear', () => {
  it('names the billing month in Polish', () => {
    expect(formatPolishMonthYear(1, 2027)).toBe('Styczeń 2027');
    expect(formatPolishMonthYear(12, 2026)).toBe('Grudzień 2026');
  });
});
