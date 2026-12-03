import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SetDraftCard } from '../SetDraftCard';

const mockClientQuery = vi.hoisted(() => vi.fn());
const appendExchange = vi.hoisted(() => vi.fn());
const reportLiveDraft = vi.hoisted(() => vi.fn());
const restoreDraft = vi.hoisted(() => vi.fn());

const nordicCatalog = {
  id: 'ex-nordic',
  name: 'Nordic Curl',
  type: 'REPS',
  side: 'NONE',
  defaultSets: 1,
  defaultReps: 3,
  defaultExecutionTime: 5,
  defaultRestBetweenSets: 60,
  defaultRestBetweenReps: 0,
  preparationTime: 5,
  updatedAt: 't1',
};

const curlCatalog = {
  id: 'ex-curl',
  name: 'Uginanie nóg z gumą',
  type: 'REPS',
  side: 'NONE',
  defaultSets: 3,
  defaultReps: 10,
  defaultExecutionTime: 4,
  defaultRestBetweenSets: 60,
  defaultRestBetweenReps: 0,
  preparationTime: 5,
  updatedAt: 't1',
};

const patientAssignment = {
  id: 'pa-4',
  status: 'ACTIVE',
  exerciseOverrides: JSON.stringify({
    'map-nordic': { sets: 4, reps: 8, restSets: 60 },
  }),
  frequency: { timesPerWeek: 3, isFlexible: true },
  exerciseSet: {
    id: 'set-4-hamstring',
    name: '4. Tył uda – siła',
    exerciseMappings: [
      { id: 'map-curl', exerciseId: 'ex-curl', order: 1, sets: 4, reps: 12, restSets: 60, exercise: curlCatalog },
      { id: 'map-nordic', exerciseId: 'ex-nordic', order: 2, sets: 3, reps: 5, restSets: 60, exercise: nordicCatalog },
    ],
  },
};

const listItems = [curlCatalog, nordicCatalog];
const pickerResponse = {
  data: {
    availableExercisesPage: {
      items: listItems,
      totalCount: 2,
      page: 1,
      hasNextPage: false,
      counts: { all: 2, organization: 2, fiziyo: 0 },
    },
    exerciseTags: [],
  },
  loading: false,
  error: undefined,
  refetch: vi.fn(),
};
const assignmentsResponse = {
  data: { patientAssignments: [patientAssignment] },
  loading: false,
  error: undefined,
};

const apolloClient = { query: mockClientQuery };
vi.mock('@apollo/client/react', () => ({
  useQuery: (query: { definitions?: ReadonlyArray<{ name?: { value?: string } }> }) => {
    const queryName = query?.definitions?.[0]?.name?.value;
    if (queryName === 'GetPatientAssignmentsByUser') return assignmentsResponse;
    return pickerResponse;
  },
  useMutation: () => [vi.fn(), { loading: false }],
  useApolloClient: () => apolloClient,
}));
vi.mock('../useChatWrites', () => ({
  useSaveTemplateSet: () => ({ saveTemplateSet: vi.fn().mockResolvedValue(true), saving: false }),
}));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));
vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt?: string }) => <img src={src} alt={alt ?? ''} />,
}));
vi.mock('../../ChatSessionContext', () => ({
  useChatActions: () => ({
    organizationId: 'org-1',
    patients: [{ id: 'p-1', name: 'Przemysław Barański' }],
    organizationSets: [],
    setsReady: true,
    appendExchange,
    markChosen: vi.fn(),
    openCreateSet: vi.fn(),
    reportLiveDraft,
    restoreDraft,
  }),
  toWizardPatient: () => undefined,
}));

describe('SPEC-079: SetDraftCard edycja dawek w przypisanym planie pacjenta', () => {
  beforeEach(() => {
    mockClientQuery.mockReset();
    appendExchange.mockReset();
    mockClientQuery.mockImplementation(async ({ variables }: { variables?: { id?: string } }) => ({
      data: { exerciseById: { id: variables?.id ?? 'ex-curl', updatedAt: 't1', enrichmentData: {} } },
    }));
  });

  it('dziedziczy exerciseOverrides pacjenta, nakłada nowe doses, zachowuje nazwę planu i ukrywa ClarifyChips', async () => {
    render(
      <SetDraftCard
        spec={
          {
            component: 'SetDraft',
            patientId: 'p-1',
            baseSetId: 'set-4-hamstring',
            replacesAssignmentId: 'pa-4',
            exerciseIds: ['ex-curl', 'ex-nordic'],
            note: 'Tył uda – krótsze przerwy',
            doses: {
              'ex-curl': { sets: 2, restSets: 30 },
              'ex-nordic': { sets: 2, restSets: 30 },
            },
          } as never
        }
        testId="draft"
        messageId="m-dose"
        request="Skróć każde ćwiczenie do 4 min"
      />
    );

    await screen.findByTestId('draft-item-ex-nordic');

    // Nazwa zachowana z planu pacjenta (nawet spoza organizationSets) oraz status edycji obecnego planu.
    expect(screen.getByTestId('draft')).toHaveTextContent('4. Tył uda – siła');
    expect(screen.getByTestId('draft')).toHaveTextContent('Zmiana obecnego planu');
    expect(screen.getByTestId('draft')).toHaveTextContent('Zaktualizowane dawki');

    // Nordic Curl zachował 8 powtórzeń z exerciseOverrides pacjenta (nie spadł do 1×3) oraz przyjął 2 serie i przerwę 30 s.
    expect(screen.getByTestId('draft-item-ex-nordic')).toHaveTextContent('2 × 8 · 5 s powtórzenie · przerwa 30 s');
    expect(screen.getByTestId('draft-item-ex-curl')).toHaveTextContent('2 × 12 · 4 s powtórzenie · przerwa 30 s');

    // ClarifyChips „Doprecyzuj” nie pojawiają się przy modyfikacji istniejącego planu.
    expect(screen.queryByTestId('draft-clarify')).toBeNull();

    // Dalej: harmonogram przenosi replacesAssignmentId, sourceSetId i zaktualizowane items.
    await waitFor(() => expect(screen.getByTestId('draft-primary-btn')).not.toBeDisabled());
    fireEvent.click(screen.getByTestId('draft-primary-btn'));

    const scheduleSpec = appendExchange.mock.calls[0][1].spec;
    expect(scheduleSpec.component).toBe('Schedule');
    expect(screen.getByTestId('draft-preliminary-schedule').textContent).toContain('Wstępny harmonogram:');
    expect(scheduleSpec.draft.replacesAssignmentId).toBe('pa-4');
    expect(scheduleSpec.draft.sourceSetId).toBe('set-4-hamstring');
    expect(scheduleSpec.draft.items.find((item: { exerciseId: string }) => item.exerciseId === 'ex-nordic')).toMatchObject({
      sets: 2,
      reps: 8,
      restSets: 30,
    });
  });
});
