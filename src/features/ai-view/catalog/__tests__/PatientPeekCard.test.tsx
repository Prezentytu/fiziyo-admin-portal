import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PatientPeekCard } from '../PatientPeekCard';

const mockState = vi.hoisted(() => ({
  assignments: [] as Array<Record<string, unknown>>,
  adherence: [] as Array<Record<string, unknown>>,
  patients: [] as Array<Record<string, unknown>>,
  sendMessage: vi.fn(),
  showPatient: vi.fn(),
  appendExchange: vi.fn(),
}));

vi.mock('@apollo/client/react', () => ({
  useQuery: () => ({
    data: {
      patientAssignments: mockState.assignments,
      patientWeeklyAdherence: mockState.adherence,
    },
    loading: false,
  }),
  useMutation: () => [vi.fn(), { loading: false }],
}));

vi.mock('../../ChatSessionContext', () => ({
  useChatActions: () => ({
    organizationId: 'org-1',
    therapistId: 'th-1',
    patients: mockState.patients,
    sendMessage: mockState.sendMessage,
    showPatient: mockState.showPatient,
    appendExchange: mockState.appendExchange,
  }),
  useChatBusy: () => false,
}));

describe('SPEC-076 (pkt 2 & 6): PatientPeekCard', () => {
  beforeEach(() => {
    mockState.assignments = [];
    mockState.adherence = [];
    mockState.sendMessage.mockReset();
    mockState.showPatient.mockReset();
    mockState.appendExchange.mockReset();
  });

  it('bez aktywnego planu ukrywa „Zmień plan”, pokazuje „Karta pacjenta” oraz „Panel pacjenta” z przyciskiem info (i)', () => {
    mockState.patients = [
      { id: 'p-1', name: 'Jan Kowalski', contextLabel: 'tendinopatia ścięgna Achillesa', lastActivity: null },
    ];

    render(<PatientPeekCard spec={{ component: 'PatientPeek', patientId: 'p-1' }} testId="peek" messageId="m1" />);

    expect(screen.queryByText('Zmień plan')).toBeNull();
    expect(screen.queryByTestId('peek-modify-plan-btn')).toBeNull();
    expect(screen.getByTestId('peek-open-link')).toHaveTextContent('Karta pacjenta');
    expect(screen.getByTestId('peek-primary-btn')).toHaveTextContent('Ułóż zestaw');
    expect(screen.getByTestId('peek-context-btn')).toHaveTextContent('Panel pacjenta');

    fireEvent.click(screen.getByTestId('peek-context-info-btn'));
    expect(screen.getByText(/Otwiera po prawej stronie szybki podgląd/)).toBeInTheDocument();
  });

  it('przy aktywnym planie i zgłoszeniu bólu pokazuje alert, „Dostosuj plan do zgłoszenia” oraz per-ćwiczenie „Zamień”', () => {
    mockState.patients = [
      {
        id: 'p-2',
        name: 'Marek Kowalczyk',
        contextLabel: 'kolano',
        attention: {
          tone: 'danger',
          reasons: ['PAIN'],
          maxPainNrs: 8,
          hasPatientSignal: true,
        },
      },
    ];
    mockState.assignments = [
      {
        id: 'assign-1',
        status: 'ACTIVE',
        exerciseSet: {
          id: 'set-1',
          name: 'Plan kolano',
          exerciseMappings: [
            {
              id: 'map-1',
              exerciseId: 'ex-1',
              order: 1,
              sets: 3,
              reps: 10,
              exercise: { id: 'ex-1', name: 'Przysiad głęboki', type: 'REPS', side: 'NONE' },
            },
          ],
        },
      },
    ];

    render(<PatientPeekCard spec={{ component: 'PatientPeek', patientId: 'p-2' }} testId="peek" messageId="m2" />);

    expect(screen.getByTestId('peek-modify-plan-btn')).toHaveTextContent('Modyfikuj plan');
    expect(screen.getByTestId('peek-signal-banner')).toHaveTextContent('Ból 8/10');

    fireEvent.click(screen.getByTestId('peek-adjust-signal-btn'));
    expect(mockState.sendMessage).toHaveBeenCalledWith(expect.stringContaining('Marek Kowalczyk'));
    expect(mockState.sendMessage).toHaveBeenCalledWith(expect.stringContaining('Ból 8/10'));

    fireEvent.click(screen.getByTestId('peek-plan-swap-ex-1-btn'));
    expect(mockState.sendMessage).toHaveBeenCalledWith(expect.stringContaining('Przysiad głęboki'));
  });

  // SPEC-079: pacjent z 8 przypisanymi planami pokazuje 3 domyślnie + przycisk rozwinięcia wszystkich 8.
  it('przy ponad 3 planach pozwala rozwinąć wszystkie przypisane zestawy pacjenta', () => {
    mockState.patients = [{ id: 'p-8', name: 'Przemysław Barański' }];
    mockState.assignments = Array.from({ length: 8 }, (_, idx) => ({
      id: `assign-${idx + 1}`,
      status: 'ACTIVE',
      assignedAt: `2026-11-${String(idx + 10).padStart(2, '0')}T10:00:00Z`,
      exerciseSet: {
        id: `set-${idx + 1}`,
        name: `${idx + 1}. Zestaw`,
        exerciseMappings: [
          {
            id: `map-${idx + 1}`,
            exerciseId: 'ex-1',
            order: 1,
            sets: 3,
            reps: 10,
            exercise: { id: 'ex-1', name: 'Mostek', type: 'REPS', side: 'NONE' },
          },
        ],
      },
    }));

    render(<PatientPeekCard spec={{ component: 'PatientPeek', patientId: 'p-8' }} testId="peek" messageId="m8" />);

    expect(screen.getByText('8. Zestaw')).toBeInTheDocument();
    expect(screen.queryByText('4. Zestaw')).toBeNull();
    const toggleBtn = screen.getByTestId('peek-plan-toggle-all-plans-btn');
    expect(toggleBtn).toHaveTextContent('Pokaż wszystkie plany (8)');

    fireEvent.click(toggleBtn);
    expect(screen.getByText('4. Zestaw')).toBeInTheDocument();
    expect(screen.getByText('1. Zestaw')).toBeInTheDocument();
    expect(toggleBtn).toHaveTextContent('Pokaż mniej');

    fireEvent.click(toggleBtn);
    expect(screen.queryByText('4. Zestaw')).toBeNull();
  });
});
