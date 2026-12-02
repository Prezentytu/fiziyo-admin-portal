import {
  getCatalogZeroableDose,
  getExerciseDefaultParams,
  type CatalogZeroableDose,
  type ExerciseLikeForDefaults,
} from '@/features/exercise-sets/utils/exerciseDefaults';
import type { ExerciseOverrideFields } from '@/components/shared/exercise/exerciseOverride';
import {
  resolveEffectiveExerciseParams,
  type EffectiveMappingSource,
} from '@/components/shared/exercise/resolveEffectiveExerciseParams';
import { isV33ExerciseRecord } from '@/utils/exerciseRecordVersion';
import { format } from 'date-fns';

import {
  planDays,
  planRhythmLabel,
  planScheduleLabel,
  planWeeksLabel,
  proposedPlan,
  type PlanRhythm,
  type SchedulePlan,
} from './schedulePlan';
import type { ExerciseMappingSubmitInput } from '@/features/exercise-sets/utils/createSetSubmit';
import type { ExerciseParameterValues } from '@/components/shared/exercise/ExerciseParametersFields';
import { calculateEstimatedTime } from '@/utils/exerciseTime';

/** One exercise of a set being composed in chat; the numbers are what the patient will get. */
export interface DraftItem {
  exerciseId: string;
  sets: number;
  reps: number;
  duration: number;
  /** Brak = nie ustawiono (dziedziczy); `0` = „Pacjent liczy sam” (T-0096). */
  executionTime?: number;
  restSets: number;
  restReps: number;
  preparationTime: number;
  side?: string;
  /** Typ ćwiczenia (reps / time), żeby `itemSeconds` liczyło czas tak samo jak ekran zestawu i player (SPEC-068 K5). */
  exerciseType?: string;
  tempo?: string;
  loadKg?: number;
  notes?: string;
  /** Rekord ćwiczenia w 3.3: „naprzemiennie” liczy się na stronę. Ustawiane przy karcie, z treści ćwiczenia. */
  alternatingPerSide?: boolean;
  /** Wartości katalogu, z którymi zapis porównuje wpisane 0 (#218). Brak w starszych szkicach rozmowy. */
  catalog?: CatalogZeroableDose;
  /** SPEC-061: rozgrzewka zaproponowana przez asystenta; po zapisie idzie do `updateExerciseSetDependencies`. */
  isWarmup?: boolean;
}

/** Numbers a source wrote for an exercise (a visit note's "3×15" or chat dose edits); they win over defaults. */
export interface DraftDose {
  sets?: number;
  reps?: number;
  duration?: number;
  executionTime?: number;
  restSets?: number;
  restReps?: number;
}

export function applyDose(item: DraftItem, dose: DraftDose | undefined): DraftItem {
  if (!dose) return item;
  const sets = dose.sets ?? item.sets;
  const restSets = dose.restSets ?? item.restSets;
  const restReps = dose.restReps ?? item.restReps;
  // "3 × 30 s" without repetitions is one held repetition per series: the player counts
  // `executionTime`, and `duration` is legacy, so the note's time goes there.
  if (dose.duration !== undefined && dose.reps === undefined) {
    return {
      ...item,
      sets,
      reps: 1,
      executionTime: dose.executionTime ?? dose.duration,
      duration: 0,
      restSets,
      restReps,
    };
  }
  return {
    ...item,
    sets,
    reps: dose.reps ?? item.reps,
    ...(dose.executionTime !== undefined ? { executionTime: dose.executionTime } : {}),
    restSets,
    restReps,
  };
}

/** A set the therapist is composing in the thread; JSON-safe, so it survives a reload of the conversation. */
export interface SetDraftPayload {
  name: string;
  patientId?: string;
  /** Catalog set the draft started from (kept as `sourceExerciseSetId` on the patient plan). */
  sourceSetId?: string;
  /** SPEC-068 (K1): aktywne przypisanie pacjenta, które ten szkic modyfikuje (domyślny cel „Zastąp obecny plan”). */
  replacesAssignmentId?: string;
  /** Rhythm of the catalog set behind the draft: the schedule step proposes it instead of every day. */
  rhythm?: PlanRhythm;
  items: DraftItem[];
}

const NUMERIC_KEYS = ['sets', 'reps', 'duration', 'executionTime', 'restSets', 'restReps', 'preparationTime'] as const;

