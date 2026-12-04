import type { BuilderExercise, ExerciseInstance, ExerciseParams } from '@/components/shared/ExerciseSetBuilder';

import { getExerciseDefaultParams } from './exerciseDefaults';

const MIN_NAME_FROM_SEARCH_LENGTH = 3;

/** Search phrase worth starting a new exercise's name with; empty for a too short phrase. */
export function exerciseNameFromSearch(searchQuery: string | undefined): string {
  const phrase = searchQuery?.trim() ?? '';
  return phrase.length >= MIN_NAME_FROM_SEARCH_LENGTH ? phrase : '';
}

export interface AppendCreatedExerciseResult {
  added: boolean;
  instances: ExerciseInstance[];
  params: Map<string, ExerciseParams>;
}

/** Adds an exercise created from the set builder with its catalog defaults; an exercise already in the set stays single. */
export function appendCreatedExercise(
  instances: readonly ExerciseInstance[],
  params: ReadonlyMap<string, ExerciseParams>,
  exercise: BuilderExercise,
  instanceId: string
): AppendCreatedExerciseResult {
  if (instances.some((instance) => instance.exerciseId === exercise.id)) {
    return { added: false, instances: [...instances], params: new Map(params) };
  }

  const nextParams = new Map(params);
  nextParams.set(instanceId, getExerciseDefaultParams(exercise));
  return {
    added: true,
    instances: [...instances, { instanceId, exerciseId: exercise.id }],
    params: nextParams,
  };
}
