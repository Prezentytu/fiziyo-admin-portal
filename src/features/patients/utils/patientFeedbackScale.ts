// Starsze buildy aplikacji pytają o oba odczucia w skali 1–5 i zapisują 0, gdy pacjent pomija odpowiedź:
// ból 1 = lekko … 5 = mocno; trudność (`difficultyLevel`) 1 = za trudne … 5 = za łatwe.
// Aplikacja od NRS zapisuje ból w `painNrs` (0–10), a trudność w `difficultyRating` (1 = łatwe … 5 = bardzo trudne,
// null = brak odpowiedzi) i zostawia w starym polu 0. Wiersz ma odpowiedź w jednej skali (fizjo-app DOMAIN_MODEL).

export type FeelingType = 'easy' | 'ok' | 'hard';

export const PATIENT_FEEDBACK_SCALE_MAX = 5;

/** Pain at or above this level (4 or 5 of 5) needs the therapist's attention. */
export const DISCOMFORT_PAIN_LEVEL = 4;

/** Difficulty at or below this level (za trudne, trudne) counts as a hard session. */
export const HARD_DIFFICULTY_LEVEL = 2;

function isAnswered(level: number | null | undefined): level is number {
  return typeof level === 'number' && level > 0;
}

export function isDiscomfortPain(level: number | null | undefined): boolean {
  return isAnswered(level) && level >= DISCOMFORT_PAIN_LEVEL;
}

/** Ból 0–10 (NRS) od tego poziomu to dyskomfort; ten sam alarm co sygnał w backendzie (`PatientAttentionRule.PainNrsAlarm`). */
export const DISCOMFORT_PAIN_NRS = 7;

/**
 * Dyskomfort w jednej odpowiedzi pacjenta: NRS 0–10, gdy pacjent odpowiedział w tej skali, inaczej stara skala 1–5
 * (jak `PatientAttentionRule.IsPainSignal`). NRS 0 to odpowiedź „bez bólu”, nie brak odpowiedzi.
 */
export function isDiscomfortFeedback(feedback: { painNrs?: number | null; painLevel?: number | null }): boolean {
  const nrs = feedback.painNrs;
  if (typeof nrs === 'number' && Number.isFinite(nrs)) return nrs >= DISCOMFORT_PAIN_NRS;
  return isDiscomfortPain(feedback.painLevel);
}

export function isHardDifficulty(level: number | null | undefined): boolean {
  return isAnswered(level) && level <= HARD_DIFFICULTY_LEVEL;
}

export function mapDifficultyToFeeling(level: number | null | undefined): FeelingType | null {
  if (!isAnswered(level)) return null;
  if (level <= HARD_DIFFICULTY_LEVEL) return 'hard';
  if (level < 4) return 'ok';
  return 'easy';
}

export function formatFeedbackLevel(level: number | null | undefined): string | null {
  if (!isAnswered(level)) return null;
  return `${Number.isInteger(level) ? level : level.toFixed(1)}/${PATIENT_FEEDBACK_SCALE_MAX}`;
}

export const PAIN_NRS_MAX = 10;

/** Ból do pokazania terapeucie: NRS 0–10, gdy pacjent odpowiedział w tej skali, inaczej stara skala 1–5. */
export function formatPainFeedback(feedback: { painNrs?: number | null; painLevel?: number | null }): string | null {
  const nrs = feedback.painNrs;
  if (typeof nrs === 'number' && Number.isFinite(nrs)) return `${nrs}/${PAIN_NRS_MAX}`;
  return formatFeedbackLevel(feedback.painLevel);
}

/** Trudność 1–5 z aplikacji od NRS od tego poziomu (trudne, bardzo trudne) to ciężki trening (`PatientAttentionRule.HardDifficultyRating`). */
export const HARD_DIFFICULTY_RATING = 4;

/** Podpisy jak w aplikacji pacjenta (`DIFFICULTY_RATING_LABELS`), dla oceny 1…5. */
export const DIFFICULTY_RATING_LABELS = ['Łatwe', 'Raczej łatwe', 'W sam raz', 'Trudne', 'Bardzo trudne'] as const;

export interface DifficultyFeedback {
  /** Nowa skala: 1 = łatwe … 5 = bardzo trudne; null = brak odpowiedzi. */
  difficultyRating?: number | null;
  /** Stara skala: 1 = za trudne … 5 = za łatwe; 0 = brak odpowiedzi. */
  difficultyLevel?: number | null;
}

function ratingOf(feedback: DifficultyFeedback): number | null {
  const rating = feedback.difficultyRating;
  return typeof rating === 'number' && Number.isFinite(rating) && rating > 0 ? rating : null;
}

/**
 * Trudność w kierunku starej skali (1 = za trudne … 5 = za łatwe), tylko do liczenia odczucia w portalu:
 * pozwala uśrednić dzień z odpowiedziami w obu skalach. Danych nie przeliczamy (R-5).
 */
export function difficultyFeedbackScore(feedback: DifficultyFeedback): number | null {
  const rating = ratingOf(feedback);
  if (rating !== null) return PATIENT_FEEDBACK_SCALE_MAX + 1 - rating;
  return isAnswered(feedback.difficultyLevel) ? feedback.difficultyLevel : null;
}

/** Ciężki trening w jednej odpowiedzi: nowa skala, gdy pacjent w niej odpowiedział, inaczej stara (jak `IsDifficultySignal`). */
export function isHardDifficultyFeedback(feedback: DifficultyFeedback): boolean {
  const rating = ratingOf(feedback);
  if (rating !== null) return rating >= HARD_DIFFICULTY_RATING;
  return isHardDifficulty(feedback.difficultyLevel);
}

export function difficultyFeedbackFeeling(feedback: DifficultyFeedback): FeelingType | null {
  return mapDifficultyToFeeling(difficultyFeedbackScore(feedback));
}

/** Trudność do pokazania terapeucie: nowa skala z podpisem z aplikacji (skale są odwrotne), inaczej stara 1–5. */
export function formatDifficultyFeedback(feedback: DifficultyFeedback): string | null {
  const rating = ratingOf(feedback);
  if (rating !== null) {
    const label = DIFFICULTY_RATING_LABELS[Math.round(rating) - 1];
    return label
      ? `${rating}/${PATIENT_FEEDBACK_SCALE_MAX} (${label.toLowerCase()})`
      : `${rating}/${PATIENT_FEEDBACK_SCALE_MAX}`;
  }
  return formatFeedbackLevel(feedback.difficultyLevel);
}
