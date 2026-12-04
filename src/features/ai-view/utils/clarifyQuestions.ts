import { normalizeSearchText } from '@/features/exercises/utils/exerciseSearch';

/**
 * Questions under a set proposal or exercise results that let the assistant pick better. They are built
 * from what was asked for: each is one question about one thing with its ready answers, names the body part where that
 * reads naturally, and is left out when the request already answers it (demo 18.11: „Która strona i od
 * kiedy?” under a hip strengthening set told nobody what to answer).
 */

const MAX_QUESTIONS = 4;

// Paired body parts with the question about the side, as the therapist would ask it. Normalized stems.
const NEUTER_SIDES = ['lewe', 'prawe', 'oba'];
const MASCULINE_SIDES = ['lewy', 'prawy', 'oba'];
const FEMININE_SIDES = ['lewa', 'prawa', 'obie'];
const PAIRED_AREAS: ReadonlyArray<[RegExp, string, readonly string[]]> = [
  [/biodr/, 'Które biodro?', NEUTER_SIDES],
  [/kolan/, 'Które kolano?', NEUTER_SIDES],
  [/bark|ramie|ramien|rotator/, 'Który bark?', MASCULINE_SIDES],
  [/lokc|lokiec/, 'Który łokieć?', MASCULINE_SIDES],
  [/nadgarst/, 'Który nadgarstek?', MASCULINE_SIDES],
  [/skokow|kostk/, 'Który staw skokowy?', MASCULINE_SIDES],
  [/\bstop(?:a|y|e|ie|ami)?\b|rozciegn/, 'Która stopa?', FEMININE_SIDES],
  [
    /czworoglow|dwuglow|lydk|\bud(?:o|a|zie)\b|achilles|kulszow|\bnog(?:a|i|e|ami)?\b|\bacl\b/,
    'Która noga?',
    FEMININE_SIDES,
  ],
  [/\brek(?:a|i|e|ami)\b|\bdlon(?:i|ia|ie|iu|ach)?\b/, 'Która ręka?', FEMININE_SIDES],
];
const UNPAIRED_AREA = /kregoslup|ledzw|szyj|kark|plec|brzuch|\bcore\b|tulow|miednic|piersiow|posladk|postaw|oddech/;

const SIDE = /(?:^|[^a-z])(?:lew|praw)(?:[aeyo]|ego|ej|ym)\b|(?:^|[^a-z])(?:obu|oba|obie|obydw|obustron)/;
const DURATION =
  /od \d|\d+ ?(?:dni|tygodni|tydzien|miesi|lat|rok)|od (?:wczoraj|tygodnia|miesiaca|roku|pol roku|dawna|kilku)|przewlekl|\bostr(?:y|a|e|ym)\b|swiez|(?:^|[^a-z])(?:w|we|od)\s+(?:poniedzial\w*|wtork\w*|srod\w*|czwartk\w*|piatk\w*|sobot\w*|niedziel\w*)\b|przedwczoraj|w\s+zeszlym\s+tygodniu|kilka\s+dni\s+temu|wczesniej\b/;
const CAUSE =
  /uraz|operac|zabieg|rekonstrukc|endoprotez|zlaman|skrecen|zerwan|przeciazen|kontuzj|wypadk|artroskop|\bacl\b|porodzie|zwyrodn|dyskopat|\brw(?:a|ie|y)\b|dozna\w*|poczu\w*\s+bol|przy\s+(?:figurze|mostku|podnoszeniu|schylaniu|wygieciu|biegu|bieganiu|przysiadzie|treningu|ruchu|wstawaniu|dzwiganiu)|podczas\s+(?:treningu|cwiczen|biegu|tanca|akrobatyki|pracy|meczu)|na\s+(?:treningu|silowni|tancu|akrobatyce|boisku)/;
const SYMPTOM = /\bbol|sztywn|oslabi|dretw|obrzek|niestabiln|utyk/;
const GOAL =
  /wzmocni|wzmacni|rozciag|mobiliz|mobilnos|stabiliz|rozgrzew|kondycj|\bsil(?:a|e|y|owe|owy)\b|wytrzymal|profilakty|ogolnorozw/;
