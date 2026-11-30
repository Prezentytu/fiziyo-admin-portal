import { CombinedGraphQLErrors } from '@apollo/client/errors';
import { describe, expect, it } from 'vitest';

import {
  BIRTH_YEAR_MONTH_INVALID_MESSAGE,
  FEATURE_DISABLED_MESSAGE,
  PROFILE_NOT_FOUND_MESSAGE,
  ageFromBirthYearMonth,
  canPointAccountOwner,
  closeOnesErrorMessage,
  isMinorByBirthYearMonth,
  parseBirthYearMonth,
  progressRecordedByOthers,
  resolveAccountOwnerState,
} from './closeOnes';

const NOW = new Date(2026, 10, 29); // 29.11.2026

describe('parseBirthYearMonth', () => {
  it('treats an empty field as no date', () => {
    expect(parseBirthYearMonth('   ', NOW)).toEqual({ ok: true, value: null });
  });

  it('accepts RRRR-MM and normalizes a one-digit month and a dot separator', () => {
    expect(parseBirthYearMonth('2015-03', NOW)).toEqual({ ok: true, value: '2015-03' });
    expect(parseBirthYearMonth('2015-3', NOW)).toEqual({ ok: true, value: '2015-03' });
    expect(parseBirthYearMonth('2015.03', NOW)).toEqual({ ok: true, value: '2015-03' });
  });

  it('accepts the current month and rejects the next one', () => {
    expect(parseBirthYearMonth('2026-11', NOW)).toEqual({ ok: true, value: '2026-11' });
    expect(parseBirthYearMonth('2026-12', NOW)).toEqual({ ok: false, message: BIRTH_YEAR_MONTH_INVALID_MESSAGE });
    expect(parseBirthYearMonth('2027-01', NOW).ok).toBe(false);
  });

  it('rejects a bad month, a full date and text', () => {
    expect(parseBirthYearMonth('2015-13', NOW).ok).toBe(false);
    expect(parseBirthYearMonth('2015-00', NOW).ok).toBe(false);
    expect(parseBirthYearMonth('2015-03-12', NOW).ok).toBe(false);
    expect(parseBirthYearMonth('marzec 2015', NOW).ok).toBe(false);
    expect(parseBirthYearMonth('1850-01', NOW).ok).toBe(false);
  });
});

describe('ageFromBirthYearMonth / isMinorByBirthYearMonth', () => {
  it('counts age from the first day of the birth month', () => {
    expect(ageFromBirthYearMonth('2008-11', NOW)).toBe(18);
    expect(ageFromBirthYearMonth('2008-12', NOW)).toBe(17);
    expect(isMinorByBirthYearMonth('2008-11', NOW)).toBe(false);
    expect(isMinorByBirthYearMonth('2008-12', NOW)).toBe(true);
  });

  it('treats an unknown date as an adult', () => {
    expect(ageFromBirthYearMonth(null, NOW)).toBeNull();
    expect(isMinorByBirthYearMonth(undefined, NOW)).toBe(false);
  });
});

describe('resolveAccountOwnerState', () => {
  const owner = { userId: 'owner-1', displayName: 'Ania Nowak', initials: 'AN' };

  it('is none for a regular patient', () => {
    expect(resolveAccountOwnerState({ accountOwner: null })).toEqual({ kind: 'none' });
    expect(resolveAccountOwnerState(null)).toEqual({ kind: 'none' });
  });

  it('hides the owner until they accept', () => {
    expect(resolveAccountOwnerState({ accountOwner: owner, accountOwnerAcceptedAt: null })).toEqual({ kind: 'awaiting' });
  });

  it('is declined when the owner refused the profile', () => {
    expect(resolveAccountOwnerState({ accountOwner: null, accountOwnerDeclinedAt: '2026-11-29T08:00:00Z' })).toEqual({
      kind: 'declined',
      declinedAt: '2026-11-29T08:00:00Z',
    });
  });

  it('shows the owner after consent', () => {
    expect(
      resolveAccountOwnerState({ accountOwner: owner, accountOwnerAcceptedAt: '2026-11-28T10:00:00Z' })
    ).toEqual({ kind: 'active', owner, acceptedAt: '2026-11-28T10:00:00Z' });
  });
});

describe('canPointAccountOwner', () => {
  const noLogin = { isShadowUser: true, email: '' };

  it('allows a patient without login and e-mail unless the owner already accepted', () => {
    expect(canPointAccountOwner({ kind: 'declined', declinedAt: 'x' }, noLogin)).toBe(true);
    expect(canPointAccountOwner({ kind: 'awaiting' }, noLogin)).toBe(true);
    expect(canPointAccountOwner({ kind: 'none' }, noLogin)).toBe(true);
    expect(
      canPointAccountOwner({ kind: 'active', owner: { userId: 'o', displayName: 'Ania', initials: 'A' }, acceptedAt: 'x' }, noLogin)
    ).toBe(false);
  });

  it('refuses a patient with own e-mail or own login', () => {
    expect(canPointAccountOwner({ kind: 'none' }, { isShadowUser: true, email: 'jan@example.pl' })).toBe(false);
    expect(canPointAccountOwner({ kind: 'none' }, { isShadowUser: false, email: '' })).toBe(false);
  });
});

describe('progressRecordedByOthers', () => {
  it('marks only executions recorded by another account', () => {
    const ids = progressRecordedByOthers('patient-1', [
      { id: 'a', recordedByUserId: 'owner-1' },
      { id: 'b', recordedByUserId: 'patient-1' },
      { id: 'c', recordedByUserId: null },
      { id: 'd' },
    ]);
    expect([...ids]).toEqual(['a']);
  });
});

describe('closeOnesErrorMessage', () => {
  it('maps FEATURE_DISABLED to the clinic flag message', () => {
    const error = new CombinedGraphQLErrors({ errors: [{ message: 'off', extensions: { code: 'FEATURE_DISABLED' } }] });
    expect(closeOnesErrorMessage(error)).toBe(FEATURE_DISABLED_MESSAGE);
  });

  it('passes the backend message for BIRTH_YEAR_MONTH_INVALID', () => {
    const error = new CombinedGraphQLErrors({
      errors: [{ message: 'Data z przyszłości', extensions: { code: 'BIRTH_YEAR_MONTH_INVALID' } }],
    });
    expect(closeOnesErrorMessage(error)).toBe('Data z przyszłości');
  });

  it('maps PROFILE_NOT_FOUND to a clinic-side explanation', () => {
    const error = new CombinedGraphQLErrors({ errors: [{ message: 'x', extensions: { code: 'PROFILE_NOT_FOUND' } }] });
    expect(closeOnesErrorMessage(error)).toBe(PROFILE_NOT_FOUND_MESSAGE);
  });

  it('returns null for other errors', () => {
    expect(closeOnesErrorMessage(new Error('Failed to fetch'))).toBeNull();
  });
});
