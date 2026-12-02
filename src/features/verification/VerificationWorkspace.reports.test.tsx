import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { VerificationWorkspace } from './VerificationWorkspace';
import { GET_VERIFICATION_QUEUE_PAGE_QUERY } from '@/graphql/queries/adminExercises.queries';
import type { AdminExercise } from '@/graphql/types/adminExercise.types';

/**
 * Zgłoszone ćwiczenie jest zwykle już opublikowane, więc nie ma dla niego decyzji w weryfikacji.
 * Zespół zamyka zgłoszenie jawnie z banera; bez tego wpis REPORTED zostaje otwarty na zawsze.
 */

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('@/hooks/useRoleAccess', () => ({ useRoleAccess: () => ({ canManageOrganization: false }) }));
vi.mock('@/hooks/useSystemRole', () => ({ useSystemRole: () => ({ canReviewExercises: true }) }));
vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt?: string }) => <img src={src} alt={alt ?? ''} />,
}));
vi.mock('@clerk/nextjs', () => ({
  useUser: () => ({ user: { id: 'reviewer-1', fullName: 'Ola Weryfikator' } }),
}));

type Doc = { definitions?: Array<{ name?: { value?: string } }> };
const docName = (doc: Doc) => doc?.definitions?.[0]?.name?.value;

const apollo = vi.hoisted(() => ({
  mutationOptions: new Map<string | undefined, Record<string, unknown> | undefined>(),
  completeFixes: null as null | ((...args: unknown[]) => Promise<unknown>),
  thread: [] as unknown[],
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }));

const REPORT = {
  id: 'report-1',
  exerciseId: 'ex-1',
  kind: 'REPORTED',
  authorRole: 'REPORTER',
  authorName: 'Jan Fizjo',
  isMine: false,
  body: 'Film pokazuje inne ćwiczenie',
  contextKey: 'report',
  contextLabel: 'Zgłoszenie: Błędne media',
  reportReasonCategory: 'WRONG_MEDIA',
  replyToNoteId: null,
  createdAt: '2026-12-01T10:00:00Z',
  visibility: 'FIZIYO_ADMINS',
  isSentToAuthor: false,
  canChangeVisibility: false,
  changedFields: [],
  sentNoteCount: null,
};

vi.mock('@apollo/client/react', () => ({
  useMutation: (mutation: Doc, options?: Record<string, unknown>) => {
    const name = docName(mutation);
    apollo.mutationOptions.set(name, options);
    const fn =
      name === 'CompleteInternalExerciseFixes' && apollo.completeFixes
        ? apollo.completeFixes
        : vi.fn().mockResolvedValue({ data: {} });
    return [fn, { loading: false }];
  },
  useQuery: (query: Doc) => {
    const data = docName(query) === 'GetExerciseReviewNotes' ? { exerciseReviewNotes: apollo.thread } : undefined;
    return { data, loading: false, error: undefined, refetch: vi.fn() };
  },
}));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), toast) }));

const PUBLISHED = {
  id: 'ex-1',
  name: 'Mostek biodrowy',
  type: 'REPS',
  isActive: true,
  status: 'PUBLISHED',
  patientDescription: 'Połóż się na plecach, unieś biodra do linii z udami i powoli opuść je na matę.',
  defaultSets: 3,
  defaultReps: 10,
  images: ['https://cdn.test/photo-1.jpg'],
} as AdminExercise;

function renderWorkspace() {
  render(
    <VerificationWorkspace
      exercise={PUBLISHED}
      queuePosition={1}
      queueTotal={4}
      nextExerciseId={null}
      listUrl="/verification"
      buildDetailUrl={(exerciseId) => `/verification/${exerciseId}`}
      reloadImages={async () => PUBLISHED.images ?? []}
    />
  );
}

afterEach(() => {
  cleanup();
  apollo.mutationOptions.clear();
  apollo.completeFixes = null;
  apollo.thread = [];
  vi.clearAllMocks();
});

describe('VerificationWorkspace – zgłoszenia od fizjoterapeutów', () => {
  it('zamyka otwarte zgłoszenie opublikowanego ćwiczenia z banera', async () => {
    const completeFixes = vi.fn().mockResolvedValue({ data: {} });
    apollo.completeFixes = completeFixes;
    apollo.thread = [REPORT];
    renderWorkspace();

    fireEvent.click(screen.getByTestId('verification-report-resolve-btn'));

    await waitFor(() => expect(completeFixes).toHaveBeenCalledWith({ variables: { exerciseId: 'ex-1' } }));
    expect(toast.success).toHaveBeenCalledWith('Zgłoszenie zamknięte');
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('pokazuje błąd, gdy backend nie zamknął zgłoszenia', async () => {
    apollo.completeFixes = vi.fn().mockRejectedValue(new Error('To ćwiczenie nie czeka na poprawki wewnętrzne.'));
    apollo.thread = [REPORT];
    renderWorkspace();

    fireEvent.click(screen.getByTestId('verification-report-resolve-btn'));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('po zamknięciu odświeża log uwag i kolejkę „Zgłoszone”, żeby baner i karta zniknęły', () => {
    apollo.thread = [REPORT];
    renderWorkspace();

    const refetchQueries = apollo.mutationOptions.get('CompleteInternalExerciseFixes')?.refetchQueries as unknown[];
    expect(refetchQueries).toContain(GET_VERIFICATION_QUEUE_PAGE_QUERY);
    expect(refetchQueries).toEqual(
      expect.arrayContaining([expect.objectContaining({ query: expect.objectContaining({ kind: 'Document' }) })])
    );
    expect(
      refetchQueries.some(
        (entry) => docName((entry as { query?: Doc }).query ?? ({} as Doc)) === 'GetExerciseReviewNotes'
      )
    ).toBe(true);
  });

  it('bez otwartego zgłoszenia nie pokazuje banera', () => {
    apollo.thread = [REPORT, { ...REPORT, id: 'done-1', kind: 'INTERNAL_FIXES_DONE', createdAt: '2026-12-01T12:00:00Z' }];
    renderWorkspace();

    expect(screen.queryByTestId('verification-report-resolve-btn')).not.toBeInTheDocument();
  });
});
