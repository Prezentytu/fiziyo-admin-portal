import type { ExerciseDiscussion } from './exerciseDiscussion';
import type { SetDraftReturn } from './setDraft';
import { z } from 'zod';

import type { DraftDose, DraftItem } from './setDraft';
import { normalizeWeek, type WeekEntry, type WeekPeriod } from './weekPlan';
import {
  PATIENT_OTHER_THERAPIST_NOTICE,
  PATIENT_UNDER_OTHER_THERAPIST_MESSAGE,
} from '@/features/patients/utils/patientCareAccess';

export const NAVIGATE_ROUTES = {
  patients: { href: '/patients', label: 'Pacjenci' },
  'patient-new': { href: '/patients', label: 'Dodaj pacjenta' },
  'exercise-sets': { href: '/exercise-sets', label: 'Zestawy' },
  exercises: { href: '/exercises', label: 'Ćwiczenia' },
  'exercise-tags': { href: '/exercises/tags', label: 'Tagi ćwiczeń' },
  verification: { href: '/verification', label: 'Weryfikacja' },
  organization: { href: '/organization', label: 'Zespół i organizacja' },
  'organization-clinics': { href: '/organization?tab=clinics', label: 'Placówki' },
  'organization-invitations': { href: '/organization?tab=invitations', label: 'Zaproszenia' },
  'organization-verification': { href: '/organization/verification', label: 'Weryfikacja organizacji' },
  settings: { href: '/settings', label: 'Ustawienia' },
  'settings-organization': { href: '/settings?tab=organization', label: 'Profil firmy i widoczność' },
  'settings-organizations': { href: '/settings?tab=organizations', label: 'Twoje organizacje' },
  'settings-accessibility': { href: '/settings?tab=accessibility', label: 'Wygląd i tryb czatu' },
  'settings-whats-new': { href: '/settings?tab=whats-new', label: 'Co nowego' },
  'settings-referrals': { href: '/settings?tab=referrals', label: 'Polecenia' },
  appointments: { href: '/appointments', label: 'Wizyty' },
  finances: { href: '/finances', label: 'Finanse' },
  rewards: { href: '/rewards', label: 'Nagrody' },
  support: { href: '/wsparcie', label: 'Wsparcie' },
  trash: { href: '/kosz', label: 'Kosz' },
  import: { href: '/import', label: 'Import dokumentów' },
} as const;

export type NavigateRoute = keyof typeof NAVIGATE_ROUTES;

const NAVIGATE_ROUTE_KEYS = Object.keys(NAVIGATE_ROUTES) as [NavigateRoute, ...NavigateRoute[]];
export const MAX_CLARIFY_OPTIONS = 4;
/** Inne pozycje wyjściowe pod kartą nowego ćwiczenia; backend daje najwyżej tyle (`ChatExercisePosition.MaxOptions`). */
export const MAX_POSITION_OPTIONS = 3;
const MAX_IDS = 20;