const PAIN = /\bbol|bez bolu/;
const LEVEL = /poczatkuj|zaawansowan|sportow|senior|aktywn|siedzac|sprawn|trenuj|biega/;
const EQUIPMENT = /sprzet|gum|tasm|hantl|pilk|\bmat(?:a|y|e)\b|roller|walek|kettl|sztang|ciezar/;
const AGE = /\d+ ?(?:lat|l\.)|wiek|senior|dziec|nastolat|mlod|starsz/;

/**
 * `label` is the question, `options` its ready answers shown as chips, `topic` the line they fill in the
 * message field („Cel ćwiczeń: siła, stabilizacja”, as in T-0036). `multi` lets more than one answer be chosen.
 */
export interface ClarifyQuestion {
  label: string;
  topic: string;
  options: readonly string[];
  multi?: boolean;
  /** Podpowiedź pola „+ dopisz” przy tym pytaniu (SPEC-076). */
  customPlaceholder?: string;
}

const SIDE_TOPIC = 'Strona ciała';
const AREA: ClarifyQuestion = {
  label: 'Której okolicy ciała ma dotyczyć zestaw?',
  topic: 'Okolica ciała',
  options: ['odcinek lędźwiowy', 'szyja', 'bark', 'biodro', 'kolano', 'staw skokowy'],
  multi: true,
  customPlaceholder: 'np. staw skroniowo-żuchwowy, nadgarstek…',
};
const SYMPTOM_Q: ClarifyQuestion = {
  label: 'Jaki jest główny problem?',
  topic: 'Główny objaw',
  options: ['ból', 'sztywność', 'osłabienie'],
  multi: true,
  customPlaceholder: 'np. trzaski, drętwienie, obrzęk…',
};
const CAUSE_Q: ClarifyQuestion = {
  label: 'Skąd się wzięło?',
  topic: 'Przyczyna',
  options: ['po urazie', 'po operacji', 'bez wyraźnej przyczyny'],
  customPlaceholder: 'np. po artroskopii 3 tyg. temu…',
};
const DURATION_Q: ClarifyQuestion = {
  label: 'Od jak dawna trwają dolegliwości?',
  topic: 'Czas trwania',
  options: ['do 2 tygodni', '2–6 tygodni', '6–12 tygodni', 'ponad 3 miesiące'],
  customPlaceholder: 'np. nawrót po 2 latach…',
};
const PAIN_Q: ClarifyQuestion = {
  label: 'Czy przy ćwiczeniach pojawia się ból?',
  topic: 'Ból przy ćwiczeniach',
  options: ['nie', 'lekki', 'wyraźny'],
  customPlaceholder: 'np. 4/10 przy głębokim zgięciu…',
};
const LEVEL_Q: ClarifyQuestion = {
  label: 'Poziom zaawansowania pacjenta?',
  topic: 'Poziom zaawansowania',
  options: ['początkujący', 'średni', 'wysoki'],
  customPlaceholder: 'np. wraca do biegania…',
};
const EQUIPMENT_Q: ClarifyQuestion = {
  label: 'Jaki sprzęt jest pod ręką?',
  topic: 'Dostępny sprzęt',
  options: ['bez sprzętu', 'guma', 'hantle', 'piłka', 'mata'],
  multi: true,
  customPlaceholder: 'np. krzesło, ściana, wałek, taśma TRX…',
};
const AGE_Q: ClarifyQuestion = {
  label: 'Ile lat ma pacjent?',
  topic: 'Wiek',
  options: ['do 18 lat', '18–40 lat', '41–65 lat', 'ponad 65 lat'],
  customPlaceholder: 'np. 54 lata…',
};
const GOAL_Q: ClarifyQuestion = {
  label: 'Jaki jest cel?',
  topic: 'Cel ćwiczeń',
  options: ['siła', 'rozciąganie', 'stabilizacja', 'mobilność'],
  multi: true,
  customPlaceholder: 'np. kontrola ekscentryczna, oddech…',
};
const LIMITS_Q: ClarifyQuestion = {
  label: 'Czy trzeba na coś uważać?',
  topic: 'Ból i ograniczenia',
  options: ['bez ograniczeń', 'ból przy ruchu', 'ograniczony zakres ruchu'],
  multi: true,
  customPlaceholder: 'np. bez pozycji na podłodze, max 90°…',
};
const TOPICS = [AREA, SYMPTOM_Q, CAUSE_Q, DURATION_Q, PAIN_Q, LEVEL_Q, EQUIPMENT_Q, AGE_Q, GOAL_Q, LIMITS_Q]
  .map((question) => question.topic)
  .concat(SIDE_TOPIC);

