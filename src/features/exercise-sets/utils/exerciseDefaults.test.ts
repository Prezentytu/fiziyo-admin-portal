import { describe, expect, it } from 'vitest';

import { EMPTY_EXERCISE_PARAMS, getExerciseDefaultParams } from './exerciseDefaults';

describe('getExerciseDefaultParams', () => {
  it('nie podstawia notatki z katalogu jako uwagi fizjoterapeuty (S-01 R2.2)', () => {
    expect(getExerciseDefaultParams({ notes: 'Ogólna notatka z katalogu' }).notes).toBe('');
  });

  it('uzywa wartosci defaultX gdy sa dostepne', () => {
    const defaults = getExerciseDefaultParams({
      defaultSets: 5,
      defaultReps: 15,
      defaultDuration: 45,
      defaultRestBetweenSets: 30,
      defaultRestBetweenReps: 5,
      defaultExecutionTime: 20,
      side: 'Left',
    });

    expect(defaults).toMatchObject({
      sets: 5,
      reps: 15,
      duration: 45,
      restSets: 30,
      restReps: 5,
      executionTime: 20,
      exerciseSide: 'left',
    });
  });

  it('fallbackuje do wartosci legacy gdy brak defaultX', () => {
    const defaults = getExerciseDefaultParams({
      sets: 4,
      reps: 12,
      duration: 25,
      restSets: 40,
      restReps: 2,
      exerciseSide: 'right',
    });

    expect(defaults).toMatchObject({
      sets: 4,
      reps: 12,
      duration: 25,
      restSets: 40,
      restReps: 2,
      // Brak czasu w katalogu zostaje brakiem, a nie „Pacjent liczy sam” (T-0096).
      executionTime: undefined,
      exerciseSide: 'right',
    });
  });

  it('fallbackuje do wartosci pustych gdy brak danych', () => {
    const defaults = getExerciseDefaultParams({ enrichmentData: null });

    expect(defaults).toEqual(EMPTY_EXERCISE_PARAMS);
  });

  it('preferuje side nad exerciseSide', () => {
    const defaults = getExerciseDefaultParams({
      side: 'Alternating',
      exerciseSide: 'both',
    });

    expect(defaults.exerciseSide).toBe('alternating');
  });

  it('nie nadpisuje duration gdy defaultDuration jest ustawione na zero', () => {
    const defaults = getExerciseDefaultParams({
      defaultDuration: 0,
      duration: 30,
    });

    expect(defaults.duration).toBe(0);
  });
});

describe('getExerciseDefaultParams enrichment loading', () => {
  it('leaves enrichment unset when the exercise came from a picker list without enrichmentData', () => {
    expect(getExerciseDefaultParams({ defaultSets: 3 }).enrichment).toBeUndefined();
  });

  it('seeds enrichment when enrichmentData was loaded, even if empty', () => {
    expect(getExerciseDefaultParams({ enrichmentData: null }).enrichment).toEqual({ $schema: 'fiziyo-exercise-v3' });
  });
});