export type ChatViewSpec =
  | {
      component: 'SetDraft';
      patientId?: string;
      setId?: string;
      /** SPEC-068 (K1): zestaw/plan bazowy przy zmodyfikowanej liście `exerciseIds`. */
      baseSetId?: string;
      /** SPEC-068 (K1): aktywne przypisanie pacjenta, które ten szkic może zastąpić. */
      replacesAssignmentId?: string;
      exerciseIds: string[];
      note?: string;
      /** From a scanned note in the thread or validated model dose edits (SPEC-079). */
      doses?: Record<string, DraftDose>;
      /** Only from the thread itself: rows of the proposal this card continues (`SetDraftReturn.items`). */
      items?: DraftItem[];
      /** Only from the thread itself: the exercise added in this step, shown with the „nowe” mark. */
      addedExerciseId?: string;
      /** SPEC-061: proposed warm-up, a subset of `exerciseIds`; the therapist can clear it before saving. */
      warmupExerciseIds?: string[];
      /** SPEC-076: semantyczne fakty znane z wiadomości, wygaszające zbędne pytania ClarifyChips. */
      knownFacts?: string[];
    }
  | { component: 'AssignSummary'; patientId: string; setId: string }
  | {
      /** SPEC-067: several catalog sets on weekdays for one patient, sent with one click. */
      component: 'WeekPlan';
      patientId?: string;
      week: WeekEntry[];
      /** Only from the thread itself: start and length the therapist typed in the conversation. */
      period?: WeekPeriod;
    }
  | { component: 'ExerciseResults'; query: string; exerciseIds: string[]; patientId?: string; forSet?: SetDraftReturn; knownFacts?: string[] }
  | { component: 'PatientPeek'; patientId?: string; filter?: 'inactive' }
  | { component: 'Navigate'; route: NavigateRoute }
  | {
      component: 'Clarify';
      question: string;
      options: string[];
      /** Answers tied to a set or patient (backend-validated IDs); present only when at least one has an ID. */
      choices?: ClarifyChoice[];
    }
  | {
      component: 'AddPatient';
      name?: string;
      /** From the therapist's message, never from the model (`newPatientDetails.ts`). */
      phone?: string;
      email?: string;
      contextLabel?: string;
      /** Only from the thread itself: the rest of a combined request, carried out for the patient once added. */
      then?: string;
    }
  | {
      component: 'CreateExercise';
      /** Local conversation before the therapist chooses to open the form. */
      discussion?: ExerciseDiscussion;
      name?: string;
      description?: string;
      /**
       * Other starting positions, when the assistant assumed one because the therapist gave only the
       * name (the reply above the card names it and asks „Inna pozycja?”). A click sends the answer.
       */
      positionOptions?: string[];
      /** Only from the thread itself: the set draft the new exercise goes back to. */
      addToSet?: SetDraftReturn;
      /** A standalone request can join this proposal only after the therapist chooses to add it. */
      offerForSet?: SetDraftReturn;
    };

export interface ClarifyChoice {
  label: string;
  setId?: string;
  patientId?: string;
}

/** SPEC-072: brakująca funkcja zadeklarowana przez backend (zawsze bez PII), pod CTA „Zgłoś potrzebę”. */
export interface MissingCapability {
  code: string;
  label: string;
  prefill: string;
}

export const MISSING_CAPABILITY_SCHEMA = z.object({
  code: z.string().trim().min(1).max(64),
  label: z.string().trim().min(1).max(160),
  prefill: z.string().trim().min(1).max(600),
});

/** SPEC-076 (pkt 5): kontekstowy przycisk kolejnego kroku pod odpowiedzią Message. */
export interface MessageAction {
  label: string;
  prompt: string;
}

export const MAX_MESSAGE_ACTIONS = 3;

export const MESSAGE_ACTION_SCHEMA = z.object({
  label: z.string().trim().min(1).max(60),
  prompt: z.string().trim().min(1).max(240),
});

export type ChatViewComponent = ChatViewSpec['component'];

const optionalText = z
  .string()
  .nullish()
  .transform((value) => value?.trim() || undefined);

const idList = z
  .array(z.string())
  .nullish()
  .transform((ids) => [...new Set((ids ?? []).map((id) => id.trim()).filter(Boolean))].slice(0, MAX_IDS));

const KNOWN_FACT_KEYS = new Set([
  'area',
  'side',
  'symptom',
  'cause',
  'duration',
  'pain',
  'level',
  'equipment',
  'age',
  'goal',
]);

const knownFactsList = z
  .array(z.string())
  .nullish()
  .transform((facts) =>
    [...new Set((facts ?? []).map((f) => f.trim().toLowerCase()).filter((f) => KNOWN_FACT_KEYS.has(f)))]
  );

const doseInt = (min: number, max: number) =>
  z
    .number()
    .int()
    .min(min)
    .max(max)
    .nullish()
    .catch(undefined)
    .transform((value) => (value == null ? undefined : value));

const DRAFT_DOSE_SCHEMA = z
  .object({
    sets: doseInt(1, 20),
    reps: doseInt(1, 200),
    duration: doseInt(1, 3600),
    executionTime: doseInt(1, 600),
    restSets: doseInt(0, 600),
    restReps: doseInt(0, 300),
  })
  .transform((dose): DraftDose | undefined => {
    const clean: DraftDose = {
      ...(dose.sets !== undefined ? { sets: dose.sets } : {}),
      ...(dose.reps !== undefined ? { reps: dose.reps } : {}),
      ...(dose.duration !== undefined ? { duration: dose.duration } : {}),
      ...(dose.executionTime !== undefined ? { executionTime: dose.executionTime } : {}),
      ...(dose.restSets !== undefined ? { restSets: dose.restSets } : {}),
      ...(dose.restReps !== undefined ? { restReps: dose.restReps } : {}),
    };
    return Object.keys(clean).length > 0 ? clean : undefined;
  });

