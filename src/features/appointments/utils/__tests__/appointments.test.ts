import { describe, expect, it } from 'vitest';

import type { AppointmentAgendaItem } from '@/graphql/types';
import {
  appointmentsBadge,
  canConfirm,
  canPropose,
  canRespond,
  contactPhoneHint,
  contextLine,
  groupAgendaByDay,
  isValidBookingUrl,
  isValidContactPhone,
  preferenceLabel,
  resolveTherapistChoice,
  suggestedDate,
  validateSlots,
  type SlotDraft,
} from '../appointments';

const now = new Date(2026, 11, 2, 10, 0); // środa 2 grudnia 2026, 10:00 czasu lokalnego
const draft = (date: string, time: string, durationMin = 45): SlotDraft => ({
  date,
  time,
  durationMin,
  clinicId: '',
  therapistId: 'therapist-1',
});

describe('preferenceLabel', () => {
  it('łączy pory w kolejności dnia', () => {
    expect(preferenceLabel(['EVENING', 'AFTERNOON'], 'THIS_WEEK')).toBe('po południu lub wieczorem, w tym tygodniu');
    expect(preferenceLabel(['MORNING', 'AFTERNOON', 'EVENING'], 'ANY')).toBe(
      'rano, po południu lub wieczorem, w dowolnym tygodniu'
    );
    expect(preferenceLabel(['MORNING'], 'NEXT_WEEK')).toBe('rano, w przyszłym tygodniu');
  });
});

describe('dozwolone odpowiedzi', () => {
  it('propozycje tylko na otwartą prośbę', () => {
    expect(canPropose('OPEN')).toBe(true);
    expect(canPropose('PROPOSED')).toBe(false);
  });

  it('termin po telefonie da się wpisać przy prośbie zamkniętej telefonem, nie przy wycofanej', () => {
    expect(canConfirm('CALL_BACK')).toBe(true);
    expect(canConfirm('NEEDS_CALL')).toBe(true);
    expect(canConfirm('WITHDRAWN')).toBe(false);
    expect(canConfirm('CONFIRMED')).toBe(false);
  });

  it('pozostałe przyciski tylko dla prośby otwartej', () => {
    expect(canRespond('OPEN')).toBe(true);
    expect(canRespond('PROPOSED')).toBe(true);
    expect(canRespond('DECLINED')).toBe(false);
  });
});

describe('validateSlots', () => {
  it('pomija puste wiersze, sortuje i zamienia na ISO', () => {
    const result = validateSlots([draft('2026-12-04', '18:00'), draft('', ''), draft('2026-12-03', '17:15')], now);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.slots.map((slot) => new Date(slot.startsAt).getDate())).toEqual([3, 4]);
      expect(result.slots[0].clinicId).toBeNull();
      expect(result.slots[0].therapistId).toBe('therapist-1');
    }
  });

  it('odrzuca brak terminu, przeszłość, powtórkę, zły czas trwania i więcej niż trzy', () => {
    expect(validateSlots([draft('', '')], now)).toEqual({ ok: false, error: 'Wpisz co najmniej jeden termin.' });
    expect(validateSlots([draft('2026-12-02', '09:00')], now).ok).toBe(false);
    expect(validateSlots([draft('2026-12-03', '17:15'), draft('2026-12-03', '17:15')], now).ok).toBe(false);
    expect(validateSlots([draft('2026-12-03', '17:15', 5)], now).ok).toBe(false);
    expect(
      validateSlots(
        [
          draft('2026-12-03', '10:00'),
          draft('2026-12-03', '11:00'),
          draft('2026-12-03', '12:00'),
          draft('2026-12-03', '13:00'),
        ],
        now
      ).ok
    ).toBe(false);
  });

  it('potwierdzenie przyjmuje dokładnie jeden termin', () => {
    expect(validateSlots([draft('2026-12-03', '10:00'), draft('2026-12-03', '11:00')], now, 1).ok).toBe(false);
  });
});

describe('resolveTherapistChoice', () => {
  it('uses the lead therapist until the user picks someone', () => {
    expect(resolveTherapistChoice(null, 'lead-1')).toBe('lead-1');
  });

  it('keeps an explicit "Bez przypisania" instead of falling back to the lead', () => {
    expect(resolveTherapistChoice('', 'lead-1')).toBe('');
  });

  it('keeps another picked therapist', () => {
    expect(resolveTherapistChoice('other-2', 'lead-1')).toBe('other-2');
  });
});

