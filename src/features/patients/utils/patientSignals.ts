import type { OrganizationPatientDto } from '@/types/apollo';
import { getPatientActivityStatus, type PatientActivityStatus } from './patientActivityStatus';
import { isDiscomfortFeedback, isHardDifficultyFeedback, type DifficultyFeedback } from './patientFeedbackScale';

/** A signal from a patient does not wait for a page reload, but the organization list is a heavy query. */
export const PATIENT_SIGNALS_POLL_MS = 2 * 60 * 1000;

/** Backend lets Owner, Admin and Therapist mark signals as reviewed; Staff sees the bell read-only (SPEC-039). */
export function canMarkSignalsReviewed(role: string | null | undefined): boolean {
  return ['owner', 'admin', 'therapist'].includes((role ?? '').toLowerCase());
}

export interface PatientSignalItem {
  patientId: string;
  name: string;
  activity: PatientActivityStatus;
  /** Ostatnie przejrzenie sygnałów; od tej chwili karta pacjenta podświetla nowe wykonania. */
  reviewedAt: string | null;
}

/** Kotwica sekcji „Ostatnie wykonania” na karcie pacjenta, do której prowadzi dzwonek. */
export const PATIENT_EXECUTIONS_ANCHOR = 'ostatnie-wykonania';
/** Parametr z chwilą ostatniego przejrzenia: wykonania późniejsze z sygnałem są podświetlone. */
export const PATIENT_SIGNALS_SINCE_PARAM = 'od';

/**
 * Link z dzwonka: karta pacjenta od razu na „Ostatnich wykonaniach”, z podświetleniem tego, co pacjent zgłosił od
 * ostatniego przejrzenia. Bez przejrzenia podświetla wszystkie widoczne zgłoszenia.
 */
export function patientSignalHref(patientId: string, reviewedAt?: string | null): string {
  const since = reviewedAt ? `?${PATIENT_SIGNALS_SINCE_PARAM}=${encodeURIComponent(reviewedAt)}` : '';
  return `/patients/${patientId}${since}#${PATIENT_EXECUTIONS_ANCHOR}`;
}

export interface SignalExecution extends DifficultyFeedback {
  completedAt?: string | null;
  patientNotes?: string | null;
  painNrs?: number | null;
  painLevel?: number | null;
}

/**
 * Wykonanie, które zapaliło dzwonek: komentarz pacjenta, ból od progu alarmu albo „za trudne”, później niż ostatnie
 * przejrzenie (jak `PatientAttentionRule`; wzrostu bólu o 2 pkt nie widać bez poprzedniej odpowiedzi).
 */
export function isNewSignalExecution(execution: SignalExecution, since: string | null): boolean {
  const hasSignal =
    Boolean(execution.patientNotes?.trim()) || isDiscomfortFeedback(execution) || isHardDifficultyFeedback(execution);
  if (!hasSignal) return false;
  if (!since) return true;
  const sinceTime = new Date(since).getTime();
  const at = execution.completedAt ? new Date(execution.completedAt).getTime() : Number.NaN;
  return Number.isNaN(sinceTime) || Number.isNaN(at) || at > sinceTime;
}

function timeOf(value: string | null | undefined): number {
  const time = value ? new Date(value).getTime() : 0;
  return Number.isNaN(time) ? 0 : time;
}

/** Nazwa pacjenta w dzwonku: imię i nazwisko, potem e-mail. */
export function patientSignalName(item: Pick<OrganizationPatientDto, 'patient'>): string {
  return item.patient.fullname || item.patient.email || 'Pacjent';
}

/**
 * Dzwonek: pacjenci z sygnałem od siebie (ból, trudność, notatka) od ostatniego przejrzenia, najświeższy
 * na górze. Sama nieaktywność nie dzwoni, bo jest na liście (SPEC-039, D-4). Fizjoterapeuta z własnymi
 * pacjentami widzi swoich; bez przypisań (właściciel, recepcja) widzi całą organizację.
 */
export function selectPatientSignals(
  patients: readonly OrganizationPatientDto[],
  therapistId: string | undefined,
  now: Date = new Date()
): PatientSignalItem[] {
  const hasOwnPatients = Boolean(therapistId) && patients.some((item) => item.therapist?.id === therapistId);
  return patients
    .filter((item) => !hasOwnPatients || item.therapist?.id === therapistId)
    .map((item) => ({
      patientId: item.patient.id,
      name: patientSignalName(item),
      activity: getPatientActivityStatus(item.lastActivity, now, item.attention),
      reviewedAt: item.attention?.reviewedAt ?? null,
    }))
    .filter((item) => item.activity.hasPatientSignal)
    .sort((left, right) => timeOf(right.activity.lastSignalAt) - timeOf(left.activity.lastSignalAt));
}