/** What the shared parameter editor (`ExerciseParametersFields`) shows for a draft row. */
export function draftParameterValues(item: DraftItem): ExerciseParameterValues {
  return {
    sets: item.sets,
    reps: item.reps,
    duration: item.duration,
    executionTime: item.executionTime,
    restSets: item.restSets,
    restReps: item.restReps,
    preparationTime: item.preparationTime,
    tempo: item.tempo ?? '',
    loadKg: item.loadKg ?? null,
    notes: item.notes ?? '',
  };
}

/** The editor's patch on a draft row; a cleared number means none of it (0). */
export function applyParameterPatch(item: DraftItem, patch: Partial<ExerciseParameterValues>): DraftItem {
  const next: DraftItem = { ...item };
  for (const key of NUMERIC_KEYS) {
    if (key in patch) next[key] = Math.max(0, patch[key] ?? 0);
  }
  if ('tempo' in patch) next.tempo = patch.tempo || undefined;
  if ('loadKg' in patch) next.loadKg = patch.loadKg ?? undefined;
  if ('notes' in patch) next.notes = patch.notes || undefined;
  return next;
}

export function draftItemFromExercise(exercise: ExerciseLikeForDefaults & { id: string; type?: string | null }): DraftItem {
  const params = getExerciseDefaultParams(exercise);
  return {
    exerciseId: exercise.id,
    sets: params.sets,
    reps: params.reps,
    duration: params.duration,
    executionTime: params.executionTime,
    restSets: params.restSets,
    restReps: params.restReps,
    preparationTime: params.preparationTime,
    side: params.exerciseSide,
    ...(exercise.type ? { exerciseType: exercise.type } : {}),
    catalog: getCatalogZeroableDose(exercise),
  };
}

interface MappingLike {
  exerciseId: string;
  sets?: number | null;
  reps?: number | null;
  duration?: number | null;
  executionTime?: number | null;
  restSets?: number | null;
  restReps?: number | null;
  preparationTime?: number | null;
  tempo?: string | null;
  notes?: string | null;
  load?: { loadWeightKg?: number | null } | null;
  exercise?: (ExerciseLikeForDefaults & { id: string; type?: string | null }) | null;
}

/** A catalog set's mapping wins over the exercise defaults, as in the assignment wizard. */
export function draftItemFromMapping(
  mapping: MappingLike,
  exercise?: ExerciseLikeForDefaults & { id: string; type?: string | null }
): DraftItem {
  const resolvedExercise = exercise ?? mapping.exercise ?? undefined;
  const base = resolvedExercise
    ? draftItemFromExercise(resolvedExercise)
    : // Bez rekordu katalogu jego wartości są nieznane: nie zakładamy 'both' (podwaja czas, SPEC-068 K5).
      { ...draftItemFromExercise({ id: mapping.exerciseId }), side: undefined, catalog: undefined };
  const executionTime = mapping.executionTime ?? base.executionTime ?? undefined;
  const duration =
    mapping.duration !== undefined && mapping.duration !== null
      ? mapping.duration
      : (executionTime ?? 0) > 0
        ? 0
        : base.duration;
  return {
    ...base,
    sets: mapping.sets ?? base.sets,
    reps: mapping.reps ?? base.reps,
    duration,
    executionTime,
    restSets: mapping.restSets ?? base.restSets,
    restReps: mapping.restReps ?? base.restReps,
    preparationTime: mapping.preparationTime ?? base.preparationTime,
    tempo: mapping.tempo || undefined,
    notes: mapping.notes || undefined,
    loadKg: mapping.load?.loadWeightKg ?? undefined,
  };
}

export interface AssignmentDefaultsSource {
  assignedSets?: number | null;
  assignedReps?: number | null;
  assignedDuration?: number | null;
  assignedExecutionTime?: number | null;
  assignedRestBetweenSets?: number | null;
  assignedRestBetweenReps?: number | null;
}

type AssignmentMappingInput = EffectiveMappingSource & {
  exerciseId: string;
  exercise?: (EffectiveMappingSource['exercise'] & ExerciseLikeForDefaults & { id: string; type?: string | null }) | null;
};

/**
 * Dziedziczy realną dawkę z aktywnego przypisania pacjenta (mapping.overridesJson + assignment.exerciseOverrides + assigned*).
 * Chroni przed zresetowaniem np. Nordic Curl do domyślnego 1×3 z katalogu podczas korekty planu (SPEC-079).
 */
