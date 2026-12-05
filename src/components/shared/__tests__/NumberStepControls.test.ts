import { describe, expect, it } from 'vitest';
import { nextStepValue } from '../NumberStepControls';

describe('nextStepValue', () => {
  it('dodaje i odejmuje krok', () => {
    expect(nextStepValue(6, 1, { step: 1 })).toBe(7);
    expect(nextStepValue(6, -1, { step: 1 })).toBe(5);
  });

  it('przyciąga do wielokrotności kroku (przerwa co 5 s)', () => {
    expect(nextStepValue(32, 1, { step: 5 })).toBe(35);
    expect(nextStepValue(32, -1, { step: 5 })).toBe(30);
    expect(nextStepValue(30, 1, { step: 5 })).toBe(35);
    expect(nextStepValue(30, -1, { step: 5 })).toBe(25);
  });

  it('liczy ułamki bez śmieci zmiennoprzecinkowych', () => {
    expect(nextStepValue(2, 1, { step: 0.5 })).toBe(2.5);
    expect(nextStepValue(0.1, 1, { step: 0.5 })).toBe(0.5);
    expect(nextStepValue(2.5, -1, { step: 0.5 })).toBe(2);
  });

  it('pilnuje min i max', () => {
    expect(nextStepValue(0, -1, { min: 0, step: 1 })).toBe(0);
    expect(nextStepValue(300, 1, { max: 300, step: 5 })).toBe(300);
    expect(nextStepValue(1, -1, { min: 1, step: 1 })).toBe(1);
  });

  it('puste pole: plus daje pierwszy krok od minimum, minus nic', () => {
    expect(nextStepValue(null, 1, { step: 0.5 })).toBe(0.5);
    expect(nextStepValue(undefined, 1, { min: 1, step: 50 })).toBe(50);
    expect(nextStepValue(null, 1, { min: 10, step: 1 })).toBe(10);
    expect(nextStepValue(null, -1, { step: 1 })).toBeNull();
  });
});
