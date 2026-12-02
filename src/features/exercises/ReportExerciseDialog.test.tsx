import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ReportExerciseDialog } from './ReportExerciseDialog';
import type { Exercise } from './ExerciseCard';

/** Zgłoszenie istnieje dopiero po zapisie w logu uwag (backend); Discord to tylko powiadomienie po nim. */

const mocks = vi.hoisted(() => ({
  reportExercise: vi.fn(),
  notify: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@apollo/client/react', () => ({ useMutation: () => [mocks.reportExercise, { loading: false }] }));
vi.mock('@clerk/nextjs', () => ({ useUser: () => ({ user: { id: 'user-1', fullName: 'Jan Fizjo' } }) }));
vi.mock('@/services/exerciseReportService', () => ({ notifyExerciseReport: mocks.notify }));
vi.mock('sonner', () => ({ toast: mocks.toast }));
vi.mock('@/components/shared/FileUpload', () => ({ FileUpload: () => null }));

const EXERCISE = { id: 'ex-1', name: 'Mostek biodrowy', scope: 'GLOBAL', status: 'PUBLISHED' } as unknown as Exercise;

function renderDialog(onSubmitted = vi.fn()) {
  render(<ReportExerciseDialog open onOpenChange={vi.fn()} exercise={EXERCISE} onSubmitted={onSubmitted} />);
  return onSubmitted;
}

async function typeDescription() {
  fireEvent.change(screen.getByTestId('exercise-report-description-input'), {
    target: { value: 'Film pokazuje inne ćwiczenie' },
  });
  await waitFor(() => expect(screen.getByTestId('exercise-report-submit-btn')).toBeEnabled());
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('ReportExerciseDialog', () => {
  it('zapisuje zgłoszenie w backendzie, potem powiadamia zespół', async () => {
    mocks.reportExercise.mockResolvedValue({ data: {} });
    mocks.notify.mockResolvedValue(undefined);
    const onSubmitted = renderDialog();
    await typeDescription();

    fireEvent.click(screen.getByTestId('exercise-report-submit-btn'));

    await waitFor(() => expect(onSubmitted).toHaveBeenCalled());
    expect(mocks.reportExercise).toHaveBeenCalledWith({
      variables: expect.objectContaining({
        exerciseId: 'ex-1',
        reasonCategory: 'WRONG_DESCRIPTION',
        description: 'Film pokazuje inne ćwiczenie',
      }),
    });
    expect(mocks.notify).toHaveBeenCalledWith(expect.objectContaining({ exerciseId: 'ex-1' }));
    expect(mocks.reportExercise.mock.invocationCallOrder[0]).toBeLessThan(mocks.notify.mock.invocationCallOrder[0]);
  });

  it('gdy zapis padnie, nie powiadamia Discorda i pokazuje błąd', async () => {
    mocks.reportExercise.mockRejectedValue(new Error('Ćwiczenie z katalogu FiziYo jest niedostępne.'));
    const onSubmitted = renderDialog();
    await typeDescription();

    fireEvent.click(screen.getByTestId('exercise-report-submit-btn'));

    await waitFor(() =>
      expect(mocks.toast.error).toHaveBeenCalledWith('Ćwiczenie z katalogu FiziYo jest niedostępne.')
    );
    expect(mocks.notify).not.toHaveBeenCalled();
    expect(onSubmitted).not.toHaveBeenCalled();
  });

  it('dwa szybkie Cmd+Enter zapisują jedno zgłoszenie', async () => {
    let finish: (value: unknown) => void = () => undefined;
    mocks.reportExercise.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    mocks.notify.mockResolvedValue(undefined);
    renderDialog();
    await typeDescription();

    const input = screen.getByTestId('exercise-report-description-input');
    fireEvent.keyDown(input, { key: 'Enter', metaKey: true });
    fireEvent.keyDown(input, { key: 'Enter', metaKey: true });
    await waitFor(() => expect(mocks.reportExercise).toHaveBeenCalled());
    fireEvent.keyDown(input, { key: 'Enter', metaKey: true });
    finish({ data: {} });

    await waitFor(() => expect(mocks.notify).toHaveBeenCalled());
    expect(mocks.reportExercise).toHaveBeenCalledTimes(1);
  });
});
