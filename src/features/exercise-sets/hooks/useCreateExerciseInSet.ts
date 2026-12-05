'use client';

import { useCallback, useState } from 'react';
import { toast } from 'sonner';

import type { BuilderExercise, ExerciseInstance, ExerciseParams } from '@/components/shared/ExerciseSetBuilder';
import type { ExerciseDialogSuccessEvent } from '@/features/exercises/ExerciseDialog';

import { appendCreatedExercise, exerciseNameFromSearch } from '../utils/appendCreatedExercise';

interface UseCreateExerciseInSetOptions<T> {
  loadExercise: (exerciseId: string) => Promise<T | null>;
  toBuilderExercise: (record: T) => BuilderExercise | undefined;
  selectedInstances: readonly ExerciseInstance[];
  exerciseParams: ReadonlyMap<string, ExerciseParams>;
  onSelectedInstancesChange: (instances: ExerciseInstance[]) => void;
  onExerciseParamsChange: (params: Map<string, ExerciseParams>) => void;
}

/** Create-exercise action of the set builder: the search phrase seeds the name, the saved exercise joins the set. */
export function useCreateExerciseInSet<T>({
  loadExercise,
  toBuilderExercise,
  selectedInstances,
  exerciseParams,
  onSelectedInstancesChange,
  onExerciseParamsChange,
}: UseCreateExerciseInSetOptions<T>) {
  const [open, setOpen] = useState(false);
  const [initialName, setInitialName] = useState('');

  const openCreateExercise = useCallback((searchQuery?: string) => {
    setInitialName(exerciseNameFromSearch(searchQuery));
    setOpen(true);
  }, []);

  const handleSuccess = useCallback(
    async (event?: ExerciseDialogSuccessEvent) => {
      if (!event || (event.action !== 'created' && event.action !== 'existing')) return;

      const record = await loadExercise(event.exerciseId);
      const exercise = record ? toBuilderExercise(record) : undefined;
      if (!exercise) {
        toast.success('Ćwiczenie utworzone. Znajdziesz je w wyszukiwarce.');
        return;
      }

      const result = appendCreatedExercise(
        selectedInstances,
        exerciseParams,
        exercise,
        `${exercise.id}-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`
      );
      if (!result.added) {
        toast.success(`Ćwiczenie „${exercise.name}” jest już w zestawie`);
        return;
      }

      onSelectedInstancesChange(result.instances);
      onExerciseParamsChange(result.params);
      toast.success(`Dodano „${exercise.name}” do zestawu`);
    },
    [
      exerciseParams,
      loadExercise,
      onExerciseParamsChange,
      onSelectedInstancesChange,
      selectedInstances,
      toBuilderExercise,
    ]
  );

  return {
    openCreateExercise,
    isCreatingExercise: open,
    dialogProps: { open, onOpenChange: setOpen, initialName, onSuccess: handleSuccess },
  };
}
