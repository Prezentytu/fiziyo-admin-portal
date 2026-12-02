import { describe, expect, it } from 'vitest';

import { fieldHelpToText } from '@/utils/fieldHelp';

import {
  getTimerModeDescription,
  getTimerModeLabel,
  resolveTimerBadgeMode,
  resolveTimerMode,
} from '../timerModeCopy';

describe('timerModeCopy', () => {
  it('rozróżnia puste pole, jawne 0 i sekundy (T-0096)', () => {
    expect(resolveTimerMode(null)).toBe('unset');
    expect(resolveTimerMode(undefined, null)).toBe('unset');
    expect(resolveTimerMode(0)).toBe('manual');
    expect(resolveTimerMode(4)).toBe('timed');
  });

  it('puste pole dziedziczy z poziomu wyżej, własna wartość wygrywa', () => {
    expect(resolveTimerMode(null, 3)).toBe('timed');
    expect(resolveTimerMode(null, 0)).toBe('manual');
    expect(resolveTimerMode(0, 3)).toBe('manual');
  });

  it('poza powtórzeniami nie odróżnia pustego od zera', () => {
    expect(resolveTimerBadgeMode('unset', 'time')).toBe('off');
    expect(resolveTimerBadgeMode('manual', 'draft')).toBe('off');
    expect(resolveTimerBadgeMode('timed', 'time')).toBe('timed');
    expect(resolveTimerBadgeMode('unset', 'reps')).toBe('unset');
  });

  it('nie używa żargonu BEZ TIMERA', () => {
    expect(getTimerModeLabel('off')).toBe('Timer wyłączony');
    expect(getTimerModeLabel('timed')).toBe('Timer w aplikacji');
    expect(getTimerModeLabel('manual')).toBe('Pacjent liczy sam');
    expect(getTimerModeLabel('unset')).toBe('Czas nie ustawiony');
  });

  it('wyjaśnia związek z czasem powtórzenia', () => {
    expect(fieldHelpToText(getTimerModeDescription('off'))).toContain('Czas powtórzenia jest pusty');
    expect(fieldHelpToText(getTimerModeDescription('timed'))).toContain('odlicza sekundy');
    expect(fieldHelpToText(getTimerModeDescription('unset'))).toContain('nikt tego nie wybrał');
  });
});
