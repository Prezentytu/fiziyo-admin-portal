import type {
  AppointmentDayPart,
  AppointmentMode,
  AppointmentRecipient,
  AppointmentRequestQueueItem,
  AppointmentRequestReason,
  AppointmentRequestStatus,
  AppointmentSource,
  AppointmentStatus,
  AppointmentWindow,
  AppointmentAgendaItem,
} from '@/graphql/types';

// SPEC-077: logika ekranów wizyt w portalu. Reguły domenowe pilnuje backend; tu tylko to, co UI musi wiedzieć zawczasu.

export const APPOINTMENTS_PATH = '/appointments';
export const APPOINTMENT_REQUESTS_POLL_MS = 120_000;
export const NOTE_MAX_LENGTH = 140;
export const MAX_SLOTS = 3;
export const DEFAULT_DURATION_MIN = 45;
export const REMINDER_HOURS_OPTIONS = [0, 2, 12, 24, 48] as const;

const REASON_LABELS: Record<AppointmentRequestReason, string> = {
  FOLLOW_UP: 'Kolejna wizyta',
  PAIN_WORSE: 'Ból się nasilił',
  PLAN_ENDING: 'Kończę plan ćwiczeń',
  OTHER: 'Inna sprawa',
};

const DAY_PART_LABELS: Record<AppointmentDayPart, string> = {
  MORNING: 'rano',
  AFTERNOON: 'po południu',
  EVENING: 'wieczorem',
};

const WINDOW_LABELS: Record<AppointmentWindow, string> = {
  THIS_WEEK: 'w tym tygodniu',
  NEXT_WEEK: 'w przyszłym tygodniu',
  ANY: 'w dowolnym tygodniu',
};

const STATUS_LABELS: Record<AppointmentRequestStatus, string> = {
  OPEN: 'Czeka na odpowiedź',
  PROPOSED: 'Pacjent wybiera termin',
  CONFIRMED: 'Wizyta umówiona',
  CALL_BACK: 'Oddzwonimy',
  REDIRECTED: 'Odesłano do rezerwacji online',
  DECLINED: 'Brak terminów',
  WITHDRAWN: 'Pacjent wycofał prośbę',
  PROPOSAL_EXPIRED: 'Pacjent nie wybrał terminu',
  NEEDS_CALL: 'Do ustalenia telefonicznie',
};

const SOURCE_LABELS: Record<AppointmentSource, string> = {
  REQUEST: 'z prośby pacjenta',
  MANUAL: 'wpisana w gabinecie',
  PATIENT_REPORTED: 'wpisana przez pacjenta',
  EXTERNAL: 'z kalendarza zewnętrznego',
};

const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  CONFIRMED: 'Umówiona',
  CANCELLED_BY_PATIENT: 'Odwołana przez pacjenta',
  CANCELLED_BY_CLINIC: 'Odwołana przez gabinet',
  COMPLETED: 'Odbyła się',
  NO_SHOW: 'Pacjent nie przyszedł',
};

export const RECIPIENT_LABELS: Record<AppointmentRecipient, string> = {
  LEAD_THERAPIST: 'Fizjoterapeuta prowadzący pacjenta',
  STAFF: 'Recepcja',
  OWNERS_AND_ADMINS: 'Właściciel i administratorzy',
};

export const reasonLabel = (reason: AppointmentRequestReason) => REASON_LABELS[reason];
export const requestStatusLabel = (status: AppointmentRequestStatus) => STATUS_LABELS[status];
export const sourceLabel = (source: AppointmentSource) => SOURCE_LABELS[source];
export const appointmentStatusLabel = (status: AppointmentStatus) => APPOINTMENT_STATUS_LABELS[status];

/** „po południu lub wieczorem, w tym tygodniu” – pora z prośby pacjenta jednym zdaniem. */
export function preferenceLabel(dayParts: AppointmentDayPart[], window: AppointmentWindow): string {
  const order: AppointmentDayPart[] = ['MORNING', 'AFTERNOON', 'EVENING'];
  const parts = order.filter((part) => dayParts.includes(part)).map((part) => DAY_PART_LABELS[part]);
  const joined =
    parts.length > 1 ? `${parts.slice(0, -1).join(', ')} lub ${parts.at(-1)}` : (parts[0] ?? 'dowolna pora');
  return `${joined}, ${WINDOW_LABELS[window]}`;
}

