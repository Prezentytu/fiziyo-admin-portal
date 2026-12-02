import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ExerciseParametersFields } from '../ExerciseParametersFields';
import { fieldHelpToText } from '@/utils/fieldHelp';

import { getTimerModeDescription } from '../timerModeCopy';

const BASE_VALUES = {
  sets: 1,
  reps: 5,
  executionTime: null as number | null,
  restSets: 0,
  restReps: 0,
  preparationTime: 0,
  duration: null,
  loadKg: null,
};

describe('ExerciseParametersFields timer badge', () => {
  it('pokazuje Timer wyłączony, gdy czas powtórzenia jest pusty', () => {
    render(
      <ExerciseParametersFields exerciseType="draft" surface="template" values={BASE_VALUES} onChange={vi.fn()} />
    );

    expect(screen.getByTestId('exercise-param-mode-indicator')).toHaveTextContent('Timer wyłączony');
    expect(screen.queryByText(/BEZ TIMERA/i)).not.toBeInTheDocument();
  });

  it('pokazuje Timer w aplikacji, gdy czas powtórzenia > 0', () => {
    render(
      <ExerciseParametersFields exerciseType="draft"
        surface="template"
        values={{ ...BASE_VALUES, executionTime: 8 }}
        onChange={vi.fn()}
      />
    );

    expect(screen.getByTestId('exercise-param-mode-indicator')).toHaveTextContent('Timer w aplikacji');
    expect(screen.getByTestId('exercise-param-mode-indicator')).toHaveAttribute(
      'aria-label',
      fieldHelpToText(getTimerModeDescription('timed'))
    );
  });

  describe('ćwiczenie na powtórzenia (T-0096)', () => {
    it('przy pustym czasie pokazuje „Czas nie ustawiony” i dwa świadome wybory', () => {
      const onChange = vi.fn();
      render(<ExerciseParametersFields exerciseType="reps" surface="mapping" values={BASE_VALUES} onChange={onChange} />);

      expect(screen.getByTestId('exercise-param-mode-indicator')).toHaveTextContent('Czas nie ustawiony');
      fireEvent.click(screen.getByTestId('exercise-param-rep-time-set-default'));
      expect(onChange).toHaveBeenLastCalledWith({ executionTime: 3 });
      fireEvent.click(screen.getByTestId('exercise-param-rep-time-manual'));
      expect(onChange).toHaveBeenLastCalledWith({ executionTime: 0 });
    });

    it('jawne 0 to „Pacjent liczy sam”, bez ostrzeżenia', () => {
      render(
        <ExerciseParametersFields
          exerciseType="reps"
          surface="mapping"
          values={{ ...BASE_VALUES, executionTime: 0 }}
          onChange={vi.fn()}
        />
      );

      expect(screen.getByTestId('exercise-param-mode-indicator')).toHaveTextContent('Pacjent liczy sam');
      expect(screen.queryByTestId('exercise-param-rep-time-unset')).not.toBeInTheDocument();
    });

    it('puste pole pozycji z czasem w katalogu nie ostrzega', () => {
      render(
        <ExerciseParametersFields
          exerciseType="reps"
          surface="mapping"
          values={BASE_VALUES}
          inheritedValues={{ executionTime: 4 }}
          onChange={vi.fn()}
        />
      );

      expect(screen.getByTestId('exercise-param-mode-indicator')).toHaveTextContent('Timer w aplikacji');
      expect(screen.queryByTestId('exercise-param-rep-time-unset')).not.toBeInTheDocument();
    });
  });
});