export function draftItemFromAssignmentMapping(
  mapping: AssignmentMappingInput,
  override?: ExerciseOverrideFields | null,
  assignment?: AssignmentDefaultsSource | null,
  exercise?: ExerciseLikeForDefaults & { id: string; type?: string | null }
): DraftItem {
  const resolvedExercise = exercise ?? mapping.exercise ?? undefined;
  const effectiveSource = (
    resolvedExercise ? { ...mapping, exercise: { ...mapping.exercise, ...resolvedExercise } } : mapping
  ) as EffectiveMappingSource;
  const effective = resolveEffectiveExerciseParams(effectiveSource, override);
  const sets = assignment?.assignedSets ?? effective.sets;
  const reps = assignment?.assignedReps ?? effective.reps;
  const rawDuration = assignment?.assignedDuration ?? effective.duration;
  const executionTime =
    assignment?.assignedExecutionTime ??
    (assignment?.assignedDuration != null && effective.isTimeBased ? 0 : (effective.executionTime ?? undefined));
  const duration = rawDuration !== undefined && rawDuration !== null ? rawDuration : 0;
  return {
    exerciseId: mapping.exerciseId,
    sets,
    reps,
    duration,
    executionTime,
    restSets: assignment?.assignedRestBetweenSets ?? effective.restSets,
    restReps: assignment?.assignedRestBetweenReps ?? effective.restReps,
    preparationTime: effective.preparationTime,
    side: effective.side,
    ...(resolvedExercise?.type ? { exerciseType: resolvedExercise.type } : {}),
    ...(resolvedExercise ? { catalog: getCatalogZeroableDose(resolvedExercise) } : {}),
    ...(isV33ExerciseRecord(resolvedExercise) ? { alternatingPerSide: true } : {}),
    ...(effective.tempo ? { tempo: effective.tempo } : {}),
    ...(effective.notes ? { notes: effective.notes } : {}),
    ...(effective.loadKg != null ? { loadKg: effective.loadKg } : {}),
  };
}

export function itemSeconds(item: DraftItem): number {
  return calculateEstimatedTime({
    sets: item.sets,
    reps: item.reps,
    duration: item.duration,
    executionTime: item.executionTime,
    rest: item.restSets,
    restReps: item.restReps,
    preparationTime: item.preparationTime,
    side: item.side,
    type: item.exerciseType,
    alternatingPerSide: item.alternatingPerSide === true,
  });
}

export function itemMinutes(item: DraftItem): number {
  return Math.max(1, Math.round(itemSeconds(item) / 60));
}

/** "dziennie ok. 18 min" uses the same estimate as the player, rounded up for the whole set. */
export function draftMinutes(items: readonly DraftItem[]): number {
  if (items.length === 0) return 0;
  return Math.max(1, Math.ceil(items.reduce((sum, item) => sum + itemSeconds(item), 0) / 60));
}

/** The question that opens the schedule step; it proposes `proposedPlan`, in the catalog set's rhythm when it has one. */
export function scheduleQuestion(draft: Pick<SetDraftPayload, 'items' | 'rhythm'>, requested?: SchedulePlan): string {
  const plan = requested ?? proposedPlan(draft.rhythm);
  const minutes = draftMinutes(draft.items);
  const rhythm = plan.days?.length ? planScheduleLabel(plan).toLowerCase() : planRhythmLabel(plan.rhythm).toLowerCase();
  const asInSet = draft.rhythm && !requested ? ' jak w zestawie' : '';
  const daily = planDays(plan).length === 7;
  const perSession = daily ? `ok. ${minutes} min dziennie` : `ok. ${minutes} min na trening`;
  const start = plan.start === 'today' ? 'od dziś' : plan.start === 'monday' ? 'od poniedziałku' : 'od jutra';
  const lead = requested ? 'Jak w rozmowie:' : 'Proponuję';
  return `Od kiedy i jak często? ${lead} ${start}, przez ${planWeeksLabel(plan.weeks)}, ${rhythm}${asInSet} (${perSession}).`;
}

/** The question before a set is saved in the catalog without a patient. */
export function catalogFrequencyQuestion(rhythm?: PlanRhythm): string {
  return rhythm
    ? `Jak często wykonywać ten zestaw? W zestawie jest: ${planRhythmLabel(rhythm).toLowerCase()}.`
    : 'Jak często wykonywać ten zestaw? Ta częstotliwość zapisze się w zestawie i podpowie się przy przypisaniu pacjentowi.';
}

/** "3 × 10 · 5 s powtórzenie" or "3 × 30 s" when a series is held for a time. */
export function formatDraftParams(item: DraftItem): string {
  const heldSeconds = item.duration > 0 ? item.duration : (item.executionTime ?? 0);
  const isHeld = item.reps <= 1 && heldSeconds > 0;
  const series = isHeld ? `${item.sets} × ${heldSeconds} s` : `${item.sets} × ${item.reps}`;
  const repetition = (item.executionTime ?? 0) > 0 && !isHeld ? ` · ${item.executionTime} s powtórzenie` : '';
  const rest = item.restSets > 0 ? ` · przerwa ${item.restSets} s` : '';
  return `${series}${repetition}${rest}`;
}

