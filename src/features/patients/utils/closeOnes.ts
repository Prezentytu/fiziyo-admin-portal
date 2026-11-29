import type { CarePerson } from '@/graphql/types/user.types';

import { getGraphQLErrorCode, getGraphQLErrorMessage } from './patientConsent';

/** SPEC-067: pacjent na koncie bliskiej osoby (formularz i karta pacjenta). Klucz z `/api/me/features`. */
export const CLOSE_ONES_PROFILES_FEATURE_FLAG = 'closeOnesProfiles';

export const FEATURE_DISABLED = 'FEATURE_DISABLED';
export const BIRTH_YEAR_MONTH_INVALID = 'BIRTH_YEAR_MONTH_INVALID';

export const FEATURE_DISABLED_MESSAGE =
  'Pacjenci na koncie bliskiej osoby nie są jeszcze włączeni dla tego gabinetu.';
export const BIRTH_YEAR_MONTH_INVALID_MESSAGE = 'Wpisz rok i miesiąc w formacie RRRR-MM, nie z przyszłości.';

const BIRTH_YEAR_MONTH = /^(\d{4})-(\d{2})$/;
const MIN_BIRTH_YEAR = 1900;

export type BirthYearMonthResult = { ok: true; value: string | null } | { ok: false; message: string };

/**
 * „RRRR-MM” z pola formularza. Puste = brak daty (null). Ta sama reguła co w backendzie: miesiąc 01–12 i nie
 * później niż bieżący miesiąc. Akceptuje też „RRRR-M” i „RRRR.MM”, bo tak terapeuci wpisują z pamięci.
 */
export function parseBirthYearMonth(input: string, now: Date = new Date()): BirthYearMonthResult {
  const trimmed = input.trim().replace(/[./]/, '-');
  if (!trimmed) return { ok: true, value: null };
  const padded = /^\d{4}-\d$/.test(trimmed) ? `${trimmed.slice(0, 5)}0${trimmed.slice(5)}` : trimmed;
  const match = BIRTH_YEAR_MONTH.exec(padded);
  if (!match) return { ok: false, message: BIRTH_YEAR_MONTH_INVALID_MESSAGE };
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12 || year < MIN_BIRTH_YEAR) return { ok: false, message: BIRTH_YEAR_MONTH_INVALID_MESSAGE };
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  if (year > currentYear || (year === currentYear && month > currentMonth)) {
    return { ok: false, message: BIRTH_YEAR_MONTH_INVALID_MESSAGE };
  }
  return { ok: true, value: padded };
}

/** Pełne lata od pierwszego dnia miesiąca urodzin (jak backend: bez dnia nie trzymamy dorosłego dłużej). */
export function ageFromBirthYearMonth(birthYearMonth: string | null | undefined, now: Date = new Date()): number | null {
  const match = birthYearMonth ? BIRTH_YEAR_MONTH.exec(birthYearMonth) : null;
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const currentMonth = now.getMonth() + 1;
  return now.getFullYear() - year - (currentMonth < month ? 1 : 0);
}

export function isMinorByBirthYearMonth(birthYearMonth: string | null | undefined, now: Date = new Date()): boolean {
  const age = ageFromBirthYearMonth(birthYearMonth, now);
  return age !== null && age < 18;
}

/**
 * Stan konta, na którym pacjent ćwiczy. Do zgody nie pokazujemy imienia właściciela: gabinet nie może się
 * dowiedzieć, czy pod e-mailem jest konto i czyje.
 */
export type AccountOwnerState =
  | { kind: 'none' }
  | { kind: 'awaiting' }
  | { kind: 'active'; owner: CarePerson; acceptedAt: string };

export function resolveAccountOwnerState(patient: {
  accountOwner?: CarePerson | null;
  accountOwnerAcceptedAt?: string | null;
} | null | undefined): AccountOwnerState {
  if (!patient?.accountOwner) return { kind: 'none' };
  if (!patient.accountOwnerAcceptedAt) return { kind: 'awaiting' };
  return { kind: 'active', owner: patient.accountOwner, acceptedAt: patient.accountOwnerAcceptedAt };
}

/** Id wykonań zapisanych z innego konta niż pacjent (token profilu zapisuje właściciela). */
export function progressRecordedByOthers(
  patientId: string,
  progress: ReadonlyArray<{ id: string; recordedByUserId?: string | null }>
): ReadonlySet<string> {
  return new Set(
    progress.filter((item) => item.recordedByUserId && item.recordedByUserId !== patientId).map((item) => item.id)
  );
}

/** Komunikat dla błędów SPEC-067; null = nie nasz kod, wołający pokazuje swój. */
export function closeOnesErrorMessage(error: unknown): string | null {
  const code = getGraphQLErrorCode(error);
  if (code === FEATURE_DISABLED) return FEATURE_DISABLED_MESSAGE;
  if (code === BIRTH_YEAR_MONTH_INVALID) return getGraphQLErrorMessage(error, BIRTH_YEAR_MONTH_INVALID_MESSAGE);
  return null;
}