describe('suggestedDate', () => {
  it('w tym tygodniu: jutro; w przyszłym: najbliższy poniedziałek', () => {
    expect(suggestedDate('THIS_WEEK', now)).toBe('2026-12-03');
    expect(suggestedDate('NEXT_WEEK', now)).toBe('2026-12-07');
    expect(suggestedDate('NEXT_WEEK', new Date(2026, 11, 7, 9))).toBe('2026-12-14');
  });
});

describe('contextLine', () => {
  it('mówi o końcu planu, ostatnim ćwiczeniu i bólu', () => {
    const line = contextLine(
      {
        planEndsAt: new Date(2026, 11, 3).toISOString(),
        lastExercisedAt: new Date(2026, 11, 1, 20).toISOString(),
        lastPainNrs: 3,
      },
      now
    );
    expect(line).toContain('plan kończy się');
    expect(line).toContain('ćwiczył wczoraj');
    expect(line).toContain('ostatni ból 3 na 10');
  });

  it('pacjent bez ćwiczeń', () => {
    expect(contextLine({ planEndsAt: null, lastExercisedAt: null, lastPainNrs: null }, now)).toBe(
      'jeszcze nie ćwiczył'
    );
  });
});

describe('groupAgendaByDay', () => {
  const item = (id: string, startsAt: Date): AppointmentAgendaItem => ({
    patientId: 'p',
    patientName: 'Jan',
    requestId: null,
    appointment: {
      id,
      startsAt: startsAt.toISOString(),
      durationMin: 45,
      status: 'CONFIRMED',
      source: 'MANUAL',
      therapistName: null,
      clinicName: null,
      clinicAddress: null,
    },
  });

  it('grupuje po dniu i sortuje po godzinie', () => {
    const groups = groupAgendaByDay([
      item('c', new Date(2026, 11, 3, 17, 15)),
      item('a', new Date(2026, 11, 1, 16, 30)),
      item('b', new Date(2026, 11, 3, 9, 0)),
    ]);
    expect(groups.map((group) => group.items.map((entry) => entry.appointment.id))).toEqual([['a'], ['b', 'c']]);
  });
});

describe('isValidBookingUrl', () => {
  it('tylko https z domeną, bez danych logowania', () => {
    expect(isValidBookingUrl('https://www.znanylekarz.pl/placowki/x')).toBe(true);
    expect(isValidBookingUrl('http://www.znanylekarz.pl')).toBe(false);
    expect(isValidBookingUrl('javascript:alert(1)')).toBe(false);
    expect(isValidBookingUrl('https://user:pass@booksy.com')).toBe(false);
    expect(isValidBookingUrl('nie link')).toBe(false);
  });
});

describe('appointmentsBadge', () => {
  it('zero przy braku danych', () => {
    expect(appointmentsBadge(undefined)).toBe(0);
    expect(appointmentsBadge(null)).toBe(0);
    expect(appointmentsBadge(2)).toBe(2);
  });
});

describe('telefon do umawiania wizyt', () => {
  it('przyjmuje typowe zapisy numeru, odrzuca tekst i za krótkie', () => {
    expect(isValidContactPhone('22 123 45 67')).toBe(true);
    expect(isValidContactPhone('+48 600-100-200')).toBe(true);
    expect(isValidContactPhone('(22) 123 45 67')).toBe(true);
    expect(isValidContactPhone('ul. Długa 5')).toBe(false);
    expect(isValidContactPhone('12345')).toBe(false);
  });

  const base = { mode: 'PHONE' as const, typedPhone: '', savedPhone: null, patientPhone: null };

  it('mówi, skąd pacjent weźmie numer', () => {
    expect(contactPhoneHint({ ...base, typedPhone: 'abc' }).tone).toBe('warning');
    expect(contactPhoneHint({ ...base, typedPhone: '22 123 45 67' }).text).toContain('jednym dotknięciem');
    expect(contactPhoneHint({ ...base, savedPhone: '22 123 45 67' }).text).toContain('zniknie');
    expect(contactPhoneHint({ ...base, patientPhone: '22 999 88 77' }).text).toContain('22 999 88 77');
  });

  it('ostrzega tylko w trybie telefonu, gdy nie ma żadnego numeru', () => {
    expect(contactPhoneHint(base).tone).toBe('warning');
    expect(contactPhoneHint({ ...base, mode: 'IN_APP' }).tone).toBe('info');
  });
});
