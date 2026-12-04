import { describe, expect, it } from 'vitest';

import type { BuilderExercise, ExerciseParams } from '@/components/shared/ExerciseSetBuilder';

import { appendCreatedExercise, exerciseNameFromSearch } from './appendCreatedExercise';

const created: BuilderExercise = { id: 'ex-new', name: 'Mostek biodrowy', defaultSets: 3, defaultReps: 12 };

describe('appendCreatedExercise', () => {
  it('dodaje nowe ćwiczenie na koniec zestawu z parametrami z katalogu', () => {
    const existingParams = new Map<string, ExerciseParams>([['i-1', { sets: 2, reps: 10 } as ExerciseParams]]);

    const result = appendCreatedExercise([{ instanceId: 'i-1', exerciseId: 'ex-1' }], existingParams, created, 'i-new');

    expect(result.added).toBe(true);
    expect(result.instances).toEqual([
      { instanceId: 'i-1', exerciseId: 'ex-1' },
      { instanceId: 'i-new', exerciseId: 'ex-new' },
    ]);
    expect(result.params.get('i-new')).toMatchObject({ sets: 3, reps: 12 });
    expect(result.params.get('i-1')).toBe(existingParams.get('i-1'));
  });

  it('nie dubluje ćwiczenia, które już jest w zestawie (np. wybrane podobne z katalogu)', () => {
    const instances = [{ instanceId: 'i-1', exerciseId: 'ex-new' }];

    const result = appendCreatedExercise(instances, new Map(), created, 'i-new');

    expect(result.added).toBe(false);
    expect(result.instances).toEqual(instances);
    expect(result.params.has('i-new')).toBe(false);
  });
});

describe('exerciseNameFromSearch', () => {
  it('podaje frazę z wyszukiwarki jako nazwę, bez spacji na brzegach', () => {
    expect(exerciseNameFromSearch('  mostek z gumą ')).toBe('mostek z gumą');
  });

  it('pomija frazę krótszą niż 3 znaki', () => {
    expect(exerciseNameFromSearch('mo')).toBe('');
    expect(exerciseNameFromSearch(undefined)).toBe('');
  });
});