export function toMappingInput(item: DraftItem): ExerciseMappingSubmitInput {
  return {
    exerciseId: item.exerciseId,
    sets: item.sets,
    reps: item.reps,
    duration: item.duration,
    executionTime: item.executionTime,
    restSets: item.restSets,
    restReps: item.restReps,
    preparationTime: item.preparationTime,
    tempo: item.tempo ?? null,
    loadWeightKg: item.loadKg ?? null,
    notes: item.notes ?? null,
    catalog: item.catalog,
  };
}

const SEND_GUARD = 'Pacjent nic nie dostanie, dopóki nie klikniesz „Wyślij”.';

/** Behind the ⓘ next to the draft's title, in plain words: what this set is and that nothing goes out by itself. */
export function draftNote(options: { fromCatalog: boolean; hasPatient: boolean }): string {
  if (options.fromCatalog) {
    return options.hasPatient
      ? `Zestaw z katalogu, nie ułożony pod tę osobę. Sprawdź, czy pasuje. ${SEND_GUARD}`
      : `Zestaw z katalogu gabinetu. ${SEND_GUARD}`;
  }
  return options.hasPatient
    ? `Ten zestaw jest tylko dla tego pacjenta i nie trafi do katalogu. ${SEND_GUARD}`
    : `To na razie szkic. Możesz go zapisać w katalogu albo od razu wybrać pacjenta. ${SEND_GUARD}`;
}

/** Under the summary: a catalog set is copied into the plan, a composed one exists only there. */
export function planNote(fromCatalog: boolean): string {
  return fromCatalog
    ? 'Plan pacjenta to kopia zestawu: zmiany tutaj nie ruszają katalogu.'
    : 'Plan tylko dla tego pacjenta: zestaw nie trafi do katalogu gabinetu.';
}

export function savedInCatalogText(name: string, rhythm?: PlanRhythm): string {
  const frequency = rhythm ? `, ${planRhythmLabel(rhythm).toLowerCase()}` : '';
  return `Zapisane w katalogu gabinetu jako „${name}”${frequency}. Możesz go teraz przypisać dowolnemu pacjentowi.`;
}

const MAX_NAME_LENGTH = 80;