const KNOWN_FACT_TOPICS: Readonly<Record<string, readonly string[]>> = {
  area: ['Okolica ciała'],
  side: ['Strona ciała'],
  symptom: ['Główny objaw'],
  cause: ['Przyczyna'],
  duration: ['Czas trwania'],
  pain: ['Ból przy ćwiczeniach', 'Ból i ograniczenia'],
  level: ['Poziom zaawansowania'],
  equipment: ['Dostępny sprzęt'],
  age: ['Wiek'],
  goal: ['Cel ćwiczeń'],
};

interface ReadRequest {
  /** What was written, without the topic prefixes: only the therapist's own words count as facts. */
  text: string;
  /** Topics answered in the form a chip starts („Strona ciała: prawa”) or marked by model `knownFacts`. */
  answered: ReadonlySet<string>;
}

function readRequest(raw: string, knownFacts?: readonly string[]): ReadRequest {
  let text = normalizeSearchText(raw);
  const answered = new Set<string>();
  for (const topic of TOPICS) {
    const prefix = new RegExp(`${normalizeSearchText(topic)}\\s*:\\s*(?=\\S)`, 'g');
    if (prefix.test(text)) answered.add(topic);
    text = text.replace(prefix, ' ');
  }
  for (const key of knownFacts ?? []) {
    for (const topic of KNOWN_FACT_TOPICS[key.trim().toLowerCase()] ?? []) {
      answered.add(topic);
    }
  }
  return { text, answered };
}

const INSTRUMENTAL_HAND_PHRASE = /(?:^|\s)(?:z|na|pod)\s+(?:dlon(?:i|ie|ia|mi|ach)?|rek(?:a|oma))\b/g;
const EXPLICIT_HAND_COMPLAINT = /(?:bol|uraz|zlaman|skrec|dretw|operac|przeciazen).{0,20}(?:dlon|rek)/;

function sideQuestion(text: string): ClarifyQuestion | undefined {
  if (SIDE.test(text)) return undefined;
  const cleaned = text.replace(INSTRUMENTAL_HAND_PHRASE, ' ');
  const paired = PAIRED_AREAS.find(([area]) => area.test(cleaned));
  if (!paired) return undefined;
  if (paired[1] === 'Która ręka?' && UNPAIRED_AREA.test(text) && !EXPLICIT_HAND_COMPLAINT.test(text)) {
    return undefined;
  }
  return { label: paired[1], topic: SIDE_TOPIC, options: paired[2] };
}

function pick(request: ReadRequest, candidates: ReadonlyArray<ClarifyQuestion | false | undefined>): ClarifyQuestion[] {
  return candidates
    .filter(
      (question): question is ClarifyQuestion =>
        Boolean(question) && !request.answered.has((question as ClarifyQuestion).topic)
    )
    .slice(0, MAX_QUESTIONS);
}

/**
 * Under a set proposal. `request` is what the therapist wrote before the proposal (`requestBefore`),
 * `note` what the set is for (model's note or the search query it was composed from).
 */
export function draftClarifyQuestions(input: {
  request?: string;
  note?: string;
  knownFacts?: readonly string[];
}): ClarifyQuestion[] {
  const request = readRequest(`${input.request ?? ''} ${input.note ?? ''}`, input.knownFacts);
  const { text } = request;
  const hasArea = UNPAIRED_AREA.test(text) || PAIRED_AREAS.some(([area]) => area.test(text));
  const hasSymptom = SYMPTOM.test(text);
  const hasCause = CAUSE.test(text);
  const hasGoal = GOAL.test(text);
  const hasComplaint = hasSymptom || hasCause;
  return pick(request, [
    !hasArea && AREA,
    sideQuestion(text),
    !hasSymptom && !hasGoal && SYMPTOM_Q,
    // „Na wzmocnienie biodra” names a goal, not a complaint: its cause and duration are not asked for.
    !hasCause && (hasComplaint || !hasGoal) && CAUSE_Q,
    hasComplaint && !DURATION.test(text) && DURATION_Q,
    hasGoal && !PAIN.test(text) && PAIN_Q,
    !LEVEL.test(text) && LEVEL_Q,
    !EQUIPMENT.test(text) && EQUIPMENT_Q,
    !AGE.test(text) && AGE_Q,
  ]);
}