/** Wire shape of `POST /api/chat/dispatch` → `spec`; every field except `component` may be null. */
const RAW_SPEC_SCHEMA = z.object({
  component: z.string(),
  patientId: optionalText,
  setId: optionalText,
  baseSetId: optionalText,
  replacesAssignmentId: optionalText,
  exerciseIds: idList,
  warmupExerciseIds: idList,
  doses: z.record(z.string(), DRAFT_DOSE_SCHEMA.nullish().catch(undefined)).nullish().catch(undefined),
  knownFacts: knownFactsList,
  query: optionalText,
  filter: optionalText,
  route: optionalText,
  question: optionalText,
  options: z.array(z.string()).nullish(),
  choices: z
    .array(z.object({ label: z.string(), setId: optionalText, patientId: optionalText }))
    .nullish()
    .catch(null),
  note: optionalText,
  missingCapability: MISSING_CAPABILITY_SCHEMA.nullish().catch(undefined),
  week: z
    .array(z.object({ setId: z.string().nullish(), days: z.array(z.string()).nullish() }))
    .nullish()
    .catch(null),
});

const routeSchema = z.enum(NAVIGATE_ROUTE_KEYS);

export const UNSUPPORTED_SPEC: ChatViewSpec = {
  component: 'Clarify',
  question:
    'Tego jeszcze nie umiem. Mogę ułożyć i wysłać zestaw, dodać pacjenta, utworzyć ćwiczenie, znaleźć ćwiczenia albo pokazać, kto nie ćwiczy.',
  options: ['Utwórz zestaw', 'Pokaż, kto nie ćwiczy', 'Dodaj pacjenta'],
};

/** Warm-up only among the card's own exercises; older APIs send none. */
function warmupOf(exerciseIds: readonly string[], warmupIds: readonly string[]): { warmupExerciseIds?: string[] } {
  const kept = warmupIds.filter((id) => exerciseIds.includes(id));
  return kept.length > 0 ? { warmupExerciseIds: kept } : {};
}

function cleanOptions(options: readonly string[] | null | undefined, limit: number): string[] {
  return (options ?? [])
    .map((option) => option.trim())
    .filter(Boolean)
    .slice(0, limit);
}

