import { differenceInCalendarDays } from 'date-fns';
import { polishPlural } from '@/utils/polishPlural';

/** Gotowe długości planu w kafelkach kreatora (tygodnie). Każda inna długość to „Własny okres”. */
export const PLAN_DURATION_PRESET_WEEKS = [2, 4, 8] as const;

/** Górna granica pola „Liczba tygodni” w opcji „Własny”. Dłuższy plan nadal ustawisz datą zakończenia. */
export const MAX_CUSTOM_PLAN_WEEKS = 52;

export type PlanDurationMode = number | 'CUSTOM';

export function getPlanLengthDays(startDate: Date, endDate: Date): number {
  return Math.max(0, differenceInCalendarDays(endDate, startDate));
}

/**
 * Kafelek pasujący do zakresu dat albo „CUSTOM”.
 * Tolerancja jednego dnia, bo zapisane daty planu potrafią przesunąć się o dzień przez strefę czasową.
 */
export function detectPlanDurationMode(startDate: Date, endDate: Date): PlanDurationMode {
  const days = getPlanLengthDays(startDate, endDate);
  const preset = PLAN_DURATION_PRESET_WEEKS.find((weeks) => Math.abs(days - weeks * 7) <= 1);
  return preset ?? 'CUSTOM';
}

/** Liczba tygodni do pola „Liczba tygodni”, zaokrąglona, w granicach 1…MAX_CUSTOM_PLAN_WEEKS. */
export function getApproxPlanWeeks(startDate: Date, endDate: Date): number {
  const weeks = Math.round(getPlanLengthDays(startDate, endDate) / 7);
  return Math.min(MAX_CUSTOM_PLAN_WEEKS, Math.max(1, weeks));
}

export function formatWeeks(weeks: number): string {
  return `${weeks} ${polishPlural(weeks, 'tydzień', 'tygodnie', 'tygodni')}`;
}

function formatDays(days: number): string {
  return `${days} ${days === 1 ? 'dzień' : 'dni'}`;
}

/** „6 tygodni”, „5 tygodni i 3 dni”, „4 dni”. */
export function formatPlanLength(days: number): string {
  const weeks = Math.floor(days / 7);
  const rest = days % 7;
  if (weeks === 0) return formatDays(rest);
  if (rest === 0) return formatWeeks(weeks);
  return `${formatWeeks(weeks)} i ${formatDays(rest)}`;
}