/** Czy prośba czeka na ruch gabinetu (otwarta). */
export const isWaitingForClinic = (item: AppointmentRequestQueueItem) => item.request.status === 'OPEN';

/**
 * Dla prośby zamkniętej odpowiedzią wymagającą telefonu gabinet wpisuje termin po rozmowie („Umówiono: …”);
 * backend przyjmuje wtedy potwierdzenie tak jak dla otwartej prośby.
 */
export function canConfirm(status: AppointmentRequestStatus): boolean {
  return ['OPEN', 'PROPOSED', 'CALL_BACK', 'PROPOSAL_EXPIRED', 'NEEDS_CALL'].includes(status);
}

export const canPropose = (status: AppointmentRequestStatus) => status === 'OPEN';
export const canRespond = (status: AppointmentRequestStatus) => status === 'OPEN' || status === 'PROPOSED';

const dateFormatter = new Intl.DateTimeFormat('pl-PL', { weekday: 'short', day: 'numeric', month: 'long' });
const timeFormatter = new Intl.DateTimeFormat('pl-PL', { hour: 'numeric', minute: '2-digit' });
const dayHeadingFormatter = new Intl.DateTimeFormat('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' });

export const formatDay = (iso: string) => dateFormatter.format(new Date(iso));
export const formatTime = (iso: string) => timeFormatter.format(new Date(iso));
export const formatDateTime = (iso: string) => `${formatDay(iso)}, ${formatTime(iso)}`;

