import type { FieldHelp } from '@/utils/fieldHelp';

/**
 * Tryb odliczania powtórzeń (T-0096, decyzja 02.12):
 * - `timed`: czas powtórzenia > 0, aplikacja odlicza każde powtórzenie,
 * - `manual`: jawne 0, fizjoterapeuta wybrał „Pacjent liczy sam”,
 * - `unset`: pole puste na każdym poziomie, nikt nie zdecydował (pacjent i tak liczy sam).
 */
export type TimerMode = 'timed' | 'manual' | 'unset';

/** Plakietka formularza: `off` dla ćwiczeń spoza powtórzeń (szkic, na czas), gdzie brak czasu powtórzenia jest normą. */
export type TimerBadgeMode = TimerMode | 'off';

/** Czas, który formularz podpowiada przy pustym polu (ten sam kanon co szacunki w aplikacji pacjenta). */
export const SUGGESTED_REP_SECONDS = 3;

/** Wartość własna wygrywa, puste pole dziedziczy z poziomu wyżej (pozycja → ćwiczenie). */
export function resolveTimerMode(
  executionTime: number | null | undefined,
  inheritedExecutionTime?: number | null
): TimerMode {
  const effective = executionTime ?? inheritedExecutionTime ?? null;
  if (effective == null || !Number.isFinite(effective)) return 'unset';
  return effective > 0 ? 'timed' : 'manual';
}

/** Rozróżnienie „puste” i „liczy sam” ma sens tylko dla ćwiczenia na powtórzenia. */
export function resolveTimerBadgeMode(mode: TimerMode, exerciseType: string): TimerBadgeMode {
  if (mode === 'timed' || exerciseType === 'reps') return mode;
  return 'off';
}

export function getTimerModeLabel(mode: TimerBadgeMode): string {
  if (mode === 'timed') return 'Timer w aplikacji';
  if (mode === 'off') return 'Timer wyłączony';
  if (mode === 'manual') return 'Pacjent liczy sam';
  return 'Czas nie ustawiony';
}

export function getTimerModeDescription(mode: TimerBadgeMode): FieldHelp {
  if (mode === 'off') {
    return {
      summary: 'Czas powtórzenia jest pusty, więc pacjent ćwiczy bez odliczania.',
      points: [{ term: 'Włączenie', text: 'wpisz sekundy w polu „Czas powtórzenia”.' }],
    };
  }
  if (mode === 'timed') {
    return {
      summary: 'Aplikacja pacjenta odlicza sekundy przy każdym powtórzeniu.',
      points: [{ term: 'Liczenie przez pacjenta', text: 'wpisz 0 w polu „Czas powtórzenia”.' }],
    };
  }
  if (mode === 'manual') {
    return {
      summary: 'Wybrane świadomie: pacjent liczy powtórzenia sam i stuka po każdym.',
      points: [{ term: 'Odliczanie', text: 'wpisz sekundy w polu „Czas powtórzenia”.' }],
    };
  }
  return {
    summary: 'Czas powtórzenia jest pusty, więc pacjent liczy powtórzenia sam, choć nikt tego nie wybrał.',
    points: [
      { term: 'Odliczanie', text: 'wpisz sekundy w polu „Czas powtórzenia”.' },
      { term: 'Bez odliczania', text: 'wybierz „Pacjent liczy sam”.' },
    ],
  };
}