/** Under exercise results: what narrows the choice before a set is made from them. */
export function exerciseClarifyQuestions(
  query: string,
  request?: string,
  knownFacts?: readonly string[]
): ClarifyQuestion[] {
  const read = readRequest(`${request ?? ''} ${query}`, knownFacts);
  const { text } = read;
  return pick(read, [
    !GOAL.test(text) && GOAL_Q,
    sideQuestion(text),
    !EQUIPMENT.test(text) && EQUIPMENT_Q,
    !LEVEL.test(text) && LEVEL_Q,
    !PAIN.test(text) && LIMITS_Q,
  ]);
}

interface ThreadMessageLike {
  role: 'user' | 'assistant';
  text?: string;
  spec?: { component: string };
}

// A card that ends a flow: what was said before it was about another set or another patient.
const FLOW_END = new Set(['Sent', 'SetSaved', 'PatientAdded']);

/**
 * What the therapist wrote before the card at `index`, back to the last finished flow: the request
 * and the answers given since, so a question answered two messages ago does not come back.
 */
export function requestBefore(messages: readonly ThreadMessageLike[], index: number): string | undefined {
  const texts: string[] = [];
  for (let position = index - 1; position >= 0; position -= 1) {
    const message = messages[position];
    if (message.role === 'user') {
      if (message.text) texts.unshift(message.text);
    } else if (message.spec && FLOW_END.has(message.spec.component)) break;
  }
  return texts.length > 0 ? texts.join('\n') : undefined;
}

export const EXTRA_CLARIFY_TOPIC = 'Doprecyzowanie';

/** The message the chosen answers and optional inline custom notes make: one „Temat: odpowiedź” line per answered question. */
export function composeClarifyAnswers(
  questions: readonly ClarifyQuestion[],
  chosen: Readonly<Record<string, readonly string[]>>,
  customByTopic: Readonly<Record<string, string>> = {},
  extraNote = ''
): string {
  const lines = questions
    .map((question) => {
      const selected = question.options.filter((option) => chosen[question.topic]?.includes(option));
      const custom = (customByTopic[question.topic] ?? '').trim();
      const parts = custom ? [...selected, custom] : selected;
      return parts.length > 0 ? `${question.topic}: ${parts.join(', ')}` : undefined;
    })
    .filter((line): line is string => Boolean(line));
  const trimmedExtra = extraNote.trim();
  if (trimmedExtra) {
    lines.push(`${EXTRA_CLARIFY_TOPIC}: ${trimmedExtra}`);
  }
  return lines.join('\n');
}

/**
 * Scala wygenerowany blok odpowiedzi `ClarifyChips` z bieżącą zawartością pola wiadomości (SPEC-076, pkt 9):
 * zastępuje wyłącznie linie należące do zarządzanych tematów (oraz `Doprecyzowanie:`), nigdy nie kasując
 * ręcznego tekstu wpisanego przez fizjoterapeutę ani niezwiązanych tematów z innych pytań.
 */
export function mergeClarifyIntoDraft(
  currentDraft: string,
  clarifyBlock: string,
  managedTopics: readonly string[]
): string {
  const managedPrefixes = new Set(
    [...managedTopics, EXTRA_CLARIFY_TOPIC].map((topic) => normalizeSearchText(topic))
  );
  const preservedLines = currentDraft
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter((line) => {
      const trimmed = line.trim();
      if (!trimmed) return false;
      const colonIndex = trimmed.indexOf(':');
      if (colonIndex === -1) return true;
      const candidateTopic = normalizeSearchText(trimmed.slice(0, colonIndex));
      return !managedPrefixes.has(candidateTopic);
    });
  const nextLines = clarifyBlock ? [...preservedLines, clarifyBlock] : preservedLines;
  return nextLines.join('\n');
}
