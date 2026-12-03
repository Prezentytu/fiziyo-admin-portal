import { describe, expect, it } from 'vitest';

import { routeForPatient, routeIntent, type IntentContext } from '../intentRouter';
import { UNSUPPORTED_SPEC } from '../viewSpec';

const CONTEXT: IntentContext = {
  patients: [
    { id: 'p-jan', name: 'Jan Kowalski' },
    { id: 'p-ewa-w', name: 'Ewa Wiśniewska' },
    { id: 'p-ewa-n', name: 'Ewa Nowicka' },
  ],
  sets: [
    { id: 's-knee', name: 'Kolano · faza 2', description: 'Po rekonstrukcji ACL' },
    { id: 's-back', name: 'Lędźwie · faza 1', description: 'Kręgosłup lędźwiowy' },
  ],
};

describe('routeIntent', () => {
  it('proposes a matching template set for a named patient', () => {
    expect(routeIntent('Zestaw dla Jana Kowalskiego na kolano', CONTEXT)).toEqual({
      component: 'SetDraft',
      patientId: 'p-jan',
      setId: 's-knee',
      exerciseIds: [],
    });
  });

  it('matches a set by its description and inflected topic', () => {
    const spec = routeIntent('przygotuj plan na kręgosłup lędźwiowy', CONTEXT);
    expect(spec).toMatchObject({ component: 'SetDraft', setId: 's-back' });
    expect(spec.component === 'SetDraft' && spec.patientId).toBeUndefined();
  });

  it('asks which patient when the name is ambiguous', () => {
    const spec = routeIntent('zestaw dla Ewy', CONTEXT);
    expect(spec).toMatchObject({ component: 'Clarify', options: ['Ewa Wiśniewska', 'Ewa Nowicka'] });
  });

  it('keeps the set request when the therapist answers which patient', () => {
    expect(routeIntent('Ewa Wiśniewska', CONTEXT, 'zestaw dla Ewy na kolano')).toEqual({
      component: 'SetDraft',
      patientId: 'p-ewa-w',
      setId: 's-knee',
      exerciseIds: [],
    });
    expect(routeIntent('Jan Kowalski na lędźwie', CONTEXT, 'Utwórz zestaw')).toMatchObject({
      component: 'SetDraft',
      patientId: 'p-jan',
      setId: 's-back',
    });
    expect(routeIntent('plan dla Jana Kowalskiego na lędźwie', CONTEXT, 'zestaw dla Ewy na kolano')).toMatchObject({
      component: 'SetDraft',
      patientId: 'p-jan',
      setId: 's-back',
    });
    expect(routeIntent('kto nie ćwiczy', CONTEXT, 'Utwórz zestaw')).toEqual({
      component: 'PatientPeek',
      filter: 'inactive',
    });
  });

  it('asks for whom when a set request names no patient and no topic', () => {
    const spec = routeIntent('Utwórz zestaw', CONTEXT);
    expect(spec).toEqual({
      component: 'Clarify',
      question: expect.any(String),
      options: ['Bez pacjenta', 'Jan Kowalski', 'Ewa Wiśniewska', 'Ewa Nowicka'],
      choices: [
        { label: 'Bez pacjenta' },
        { label: 'Jan Kowalski', patientId: 'p-jan' },
        { label: 'Ewa Wiśniewska', patientId: 'p-ewa-w' },
        { label: 'Ewa Nowicka', patientId: 'p-ewa-n' },
      ],
    });
  });

  it('composes a set without a patient when the therapist answers so', () => {
    expect(routeIntent('Bez pacjenta', CONTEXT, 'Utwórz zestaw')).toEqual({ component: 'SetDraft', exerciseIds: [] });
    expect(routeIntent('bez pacjenta', CONTEXT)).toEqual({ component: 'SetDraft', exerciseIds: [] });
  });

  it('opens the patient card when only the patient is named', () => {
    expect(routeIntent('zestaw dla Jana Kowalskiego', CONTEXT)).toEqual({
      component: 'PatientPeek',
      patientId: 'p-jan',
    });
  });

  it('falls back to exercise search when no set fits the topic', () => {
    expect(routeIntent('zestaw na skoliozę', CONTEXT)).toEqual({
      component: 'ExerciseResults',
      query: 'skolioze',
      exerciseIds: [],
      patientId: undefined,
    });
  });

  it('searches exercises', () => {
    expect(routeIntent('Znajdź ćwiczenia przy skoliozie', CONTEXT)).toMatchObject({
      component: 'ExerciseResults',
      query: 'skoliozie',
    });
  });

  it('shows inactive patients', () => {
    expect(routeIntent('Pokaż, kto nie ćwiczy', CONTEXT)).toEqual({ component: 'PatientPeek', filter: 'inactive' });
  });

  it('adds a patient in the thread and routes to closed navigation targets', () => {
    expect(routeIntent('Dodaj pacjenta', CONTEXT)).toEqual({ component: 'AddPatient', name: undefined });
    expect(routeIntent('Dodaj pacjentkę Anna Nowak, ból lędźwi', CONTEXT)).toEqual({
      component: 'AddPatient',
      name: 'Anna Nowak',
    });
    expect(routeIntent('przejdź do ustawień', CONTEXT)).toEqual({ component: 'Navigate', route: 'settings' });
  });

  it('creates an exercise in the thread', () => {
    expect(routeIntent('Utwórz ćwiczenie: mostek na jednej nodze', CONTEXT)).toEqual({
      component: 'CreateExercise',
      name: 'mostek na jednej nodze',
    });
    expect(routeIntent('dodaj nowe ćwiczenie', CONTEXT)).toEqual({ component: 'CreateExercise', name: undefined });
    expect(routeIntent('znajdź ćwiczenia na bark', CONTEXT).component).toBe('ExerciseResults');
  });

  it('keeps the patient of an exercise request instead of naming a catalog exercise after them', () => {
    expect(routeIntent('Zaproponuj ćwiczenie na kolano dla Jana Kowalskiego', CONTEXT)).toMatchObject({
      component: 'ExerciseResults',
      patientId: 'p-jan',
    });
    expect(routeIntent('Zrób ćwiczenie na kolano dla pacjenta', CONTEXT).component).not.toBe('CreateExercise');
  });

  it('says it cannot help with anything else', () => {
    expect(routeIntent('jaka jest pogoda', CONTEXT)).toEqual(UNSUPPORTED_SPEC);
    expect(routeIntent('   ', CONTEXT)).toEqual(UNSUPPORTED_SPEC);
  });

  it('navigates to sets when the message names only the screen', () => {
    expect(routeIntent('przejdź do zestawów', CONTEXT)).toEqual({ component: 'Navigate', route: 'exercise-sets' });
    expect(routeIntent('pokaż zestawy', CONTEXT)).toEqual({ component: 'Navigate', route: 'exercise-sets' });
    expect(routeIntent('pokaż zestaw na kolano', CONTEXT).component).not.toBe('Navigate');
  });

  it('suggests adding a patient when asked for a set with no patients', () => {
    expect(routeIntent('utwórz zestaw', { patients: [], sets: [] })).toEqual({
      component: 'Navigate',
      route: 'patient-new',
    });
  });

  // Test asystenta 17.11 (K3): dwa identyczne chipy „Jan Kowalski”, każdy klik wracał to samo pytanie.
  describe('namesakes', () => {
    const namesakes: IntentContext = {
      patients: [
        { id: 'p-jan-1', name: 'Jan Kowalski', contextLabel: 'Ból kolana' },
        { id: 'p-jan-2', name: 'Jan Kowalski', contextLabel: 'Rwa kulszowa' },
      ],
      sets: CONTEXT.sets,
    };

    it('asks with one distinguishable answer per patient, each carrying the patient id', () => {
      const spec = routeIntent('zestaw dla Jana Kowalskiego na kolano', namesakes);
      expect(spec).toMatchObject({
        component: 'Clarify',
        options: ['Jan Kowalski · Ból kolana', 'Jan Kowalski · Rwa kulszowa'],
        choices: [
          { label: 'Jan Kowalski · Ból kolana', patientId: 'p-jan-1' },
          { label: 'Jan Kowalski · Rwa kulszowa', patientId: 'p-jan-2' },
        ],
      });
    });

    it('finishes the command for the patient picked by id, whatever the name says', () => {
      expect(routeForPatient('zestaw dla Jana Kowalskiego na kolano', namesakes, 'p-jan-2')).toEqual({
        component: 'SetDraft',
        patientId: 'p-jan-2',
        setId: 's-knee',
        exerciseIds: [],
      });
      expect(routeForPatient(undefined, namesakes, 'p-jan-1')).toEqual({
        component: 'PatientPeek',
        patientId: 'p-jan-1',
      });
      expect(routeForPatient('co u Jana Kowalskiego?', namesakes, 'p-jan-1')).toEqual({
        component: 'PatientPeek',
        patientId: 'p-jan-1',
      });
    });
  });

  // Test asystenta 17.11 (K1): jedno słowo z dłuższej nazwy nie wiąże rozmowy z pacjentem bez pytania.
  it('asks „Czy chodzi o…?” when only one word of a longer name was said', () => {
    expect(routeIntent('zestaw dla Jana na kolano', CONTEXT)).toEqual({
      component: 'Clarify',
      question: 'Czy chodzi o Jan Kowalski?',
      options: ['Tak, to Jan', 'Inny pacjent'],
      choices: [{ label: 'Tak, to Jan', patientId: 'p-jan' }, { label: 'Inny pacjent' }],
    });
    expect(routeForPatient('zestaw dla Jana na kolano', CONTEXT, 'p-jan')).toMatchObject({
      component: 'SetDraft',
      patientId: 'p-jan',
      setId: 's-knee',
    });
  });

  // Decyzja właściciela 18.11: jedno słowo zawsze kończy się pytaniem, chyba że rozmowa ma już tego pacjenta.
  it('confirms a bare first name also as the answer to „O kogo chodzi?”, the full name finishes the command', () => {
    expect(routeIntent('Jan', CONTEXT, 'Utwórz zestaw na kolano')).toMatchObject({
      component: 'Clarify',
      question: 'Czy chodzi o Jan Kowalski?',
    });
    expect(routeIntent('Jan Kowalski', CONTEXT, 'Utwórz zestaw na kolano')).toMatchObject({
      component: 'SetDraft',
      patientId: 'p-jan',
      setId: 's-knee',
    });
  });

  it('takes one word for a patient the conversation already has', () => {
    const known = new Set(['p-jan']);
    expect(routeIntent('zestaw dla Jana na kolano', CONTEXT, undefined, known)).toMatchObject({
      component: 'SetDraft',
      patientId: 'p-jan',
      setId: 's-knee',
    });
    expect(routeIntent('Jan', CONTEXT, 'Utwórz zestaw na kolano', known)).toMatchObject({
      component: 'SetDraft',
      patientId: 'p-jan',
    });
    expect(routeIntent('zestaw dla Jana na kolano', CONTEXT, undefined, new Set(['p-ewa-n']))).toMatchObject({
      component: 'Clarify',
    });
  });

  it('does not bind a message that starts with „Pacjent…” to a patient called „E2E Pacjent”', () => {
    const context: IntentContext = { patients: [{ id: 'p-e2e', name: 'E2E Pacjent' }], sets: CONTEXT.sets };
    const spec = routeIntent('Pacjent z rwą kulszową potrzebuje zestawu na kolano', context);
    expect(spec).toMatchObject({ component: 'SetDraft', setId: 's-knee' });
    expect(spec.component === 'SetDraft' && spec.patientId).toBeUndefined();
  });

  it('strips prohibition clauses from catalog search fallback and treats topic searches with „Pokaż ćwiczenia na …” as ExerciseResults (SPEC-075)', () => {
    const neckSearch = routeIntent('Pokaż ćwiczenia na szyję', CONTEXT);
    expect(neckSearch).toEqual({
      component: 'ExerciseResults',
      query: 'szyje',
      exerciseIds: [],
      patientId: undefined,
    });
    expect(routeIntent('Pokaż ćwiczenia', CONTEXT)).toEqual({ component: 'Navigate', route: 'exercises' });

    const copdFallback = routeIntent(
      'Pacjent POChP: ćwiczenia oddechowe w siadzie, zakaz Valsalvy, bez leżenia płasko, max 10 min',
      CONTEXT
    );
    expect(copdFallback.component).toBe('ExerciseResults');
    if (copdFallback.component === 'ExerciseResults') {
      expect(copdFallback.query).not.toContain('valsalvy');
      expect(copdFallback.query).not.toContain('lezenia');
      expect(copdFallback.query).not.toContain('plasko');
      expect(copdFallback.query).toContain('oddechowe');
    }
  });

  it('navigates locally to extended portal sections when explicitly asked', () => {
    expect(routeIntent('otwórz wizyty', CONTEXT)).toEqual({ component: 'Navigate', route: 'appointments' });
    expect(routeIntent('przejdź do finansów', CONTEXT)).toEqual({ component: 'Navigate', route: 'finances' });
    expect(routeIntent('otwórz kosz', CONTEXT)).toEqual({ component: 'Navigate', route: 'trash' });
  });
});