/** Ucina tekst na granicy słowa i zdejmuje niedomknięte nawiasy, żeby nazwa nie kończyła się „...po poro” ani „...(26”. */
function truncateNameAtWordBoundary(value: string, maxLength: number): string {
  if (value.length <= maxLength) return value;
  let slice = value.slice(0, maxLength);
  if (!/\s/.test(value.charAt(maxLength))) {
    const lastSpace = slice.search(/\s+\S*$/);
    if (lastSpace > 0) slice = slice.slice(0, lastSpace);
  }
  slice = slice.replace(/[\s,;:(\[-–„]+$/u, '');
  const lastOpen = slice.lastIndexOf('(');
  const lastClose = slice.lastIndexOf(')');
  if (lastOpen > lastClose) {
    const beforeParen = slice.slice(0, lastOpen).replace(/[\s,;:–-]+$/u, '');
    if (beforeParen.length > 0) slice = beforeParen;
  }
  return slice || value.slice(0, maxLength);
}

// The name travels to the patient's app, the catalogue and the PDF, so it never carries
// the patient's personal data; the assignment already says whose plan it is.
export function proposeDraftName(options: {
  setName?: string;
  topic?: string;
  today?: Date;
  /** Names of people in the thread: a topic that mentions one is not used. */
  avoid?: readonly string[];
}): string {
  const date = format(options.today ?? new Date(), 'dd.MM');
  const explicitSetName = options.setName?.trim();
  if (explicitSetName) {
    return truncateNameAtWordBoundary(explicitSetName, MAX_NAME_LENGTH);
  }
  const topic = draftTopic(options.topic, options.avoid);
  if (!topic) return `Nowy zestaw · ${date}`;
  const suffix = ` · ${date}`;
  const full = `${capitalize(topic)}${suffix}`;
  if (full.length <= MAX_NAME_LENGTH) return full;
  // Pojedynczy wyraz dłuższy niż limit: tniemy do 80 znaków; wielowyrazowy temat tniemy na granicy wyrazu zachowując datę.
  const hasSpaces = /\s/.test(topic);
  if (!hasSpaces) return full.slice(0, MAX_NAME_LENGTH);
  const maxTopicLen = Math.max(12, MAX_NAME_LENGTH - suffix.length);
  const shortened = truncateNameAtWordBoundary(capitalize(topic), maxTopicLen);
  return `${shortened}${suffix}`;
}

/** „Zestaw na ból karku” → „ból karku”; nothing when the topic names a person from the thread. */
export function draftTopic(topic: string | undefined, avoid: readonly string[] = []): string {
  const cleaned = (topic ?? '')
    .trim()
    // Pierwsze zdanie albo człon: „Pacjent z utykaniem, bez rozpoznania; zestaw ogólny…” → „Pacjent z utykaniem”.
    .split(/[;,.]/)[0]
    .replace(
      /^(?:(?:szkic|propozycja|ogólny|ogolny)\s+)*(?:(?:zestaw|plan|program)(?:u|y)?\s+)?(?:(?:ćwiczeń|cwiczen)\s+)?/i,
      ''
    )
    // „dla <osoba> przy …” mówi o kim, nie o czym; nazwa nigdy nie niesie osoby.
    .replace(/^(?:dla|do)\s+(?:\S+\s+){0,3}?(?=(?:przy|na|po|z|ze|w|od)\s)/i, '')
    .replace(/^(?:dla|do)\s+.*$/i, '')
    .replace(/^(?:pacjent\p{L}*)\s+/iu, '')
    .replace(/^na\s+/i, '')
    .replace(/[!?]+$/, '')
    .trim();
  if (!cleaned) return '';
  // Imiona się odmieniają („Anna” → „Anny”), więc porównujemy rdzeń: słowo tematu zaczyna się jak część imienia.
  const words = cleaned.toLocaleLowerCase('pl-PL').split(/[\s,.;:]+/);
  const mentionsPerson = avoid.some((name) =>
    name
      .toLocaleLowerCase('pl-PL')
      .split(/\s+/)
      .filter((part) => part.length > 2)
      .some((part) => {
        const stem = part.slice(0, Math.max(3, part.length - 2));
        return words.some((word) => word.startsWith(stem));
      })
  );
  return mentionsPerson ? '' : cleaned;
}

/** Limit kolumny `ExerciseSet.Description` w backendzie (`StringLength(300)`). */
export const MAX_SET_DESCRIPTION_LENGTH = 300;

/**
 * Catalog description of a set composed in the chat: only the topic, no personal data; empty without a topic.
 * Opis to tekst, który się nie przelicza: czas dzienny, data ułożenia i lista ćwiczeń rozjeżdżały się z zestawem
 * po pierwszej edycji. Skład i dawki pokazuje zestaw, historię log zestawu (SPEC-063 w fizjo-app).
 */
export function proposeDraftDescription(options: { topic?: string; avoid?: readonly string[] }): string {
  const topic = draftTopic(options.topic, options.avoid);
  if (!topic) return '';
  const text = `${capitalize(topic)}.`;
  return text.length <= MAX_SET_DESCRIPTION_LENGTH
    ? text
    : `${text.slice(0, MAX_SET_DESCRIPTION_LENGTH - 1).trimEnd()}…`;
}

function capitalize(value: string | undefined): string {
  if (!value) return '';
  return value.charAt(0).toLocaleUpperCase('pl-PL') + value.slice(1);
}

/** The set draft a new exercise returns to: its exercises and their sets, reps and hold times. */
export interface SetDraftReturn {
  exerciseIds: string[];
  patientId?: string;
  note?: string;
  doses?: Record<string, DraftDose>;
  /**
   * The whole rows (rests, tempo, load, notes, side, preparation), from 18.11. Drafts stored earlier
   * carry only `doses`, which stay for them.
   */
  items?: DraftItem[];
}

/** Sets, reps and hold time of each draft item, so a rebuilt draft keeps what the therapist set. */
export function itemsToDoses(items: readonly DraftItem[]): Record<string, DraftDose> {
  return Object.fromEntries(
    items.map((item) => {
      const held = item.reps <= 1 && (item.executionTime ?? 0) > 0;
      return [
        item.exerciseId,
        held ? { sets: item.sets, duration: item.executionTime } : { sets: item.sets, reps: item.reps },
      ];
    })
  );
}

/** What an open proposal holds now, as a new card rebuilds it (a new exercise returns to it this way). */
export function draftReturnOf(
  items: readonly DraftItem[],
  options: { patientId?: string; note?: string }
): SetDraftReturn {
  return {
    exerciseIds: items.map((item) => item.exerciseId),
    patientId: options.patientId,
    note: options.note,
    doses: itemsToDoses(items),
    items: [...items],
  };
}
