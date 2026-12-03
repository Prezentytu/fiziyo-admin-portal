import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ExerciseProgressData } from '@/lib/therapyStatus';

import { ExerciseExecutionLog } from './ExerciseExecutionLog';

const progress = [
  {
    id: 'e-new',
    status: 'completed',
    completedAt: '2026-12-03T10:02:00.000Z',
    patientNotes: 'Nie było tak źle ale mocno czuć rozciąganie',
    exercise: { name: 'Chodzenie na palcach' },
  },
  {
    id: 'e-old',
    status: 'completed',
    completedAt: '2026-12-02T14:40:00.000Z',
    patientNotes: 'wczorajszy komentarz',
    exercise: { name: 'Ściskanie piłki' },
  },
] as unknown as ExerciseProgressData[];

afterEach(() => window.history.replaceState(null, '', '/'));

describe('ExerciseExecutionLog: wejście z dzwonka', () => {
  it('przewija do sekcji i podświetla tylko komentarz po ostatnim przejrzeniu', () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    window.history.replaceState(null, '', '/patients/p-1?od=2026-12-03T09%3A00%3A00.000Z#ostatnie-wykonania');

    render(<ExerciseExecutionLog progress={progress} />);

    const highlighted = screen.getAllByTestId('patient-execution-new-signal');
    expect(highlighted).toHaveLength(1);
    expect(highlighted[0]).toHaveTextContent('Chodzenie na palcach');
    expect(scroll).toHaveBeenCalledTimes(1);
  });

  it('bez kotwicy z dzwonka niczego nie podświetla', () => {
    window.history.replaceState(null, '', '/patients/p-1');
    render(<ExerciseExecutionLog progress={progress} />);
    expect(screen.queryByTestId('patient-execution-new-signal')).toBeNull();
  });
});