/** Linia kontekstu przy prośbie: koniec planu, ostatnie ćwiczenie, ostatni ból. Pusta, gdy nic nie wiadomo. */
export function contextLine(context: AppointmentRequestQueueItem['context'], now = new Date()): string {
  const parts: string[] = [];
  if (context.planEndsAt) parts.push(`plan kończy się ${formatDay(context.planEndsAt)}`);
  if (context.lastExercisedAt) {
    const days = Math.floor(
      (startOfDay(now).getTime() - startOfDay(new Date(context.lastExercisedAt)).getTime()) / 86_400_000
    );
    parts.push(days <= 0 ? 'ćwiczył dziś' : days === 1 ? 'ćwiczył wczoraj' : `ćwiczył ${days} dni temu`);
  } else {
    parts.push('jeszcze nie ćwiczył');
  }
  if (context.lastPainNrs !== null) parts.push(`ostatni ból ${context.lastPainNrs} na 10`);
  return parts.join(' · ');
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export interface SlotDraft {
  date: string; // RRRR-MM-DD z pola daty
  time: string; // GG:MM z pola godziny
  durationMin: number;
  clinicId: string;
  therapistId: string;
}

export type SlotsValidation =
  | {
      ok: true;
      slots: { startsAt: string; durationMin: number; clinicId: string | null; therapistId: string | null }[];
    }
  | { ok: false; error: string };

/**
 * Fizjoterapeuta terminu: `null` znaczy „nie ruszano pola”, więc wchodzi prowadzący pacjenta;
 * pusty tekst to świadome „Bez przypisania” i nie wraca do prowadzącego.
 */
export function resolveTherapistChoice(choice: string | null, leadTherapistId: string): string {
  return choice ?? leadTherapistId;
}

/** Terminy z formularza: 1–3, w przyszłości, bez powtórzeń, czas trwania 10–240 minut. Czas lokalny przeglądarki. */
export function validateSlots(drafts: SlotDraft[], now = new Date(), max = MAX_SLOTS): SlotsValidation {
  const filled = drafts.filter((draft) => draft.date && draft.time);
  if (filled.length === 0) return { ok: false, error: 'Wpisz co najmniej jeden termin.' };
  if (filled.length > max) return { ok: false, error: `Najwyżej ${max} terminy.` };
  const slots = [];
  for (const draft of filled) {
    const startsAt = new Date(`${draft.date}T${draft.time}`);
    if (Number.isNaN(startsAt.getTime())) return { ok: false, error: 'Nieprawidłowa data albo godzina.' };
    if (startsAt <= now) return { ok: false, error: 'Termin musi być w przyszłości.' };
    if (draft.durationMin < 10 || draft.durationMin > 240)
      return { ok: false, error: 'Czas trwania: od 10 do 240 minut.' };
    slots.push({
      startsAt: startsAt.toISOString(),
      durationMin: draft.durationMin,
      clinicId: draft.clinicId || null,
      therapistId: draft.therapistId || null,
    });
  }
  if (new Set(slots.map((slot) => slot.startsAt)).size !== slots.length)
    return { ok: false, error: 'Terminy nie mogą się powtarzać.' };
  return { ok: true, slots: slots.sort((a, b) => a.startsAt.localeCompare(b.startsAt)) };
}

/** Pierwszy proponowany dzień zgodny z oknem pacjenta (dzisiaj + 1 albo poniedziałek przyszłego tygodnia). */
export function suggestedDate(window: AppointmentWindow, now = new Date()): string {
  const date = startOfDay(now);
  if (window === 'NEXT_WEEK') {
    const untilMonday = (8 - date.getDay()) % 7 || 7;
    date.setDate(date.getDate() + untilMonday);
  } else {
    date.setDate(date.getDate() + 1);
  }
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Agenda dzień po dniu, w kolejności godzin (lekki kalendarz). */
export function groupAgendaByDay(
  items: AppointmentAgendaItem[]
): { day: string; label: string; items: AppointmentAgendaItem[] }[] {
  const sorted = [...items].sort((a, b) => a.appointment.startsAt.localeCompare(b.appointment.startsAt));
  const groups = new Map<string, AppointmentAgendaItem[]>();
  for (const item of sorted) {
    const date = new Date(item.appointment.startsAt);
    const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups.entries()].map(([day, group]) => ({
    day,
    label: dayHeadingFormatter.format(new Date(group[0].appointment.startsAt)),
    items: group,
  }));
}

/** Link do rezerwacji: tylko https, inaczej pacjent mógłby trafić gdzie indziej (backend sprawdza to samo). */
export function isValidBookingUrl(value: string): boolean {
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' && !url.username && !url.password && url.hostname.includes('.');
  } catch {
    return false;
  }
}

/** Badge w menu i dzwonku: same prośby czekające na gabinet, które trafiają do wywołującego. */
export function appointmentsBadge(openCount: number | null | undefined): number {
  return openCount && openCount > 0 ? openCount : 0;
}

/** Ten sam test kształtu numeru co w backendzie: pacjent dzwoni pod ten numer jednym dotknięciem. */
export function isValidContactPhone(value: string): boolean {
  const trimmed = value.trim().replace(/\s+/g, ' ');
  return /^\+?[\d\s()-]{7,20}$/.test(trimmed) && (trimmed.match(/\d/g)?.length ?? 0) >= 6;
}

/**
 * Podpowiedź pod polem numeru: skąd pacjent weźmie numer i czy w ogóle go dostanie.
 * `patientPhone` to numer z backendu po ostatnim zapisie (wpisany albo kontakt placówki).
 */
export function contactPhoneHint(input: {
  mode: AppointmentMode;
  typedPhone: string;
  savedPhone: string | null;
  patientPhone: string | null;
}): { tone: 'info' | 'warning'; text: string } {
  const typed = input.typedPhone.trim();
  if (typed && !isValidContactPhone(typed)) return { tone: 'warning', text: 'Wpisz numer telefonu, np. 22 123 45 67.' };
  if (typed) return { tone: 'info', text: 'Pacjent zadzwoni pod ten numer jednym dotknięciem w aplikacji.' };
  if (input.savedPhone)
    return { tone: 'warning', text: 'Po zapisie numer zniknie. Zostanie tylko kontakt z danych placówki, jeśli jest.' };
  // Puste pole i nic zapisane: pacjent widzi kontakt placówki (backend liczy go jako rezerwę).
  if (input.patientPhone)
    return { tone: 'info', text: `Pacjent zobaczy numer z danych placówki: ${input.patientPhone}.` };
  if (input.mode === 'PHONE')
    return { tone: 'warning', text: 'Bez numeru pacjent nie będzie wiedział, gdzie zadzwonić po wizytę.' };
  return { tone: 'info', text: 'Pacjent zobaczy go, gdy gabinet poprosi o kontakt telefoniczny.' };
}