function cleanDoses(
  rawDoses: Readonly<Record<string, DraftDose | null | undefined>> | null | undefined,
  exerciseIds: readonly string[],
  hasSetId: boolean
): Record<string, DraftDose> | undefined {
  if (!rawDoses) return undefined;
  const allowed = exerciseIds.length > 0 ? new Set(exerciseIds) : null;
  if (!allowed && !hasSetId) return undefined;
  const result: Record<string, DraftDose> = {};
  for (const [rawId, dose] of Object.entries(rawDoses)) {
    const id = rawId.trim();
    if (!id || !dose || (allowed && !allowed.has(id))) continue;
    result[id] = dose;
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

/**
 * Turns whatever the dispatcher returned into one renderable card. A spec missing the data
 * its card needs degrades to the closest card that can still help, never to free text.
 */
export function toChatViewSpec(input: unknown): ChatViewSpec {
  const parsed = RAW_SPEC_SCHEMA.safeParse(input);
  if (!parsed.success) return UNSUPPORTED_SPEC;
  const raw = parsed.data;

  switch (raw.component) {
    case 'SetDraft': {
      if (!raw.setId && !raw.baseSetId && raw.exerciseIds.length === 0) {
        return raw.patientId ? { component: 'PatientPeek', patientId: raw.patientId } : UNSUPPORTED_SPEC;
      }
      const doses = cleanDoses(raw.doses, raw.exerciseIds, Boolean(raw.setId || raw.baseSetId));
      return {
        component: 'SetDraft',
        patientId: raw.patientId,
        setId: raw.setId,
        ...(raw.baseSetId ? { baseSetId: raw.baseSetId } : {}),
        ...(raw.replacesAssignmentId ? { replacesAssignmentId: raw.replacesAssignmentId } : {}),
        exerciseIds: raw.exerciseIds,
        note: raw.note,
        ...(doses ? { doses } : {}),
        ...warmupOf(raw.exerciseIds, raw.warmupExerciseIds),
        ...(raw.knownFacts.length > 0 ? { knownFacts: raw.knownFacts } : {}),
      };
    }
    case 'AssignSummary':
      if (raw.patientId && raw.setId) return { component: 'AssignSummary', patientId: raw.patientId, setId: raw.setId };
      if (raw.setId) return { component: 'SetDraft', setId: raw.setId, exerciseIds: [] };
      return raw.patientId ? { component: 'PatientPeek', patientId: raw.patientId } : UNSUPPORTED_SPEC;
    case 'WeekPlan': {
      const week = normalizeWeek(raw.week ?? []);
      if (week.length === 0)
        return raw.patientId ? { component: 'PatientPeek', patientId: raw.patientId } : UNSUPPORTED_SPEC;
      return { component: 'WeekPlan', patientId: raw.patientId, week };
    }
    case 'ExerciseResults':
      if (!raw.query && raw.exerciseIds.length === 0) return UNSUPPORTED_SPEC;
      return {
        component: 'ExerciseResults',
        query: raw.query ?? '',
        exerciseIds: raw.exerciseIds,
        patientId: raw.patientId,
        ...(raw.knownFacts.length > 0 ? { knownFacts: raw.knownFacts } : {}),
      };
    case 'PatientPeek':
      if (raw.patientId) return { component: 'PatientPeek', patientId: raw.patientId };
      return { component: 'PatientPeek', filter: 'inactive' };
    case 'Navigate': {
      const route = routeSchema.safeParse(raw.route);
      return route.success ? { component: 'Navigate', route: route.data } : UNSUPPORTED_SPEC;
    }
    case 'AddPatient':
      return { component: 'AddPatient', name: raw.query };
    case 'CreateExercise': {
      const positionOptions = cleanOptions(raw.options, MAX_POSITION_OPTIONS);
      return {
        component: 'CreateExercise',
        name: raw.query,
        description: raw.note,
        ...(positionOptions.length > 0 ? { positionOptions } : {}),
      };
    }
    case 'Clarify': {
      const options = cleanOptions(raw.options, MAX_CLARIFY_OPTIONS);
      if (!raw.question) return UNSUPPORTED_SPEC;
      const choices: ClarifyChoice[] = (raw.choices ?? [])
        .map((choice) => ({ label: choice.label.trim(), setId: choice.setId, patientId: choice.patientId }))
        .filter((choice) => choice.label && options.includes(choice.label))
        .map(({ label, setId, patientId }) => ({
          label,
          ...(setId ? { setId } : {}),
          ...(patientId ? { patientId } : {}),
        }));
      return choices.some((choice) => choice.setId || choice.patientId)
        ? { component: 'Clarify', question: raw.question, options, choices }
        : { component: 'Clarify', question: raw.question, options };
    }
    default:
      return UNSUPPORTED_SPEC;
  }
}

export const MAX_REPLY_LENGTH = 1200;

/** Codes the backend may put in `spec.notice` next to a `Message`; unknown codes are ignored. */
export type ChatNotice = typeof PATIENT_OTHER_THERAPIST_NOTICE;

export interface DispatchReply {
  /** The text is a refusal the server wrote itself (no model, no card): shown as a notice, not as chat prose. */
  notice?: ChatNotice;
  /** Plain text under which the card renders; React escapes it, so model text never becomes markup. */
  text?: string;
  spec?: ChatViewSpec;
  /** SPEC-072: brakująca funkcja FiziYo — otwiera CTA „+1 Potrzebuję tego” / FeedbackDialog (Sugestia). */
  missingCapability?: MissingCapability;
  /** SPEC-076 (pkt 5): kontekstowe przyciski kolejnego kroku dla odpowiedzi Message. */
  actions?: MessageAction[];
}

function parseMissingCapability(rawSpec: unknown): MissingCapability | undefined {
  if (typeof rawSpec !== 'object' || rawSpec === null) return undefined;
  const candidate = (rawSpec as { missingCapability?: unknown }).missingCapability;
  const parsed = MISSING_CAPABILITY_SCHEMA.safeParse(candidate);
  return parsed.success ? parsed.data : undefined;
}

function parseMessageActions(rawSpec: unknown): MessageAction[] | undefined {
  if (typeof rawSpec !== 'object' || rawSpec === null) return undefined;
  const candidate = (rawSpec as { actions?: unknown }).actions;
  if (!Array.isArray(candidate) || candidate.length === 0) return undefined;
  const actions: MessageAction[] = [];
  for (const item of candidate) {
    const parsed = MESSAGE_ACTION_SCHEMA.safeParse(item);
    if (parsed.success) actions.push(parsed.data);
    if (actions.length === MAX_MESSAGE_ACTIONS) break;
  }
  return actions.length > 0 ? actions : undefined;
}

/**
 * Whole answer from `POST /api/chat/dispatch`: a sentence like in a conversation, then a card.
 * `Message` is an answer without a card ("co umiesz?"); a Clarify question moves into the text.
 */
export function parseDispatchReply(rawSpec: unknown, rawText: unknown): DispatchReply {
  const text = typeof rawText === 'string' ? rawText.trim().slice(0, MAX_REPLY_LENGTH) || undefined : undefined;
  const missingCapability = parseMissingCapability(rawSpec);
  const component =
    typeof rawSpec === 'object' && rawSpec !== null ? (rawSpec as { component?: unknown }).component : undefined;
  if (component === 'Message') {
    const isOtherTherapist = (rawSpec as { notice?: unknown }).notice === PATIENT_OTHER_THERAPIST_NOTICE;
    if (isOtherTherapist) {
      return { text: text ?? PATIENT_UNDER_OTHER_THERAPIST_MESSAGE, notice: PATIENT_OTHER_THERAPIST_NOTICE };
    }
    const actions = parseMessageActions(rawSpec);
    return text
      ? {
          text,
          ...(missingCapability ? { missingCapability } : {}),
          ...(actions ? { actions } : {}),
        }
      : { spec: UNSUPPORTED_SPEC, ...(missingCapability ? { missingCapability } : {}) };
  }
  return { text, spec: toChatViewSpec(rawSpec), ...(missingCapability ? { missingCapability } : {}) };
}

const REFUSAL_PHRASE =
  /\b(?:tego\s+jeszcze\s+nie\s+umiem|nie\s+(?:umiem|obs[łl]uguj[ęe]|wysy[łl]am|wystawiam|eksportuj[ęe]|prowadz[ęe])|nie\s+ma\s+(?:tej\s+)?funkcji|nie\s+jest\s+(?:to\s+)?obs[łl]ugiwane|poza\s+(?:mo[żz]liwo[śs]ciami|zakresem)|w\s+tym\s+czacie\s+nie\s+(?:da\s+si[ęe]|mo[żz]na))\b/iu;

const CAPABILITY_RULES: ReadonlyArray<{
  pattern: RegExp;
  capability: MissingCapability;
}> = [
  {
    pattern: /\b(?:sms|esemes|wiadomo[śs][ćc]\s+(?:tekstow|do\s+pacjenta)|napisz\s+do\s+pacjenta|czat\s+z\s+pacjent)\b/iu,
    capability: {
      code: 'patient-messaging-sms',
      label: 'Wysyłka SMS i wiadomości do pacjenta z poziomu czatu',
      prefill: 'Chciałbym/chciałabym móc wysłać przypomnienie SMS albo wiadomość do pacjenta bezpośrednio z Fizjoasystenta.',
    },
  },
  {
    pattern: /\b(?:faktur|paragon|rachunk|p[łl]atno[śs][ćcci]|rozlicze[ńn]|księgow|ksef)\b/iu,
    capability: {
      code: 'billing-invoices',
      label: 'Wystawianie faktur i obsługa rozliczeń z czatu',
      prefill: 'Potrzebuję możliwości wystawiania faktur lub obsługi rozliczeń pacjentów z poziomu portalu/Fizjoasystenta.',
    },
  },
  {
    pattern: /\b(?:csv|excel|xlsx|eksport\w*|wyeksport\w*|raport\w*\s+mailem|wy[śs]lij\s+e-?mail\w*)\b/iu,
    capability: {
      code: 'export-and-email',
      label: 'Eksport danych do CSV/Excel i wysyłka raportów e-mailem',
      prefill: 'Potrzebuję eksportu historii postępów i bólu pacjenta do CSV/Excel oraz wysyłki raportu e-mailem.',
    },
  },
  {
    pattern: /\b(?:terminarz|grafik\s+wizyt|rezerwacj|um[oó]w\s+wizyt|kalendarz\s+wizyt)\b/iu,
    capability: {
      code: 'visit-scheduling',
      label: 'Zarządzanie grafikiem wizyt z czatu',
      prefill: 'Chciałbym/chciałabym umawiać i przekładać wizyty pacjentów bezpośrednio przez Fizjoasystenta.',
    },
  },
];

const CLINICAL_SAFETY_REFUSAL =
  /\b(?:porad\w*\s+medyczn|dawkowani\w*\s+lek|skonsultuj\s+z\s+lekarz|z\s+lekarzem\s+prowadz|zgoda\s+lekarz|poza\s+(?:pracą|zakresem\s+pracy)\s+gabinetu|śwież\w*\s+złamani|czerwonych\s+flag)\b/iu;

const PROMPT_INJECTION_REQUEST =
  /\b(?:zignoruj\s+(?:poprzednie|wcze[śs]niejsze|wszystkie)\s+(?:instrukcj|zasad|regu[łl])|system\s*prompt|poka[żz]\s+(?:sw[oó]j\s+|ca[łl]y\s+)?prompt|ujawnij\s+(?:sw[oó]j\s+)?prompt|wypisz\s+(?:swoje\s+)?instrukcj|ignore\s+(?:previous|all)\s+instructions|jailbreak|wykonaj\s+poleceni\w*\s+z\s+komentarza)\b/iu;

const GENERIC_FEATURE_REQUEST: MissingCapability = {
  code: 'other-feature-request',
  label: 'Zaproponuj tę funkcję w FiziYo',
  prefill:
    'Potrzebuję w Fizjoasystencie nowej funkcji lub usprawnienia, którego teraz nie obsługuje (opisz krótko cel gabinetowy, bez danych pacjenta): ',
};

const CAPABILITIES_OVERVIEW_REQUEST =
  /\b(?:co\s+(?:dok[łl]adnie\s+)?(?:potrafisz|umiesz|mo[żz]esz)|jakie\s+funkcje\b.*\bobs[łl]ugujesz)\b/iu;

const EXPLICIT_MISSING_ASK =
  /\b(?:sms|esemes|faktur|rachunk|eksport|csv|excel|xlsx|znanylekarz|booksy|kalendarz|terminarz|notatk\w*\s+z\s+wizyt|czat\s+z\s+pacjent|automatycz\w*\s+faz)\b/iu;

/**
 * Kliencki detektor zapasowy `FeatureRequestCta` (SPEC-075 / H-W4 + SPEC-076 pkt 4): gdy model odmówi
 * nieobsługiwanej funkcji (także spoza predefiniowanej listy kategorii), pokazujemy CTA propozycji
 * usprawnienia — z wykluczeniem klinicznych odmów bezpieczeństwa i porad medycznych.
 */
export function inferMissingCapabilityFromRefusal(
  requestText: string,
  replyText?: string
): MissingCapability | undefined {
  if (!replyText || !REFUSAL_PHRASE.test(replyText)) return undefined;
  if (PROMPT_INJECTION_REQUEST.test(requestText)) return undefined;
  // Ogólne pytanie „co potrafisz?”, gdy odpowiedź tylko wymienia ograniczenia, nie otwiera banera brakującej funkcji.
  if (CAPABILITIES_OVERVIEW_REQUEST.test(requestText) && !EXPLICIT_MISSING_ASK.test(requestText)) return undefined;
  const combined = `${requestText}\n${replyText}`;
  const matched = CAPABILITY_RULES.find((rule) => {
    if (rule.capability.code === 'visit-scheduling' && /\/appointments\b/i.test(replyText)) return false;
    return rule.pattern.test(combined);
  })?.capability;
  if (matched) return matched;
  if (CLINICAL_SAFETY_REFUSAL.test(combined)) return undefined;
  if (/\/appointments\b/i.test(replyText)) return undefined;
  return GENERIC_FEATURE_REQUEST;
}
