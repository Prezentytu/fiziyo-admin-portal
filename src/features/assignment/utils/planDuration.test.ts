import { describe, expect, it } from 'vitest';
import { addDays, addWeeks } from 'date-fns';
import {
  detectPlanDurationMode,
  formatPlanLength,
  formatWeeks,
  getApproxPlanWeeks,
  MAX_CUSTOM_PLAN_WEEKS,
} from './planDuration';

const start = new Date(2026, 11, 7);

describe('detectPlanDurationMode', () => {
  it('rozpoznaje kafelek po liczbie tygodni', () => {
    expect(detectPlanDurationMode(start, addWeeks(start, 2))).toBe(2);
    expect(detectPlanDurationMode(start, addWeeks(start, 4))).toBe(4);
    expect(detectPlanDurationMode(start, addWeeks(start, 8))).toBe(8);
  });

  it('toleruje przesunięcie o jeden dzień', () => {
    expect(detectPlanDurationMode(start, addDays(addWeeks(start, 4), 1))).toBe(4);
    expect(detectPlanDurationMode(start, addDays(addWeeks(start, 4), -1))).toBe(4);
  });

  it('inna długość to opcja własna', () => {
    expect(detectPlanDurationMode(start, addWeeks(start, 3))).toBe('CUSTOM');
    expect(detectPlanDurationMode(start, addWeeks(start, 6))).toBe('CUSTOM');
    expect(detectPlanDurationMode(start, addWeeks(start, 12))).toBe('CUSTOM');
    expect(detectPlanDurationMode(start, addDays(start, 10))).toBe('CUSTOM');
  });
});

describe('getApproxPlanWeeks', () => {
  it('zaokrągla i trzyma się granic', () => {
    expect(getApproxPlanWeeks(start, addDays(start, 10))).toBe(1);
    expect(getApproxPlanWeeks(start, addDays(start, 11))).toBe(2);
    expect(getApproxPlanWeeks(start, start)).toBe(1);
    expect(getApproxPlanWeeks(start, addWeeks(start, 80))).toBe(MAX_CUSTOM_PLAN_WEEKS);
  });
});

describe('formatowanie długości', () => {
  it('odmienia tygodnie', () => {
    expect(formatWeeks(1)).toBe('1 tydzień');
    expect(formatWeeks(3)).toBe('3 tygodnie');
    expect(formatWeeks(5)).toBe('5 tygodni');
    expect(formatWeeks(12)).toBe('12 tygodni');
    expect(formatWeeks(22)).toBe('22 tygodnie');
  });

  it('łączy tygodnie i dni', () => {
    expect(formatPlanLength(42)).toBe('6 tygodni');
    expect(formatPlanLength(38)).toBe('5 tygodni i 3 dni');
    expect(formatPlanLength(8)).toBe('1 tydzień i 1 dzień');
    expect(formatPlanLength(4)).toBe('4 dni');
  });
});
