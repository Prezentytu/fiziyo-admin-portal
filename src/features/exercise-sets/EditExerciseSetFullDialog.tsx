'use client';

import * as React from 'react';
import { useState, useMemo, useCallback, useEffect } from 'react';
import { useQuery, useMutation, useApolloClient } from '@apollo/client/react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';

import * as VisuallyHidden from '@radix-ui/react-visually-hidden';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import {
  ExerciseSetBuilder,
  type ExerciseInstance,
  type ExerciseParams,
  type BuilderExercise,
  type ExerciseTag,
} from '@/components/shared/ExerciseSetBuilder';
import {
  ExercisePreviewDialog,
  fromBuilderExercise,
  type ExerciseExecutionCardData,
} from '@/components/shared/exercise';

import {
  GET_EXERCISE_SET_WITH_ASSIGNMENTS_QUERY,
  GET_ORGANIZATION_EXERCISE_USAGE_QUERY,
} from '@/graphql/queries/exerciseSets.queries';
import { GET_EXERCISE_TAGS_BY_ORGANIZATION_QUERY } from '@/graphql/queries/exerciseTags.queries';
import { GET_TAG_CATEGORIES_BY_ORGANIZATION_QUERY } from '@/graphql/queries/tagCategories.queries';
import {
  UPDATE_EXERCISE_SET_MUTATION,
  UPDATE_EXERCISE_SET_FREQUENCY_MUTATION,
  UPDATE_EXERCISE_IN_SET_MUTATION,
  REMOVE_EXERCISE_FROM_SET_MUTATION,
  ADD_EXERCISE_TO_EXERCISE_SET_MUTATION,
} from '@/graphql/mutations/exercises.mutations';
import { createTagsMap } from '@/utils/tagUtils';
import { useExercisePickerLibrary } from '@/hooks/useExercisePickerLibrary';
import { countExerciseUsage, toBuilderExercises } from '@/features/exercise-sets/utils/builderExercises';
import { useCreateExerciseInSet } from '@/features/exercise-sets/hooks/useCreateExerciseInSet';
import { ExerciseDialog } from '@/features/exercises/ExerciseDialog';
import type {
  ExerciseTagsResponse,
  TagCategoriesResponse,
  OrganizationExerciseSetsResponse,
} from '@/types/apollo';
import {
  computeExerciseSetDiff,
  hasExerciseSetChanges,
  pickMappingOverrideScalars,
  type InitialMapping,
} from '@/features/exercise-sets/utils/exerciseSetDiff';
import { aiService } from '@/services/aiService';
import { buildExerciseLoadMutationVars } from '@/utils/exerciseLoadMutation';
import { seedBuilderParamsFromMapping } from '@/features/assignment/utils/seedBuilderParamsFromMapping';
import { buildMappingOverridesFromParams } from '@/features/exercise-sets/utils/buildMappingOverridesFromParams';
import type { ExerciseMapping as AssignmentExerciseMapping, Frequency } from '@/features/assignment/types';
import {
  buildAssignmentFrequencyPayload,
  isEmptySpecificDaysFrequency,
  isSameFrequency,
  normalizeFrequencySeed,
  type FrequencyInput,
} from '@/features/assignment/utils/scheduleFrequencyUtils';
import { SetScheduleField } from '@/features/exercise-sets/components/SetScheduleField';
import { isTemplateSet } from '@/features/exercise-sets/utils/setKind';

type PickerExerciseRecord = Record<string, unknown> & { id: string; name: string; updatedAt?: string | null };

interface SetSnapshot {
  id: string;
  name: string;
  description?: string | null;
  kind?: string | null;
  isTemplate?: boolean | null;
  frequency?: FrequencyInput | null;
  exerciseMappings?: Array<{
    id: string;
    exerciseId: string;
    order?: number;
    sets?: number;
    reps?: number;
    duration?: number;
    restSets?: number;
    restReps?: number;
    preparationTime?: number;
    executionTime?: number;
    notes?: string;
    customName?: string;
    customDescription?: string;
    tempo?: string;
    loadType?: string;
    loadValue?: number;
    loadUnit?: string;
    loadText?: string;
    load?: {
      loadWeightKg?: number | null;
      loadSource?: string | null;
      type?: string;
      value?: number;
      unit?: string;
      text?: string;
    } | null;
  }>;
}

interface EditExerciseSetFullDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exerciseSetId: string;
  organizationId: string;
  set: SetSnapshot | null;
  onSuccess?: () => void;
}

export function EditExerciseSetFullDialog({
  open,
  onOpenChange,
  exerciseSetId,
  organizationId,
  set,
  onSuccess,
}: Readonly<EditExerciseSetFullDialogProps>) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [frequency, setFrequency] = useState<Frequency>(() => normalizeFrequencySeed(null));
  const [selectedInstances, setSelectedInstances] = useState<ExerciseInstance[]>([]);
  const [exerciseParams, setExerciseParams] = useState<Map<string, ExerciseParams>>(new Map());
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);
  const [previewExercise, setPreviewExercise] = useState<ExerciseExecutionCardData | null>(null);
  const [isGeneratingSetMeta, setIsGeneratingSetMeta] = useState(false);
  const initialMappingsRef = React.useRef<InitialMapping[]>([]);
  const initialNameRef = React.useRef('');
  const initialDescriptionRef = React.useRef('');
  const initialFrequencyRef = React.useRef<Frequency>(normalizeFrequencySeed(null));
  const initializedRef = React.useRef(false);

  const diff = useMemo(
    () =>
      computeExerciseSetDiff({
        initialMappings: initialMappingsRef.current,
        selectedInstances,
        exerciseParams,
      }),
    [selectedInstances, exerciseParams]
  );

  // Harmonogram planu pacjenta żyje w PatientAssignment.frequency, więc edytujemy tylko szablon.
  const canEditFrequency = set ? isTemplateSet(set) : false;
  const frequencyChanged = canEditFrequency && !isSameFrequency(frequency, initialFrequencyRef.current);
  const hasChanges =
    frequencyChanged ||
    hasExerciseSetChanges({
      name,
      description,
      initialName: initialNameRef.current,
      initialDescription: initialDescriptionRef.current,
      diff,
    });

  const handleCloseAttempt = useCallback(() => {
    if (hasChanges) {
      setShowCloseConfirm(true);
    } else {
      onOpenChange(false);
    }
  }, [hasChanges, onOpenChange]);

  const handleConfirmClose = useCallback(() => {
    setShowCloseConfirm(false);
    onOpenChange(false);
  }, [onOpenChange]);

  useEffect(() => {
    if (!open) {
      initializedRef.current = false;
      return;
    }
    setShowCloseConfirm(false);
    setPreviewExercise(null);
    if (!set) return;

    const mappings = set.exerciseMappings ?? [];
    initialMappingsRef.current = mappings.map((m) => ({
      id: m.id,
      exerciseId: m.exerciseId,
      order: m.order,
      sets: m.sets,
      reps: m.reps,
      duration: m.duration,
      restSets: m.restSets,
      restReps: m.restReps,
      preparationTime: m.preparationTime,
      executionTime: m.executionTime,
      notes: m.notes,
      customName: m.customName,
      customDescription: m.customDescription,
      tempo: m.tempo,
      loadType: m.loadType,
      loadValue: m.loadValue,
      loadUnit: m.loadUnit,
      loadText: m.loadText,
      loadWeightKg: m.load?.loadWeightKg ?? m.loadValue ?? undefined,
      loadSource: m.load?.loadSource ?? undefined,
      // Same seed as the builder below, so a change of only side/ROM/opór/sprzęt shows up in the diff.
      ...pickMappingOverrideScalars(seedBuilderParamsFromMapping(m as AssignmentExerciseMapping)),
    }));
    initialNameRef.current = set.name ?? '';
    initialDescriptionRef.current = set.description ?? '';
    initialFrequencyRef.current = normalizeFrequencySeed(set.frequency);
    setFrequency(initialFrequencyRef.current);

    setName(set.name ?? '');
    setDescription(set.description ?? '');
    const initialInstances: ExerciseInstance[] = mappings.map((mapping, index) => ({
      instanceId: `existing-${mapping.id}-${index}`,
      exerciseId: mapping.exerciseId,
    }));
    const initialParams = new Map<string, ExerciseParams>();
    initialInstances.forEach((instance, index) => {
      const mapping = mappings[index] as AssignmentExerciseMapping;
      initialParams.set(instance.instanceId, {
        ...seedBuilderParamsFromMapping(mapping),
        loadType: mapping.loadType ?? '',
        loadValue: mapping.loadValue ?? undefined,
        loadUnit: mapping.loadUnit ?? 'kg',
        loadText: mapping.loadText ?? '',
        loadWeightKg: mapping.load?.loadWeightKg ?? mapping.loadValue ?? undefined,
        loadSource: mapping.load?.loadSource ?? undefined,
      });
    });
    setSelectedInstances(initialInstances);
    setExerciseParams(initialParams);
    initializedRef.current = true;
  }, [open, set]);

  const selectedExerciseIds = useMemo(
    () => selectedInstances.map((instance) => instance.exerciseId),
    [selectedInstances]
  );
  // Mappings already carry each exercise's full enrichment; deltas on save are computed against it.
  const knownEnrichment = useMemo(
    () =>
      (set?.exerciseMappings ?? []).map((mapping) => ({
        id: mapping.exerciseId,
        enrichmentData: (mapping as AssignmentExerciseMapping).exercise?.enrichmentData,
      })),
    [set]
  );

  const { data: tagsData } = useQuery(GET_EXERCISE_TAGS_BY_ORGANIZATION_QUERY, {
    variables: { organizationId },
    skip: !organizationId || !open,
  });

  const { data: categoriesData } = useQuery(GET_TAG_CATEGORIES_BY_ORGANIZATION_QUERY, {
    variables: { organizationId },
    skip: !organizationId || !open,
  });

  const { data: exerciseUsageData } = useQuery<OrganizationExerciseSetsResponse>(GET_ORGANIZATION_EXERCISE_USAGE_QUERY, {
    variables: { organizationId },
    skip: !organizationId || !open,
  });

  const exercisePopularity = useMemo(
    () => countExerciseUsage(exerciseUsageData?.exerciseSets ?? []),
    [exerciseUsageData]
  );
  const {
    exercises: pickerExercises,
    library,
    loadExercise,
    detailsPending,
    ensureDetailsReady,
  } = useExercisePickerLibrary<PickerExerciseRecord>({
    organizationId,
    skip: !open,
    detailExerciseIds: selectedExerciseIds,
    knownEnrichment,
    popularity: exercisePopularity,
  });

  const tags = useMemo(() => (tagsData as ExerciseTagsResponse)?.exerciseTags || [], [tagsData]);
  const categories = useMemo(
    () => (categoriesData as TagCategoriesResponse)?.tagsByOrganizationId || [],
    [categoriesData]
  );
  const tagsMap = useMemo(() => createTagsMap(tags, categories), [tags, categories]);

  const availableExercises: BuilderExercise[] = useMemo(
    () => toBuilderExercises(pickerExercises, tagsMap),
    [pickerExercises, tagsMap]
  );


  const toBuilderExercise = useCallback(
    (record: PickerExerciseRecord) => toBuilderExercises([record], tagsMap)[0],
    [tagsMap]
  );
  const createExercise = useCreateExerciseInSet({
    loadExercise,
    toBuilderExercise,
    selectedInstances,
    exerciseParams,
    onSelectedInstancesChange: setSelectedInstances,
    onExerciseParamsChange: setExerciseParams,
  });

  const builderTags: ExerciseTag[] = useMemo(
    () => tags.map((tag) => ({ id: tag.id, name: tag.name, color: tag.color })),
    [tags]
  );

  const [updateSet, { loading: updatingSet }] = useMutation(UPDATE_EXERCISE_SET_MUTATION);
  const [updateSetFrequency, { loading: updatingFrequency }] = useMutation(UPDATE_EXERCISE_SET_FREQUENCY_MUTATION);
  const [updateExerciseInSet, { loading: updatingExercise }] = useMutation(UPDATE_EXERCISE_IN_SET_MUTATION);
  const [removeExerciseFromSet] = useMutation(REMOVE_EXERCISE_FROM_SET_MUTATION);
  const [addExerciseToSet] = useMutation(ADD_EXERCISE_TO_EXERCISE_SET_MUTATION);

  const saving = updatingSet || updatingFrequency || updatingExercise;

  const handleGenerateAISetMeta = useCallback(async () => {
    if (isGeneratingSetMeta) {
      return;
    }

    const exerciseNames = selectedInstances
      .map((instance) => availableExercises.find((exercise) => exercise.id === instance.exerciseId)?.name)
      .filter((exerciseName): exerciseName is string => Boolean(exerciseName?.trim()));

    if (exerciseNames.length === 0) {
      toast.error('Dodaj przynajmniej jedno ćwiczenie, aby AI mogło wygenerować nazwę i opis');
      return;
    }

    const promptParts = [
      'Wygeneruj profesjonalną nazwę oraz krótki opis zestawu fizjoterapeutycznego.',
      'Opis ma być konkretny, maksymalnie 2 zdania, po polsku.',
      `Ćwiczenia: ${exerciseNames.join(', ')}.`,
      name.trim() ? `Obecna nazwa: ${name.trim()}.` : '',
      description.trim() ? `Obecny opis: ${description.trim()}.` : '',
    ].filter((part) => part.length > 0);
    const prompt = promptParts.join(' ');

    try {
      setIsGeneratingSetMeta(true);

      const generatedSet = await aiService.generateExerciseSet(prompt, undefined, exerciseNames);

      const generatedName = generatedSet?.setName?.trim();
      const generatedDescription = generatedSet?.setDescription?.trim();

      if (generatedName) {
        setName(generatedName);
      }

      if (generatedDescription) {
        setDescription(generatedDescription);
      }

      if (generatedName || generatedDescription) {
        toast.success('Wygenerowano nazwę i opis zestawu');
        return;
      }

      const nameSuggestion = await aiService.suggestSetName(name, exerciseNames);
      const suggestedName = nameSuggestion?.suggestedName?.trim();

      if (suggestedName) {
        setName(suggestedName);
        toast.success('Wygenerowano nazwę zestawu');
        return;
      }

      toast.error('AI nie zwróciło propozycji nazwy ani opisu');
    } catch (error) {
      console.error('Błąd generowania nazwy i opisu zestawu:', error);
      toast.error('Nie udało się wygenerować nazwy i opisu');
    } finally {
      setIsGeneratingSetMeta(false);
    }
  }, [availableExercises, description, isGeneratingSetMeta, name, selectedInstances]);

  const apolloClient = useApolloClient();

  const handleSave = useCallback(async () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      toast.error('Podaj nazwę zestawu');
      return;
    }
    if (!ensureDetailsReady()) return;
    if (canEditFrequency && isEmptySpecificDaysFrequency(frequency)) {
      toast.error('Wybierz co najmniej jeden dzień harmonogramu');
      return;
    }

    const saveDiff = computeExerciseSetDiff({
      initialMappings: initialMappingsRef.current,
      selectedInstances,
      exerciseParams,
    });

    const exerciseLookup = new Map(availableExercises.map((e) => [e.id, e]));

    try {
      const descriptionChanged = (description ?? '') !== initialDescriptionRef.current;
      if (trimmedName !== initialNameRef.current || descriptionChanged) {
        await updateSet({
          variables: {
            exerciseSetId,
            name: trimmedName,
            description: (description ?? '').trim() || null,
          },
        });
      }

      if (canEditFrequency && !isSameFrequency(frequency, initialFrequencyRef.current)) {
        await updateSetFrequency({
          variables: { exerciseSetId, frequency: buildAssignmentFrequencyPayload(frequency) },
        });
      }

      for (const item of saveDiff.toRemove) {
        await removeExerciseFromSet({
          variables: { exerciseId: item.exerciseId, exerciseSetId },
        });
      }

      for (const item of saveDiff.toUpdate) {
        const params = item.params;
        const exercise = exerciseLookup.get(item.exerciseId);
        const overridesJson = buildMappingOverridesFromParams(exercise, params);
        await updateExerciseInSet({
          variables: {
            exerciseId: item.exerciseId,
            exerciseSetId,
            order: item.order,
            sets: params.sets ?? exercise?.defaultSets ?? 3,
            reps: params.reps ?? exercise?.defaultReps ?? 10,
            duration: params.duration ?? exercise?.defaultDuration ?? null,
            restSets: params.restSets ?? exercise?.defaultRestBetweenSets ?? null,
            restReps: params.restReps ?? null,
            preparationTime: params.preparationTime ?? null,
            executionTime: params.executionTime ?? null,
            notes: params.notes ?? null,
            customName: params.customName ?? null,
            customDescription: params.customDescription ?? null,
            tempo: params.tempo ?? null,
            ...buildExerciseLoadMutationVars(params.loadWeightKg ?? params.loadValue),
            overridesJson: overridesJson ?? '',
          },
        });
      }

      for (const item of saveDiff.toAdd) {
        const params = item.params;
        const exercise = exerciseLookup.get(item.exerciseId);
        const overridesJson = buildMappingOverridesFromParams(exercise, params);
        await addExerciseToSet({
          variables: {
            exerciseId: item.exerciseId,
            exerciseSetId,
            order: item.order,
            sets: params.sets ?? exercise?.defaultSets ?? 3,
            reps: params.reps ?? exercise?.defaultReps ?? 10,
            duration: params.duration ?? exercise?.defaultDuration ?? null,
            restSets: params.restSets ?? exercise?.defaultRestBetweenSets ?? null,
            restReps: params.restReps ?? null,
            preparationTime: params.preparationTime ?? null,
            executionTime: params.executionTime ?? null,
            notes: params.notes ?? null,
            customName: params.customName ?? null,
            customDescription: params.customDescription ?? null,
            tempo: params.tempo ?? null,
            ...buildExerciseLoadMutationVars(params.loadWeightKg ?? params.loadValue),
            overridesJson: overridesJson ?? '',
          },
        });
      }

      toast.success('Zestaw został zapisany');
      onOpenChange(false);
      onSuccess?.();
    } catch (error) {
      console.error('Błąd podczas zapisywania zestawu:', error);
      toast.error('Nie udało się zapisać zestawu');
    } finally {
      // One refetch after all mutations instead of one per mutation.
      void apolloClient
        .query({ query: GET_EXERCISE_SET_WITH_ASSIGNMENTS_QUERY, variables: { exerciseSetId }, fetchPolicy: 'network-only' })
        .catch((refetchError) => console.error('Błąd odświeżania zestawu:', refetchError));
    }
  }, [
    apolloClient,
    name,
    description,
    frequency,
    canEditFrequency,
    selectedInstances,
    exerciseParams,
    availableExercises,
    exerciseSetId,
    updateSet,
    updateSetFrequency,
    updateExerciseInSet,
    removeExerciseFromSet,
    addExerciseToSet,
    onOpenChange,
    onSuccess,
    ensureDetailsReady,
  ]);

  const handlePreviewExercise = useCallback((exercise: BuilderExercise, params?: ExerciseParams) => {
    setPreviewExercise(fromBuilderExercise(exercise, params ?? {}));
  }, []);

  const canSave = name.trim().length > 0;

  return (
    <>
      <Dialog open={open} onOpenChange={() => handleCloseAttempt()}>
        <DialogContent
          className="max-w-7xl w-[98vw] max-h-[95vh] h-[90vh] md:h-[85vh] flex flex-col p-0 gap-0 overflow-hidden"
          onInteractOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => {
            e.preventDefault();
            handleCloseAttempt();
          }}
          data-testid="set-edit-full-dialog"
        >
          <VisuallyHidden.Root>
            <DialogTitle>Edytuj zestaw</DialogTitle>
            <DialogDescription>
              Zmień nazwę, harmonogram oraz listę i parametry ćwiczeń. Możesz dodawać, usuwać i zmieniać kolejność.
            </DialogDescription>
          </VisuallyHidden.Root>
          <div className="px-4 py-3 border-b border-border shrink-0 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-foreground">Edytuj zestaw</h2>
              <p className="text-sm text-muted-foreground mt-0.5">
                Zmień nazwę, harmonogram oraz listę i parametry ćwiczeń. Możesz dodawać, usuwać i zmieniać kolejność.
              </p>
            </div>
            {canEditFrequency && (
              <SetScheduleField value={frequency} onChange={setFrequency} testIdPrefix="set-edit-full-frequency" />
            )}
          </div>

          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <ExerciseSetBuilder
              name={name}
              onNameChange={setName}
              namePlaceholder="Nazwa zestawu"
              description={description}
              onDescriptionChange={setDescription}
              descriptionPlaceholder="Opis zestawu (opcjonalnie)"
              selectedInstances={selectedInstances}
              onSelectedInstancesChange={setSelectedInstances}
              exerciseParams={exerciseParams}
              onExerciseParamsChange={setExerciseParams}
              availableExercises={availableExercises}
              library={library}
              tags={builderTags}
              showAI
              onAIClick={handleGenerateAISetMeta}
              aiButtonLabel="Wygeneruj nazwę i opis AI"
              isAIGenerating={isGeneratingSetMeta}
              onPreviewExercise={handlePreviewExercise}
              testIdPrefix="set-edit-full"
              onCreateExercise={createExercise.openCreateExercise}
              isCreatingExercise={createExercise.isCreatingExercise}
              createExerciseDescription="Dodaj ćwiczenie i od razu wstaw je do zestawu"
              createExerciseTestId="set-edit-full-create-exercise-btn"
            />
          </div>

          <div className="px-4 py-3 border-t border-border shrink-0 flex items-center justify-between gap-4">
            <Button
              variant="ghost"
              onClick={handleCloseAttempt}
              className="text-muted-foreground hover:text-foreground"
              data-testid="set-edit-full-cancel-btn"
            >
              Anuluj
            </Button>
            <Button
              onClick={handleSave}
              disabled={saving || !canSave || detailsPending}
              className="min-w-[160px]"
              data-testid="set-edit-full-submit-btn"
            >
              {saving || detailsPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Zapisz zmiany
            </Button>
          </div>
        </DialogContent>

        <ExerciseDialog {...createExercise.dialogProps} organizationId={organizationId} />
      </Dialog>

      <ConfirmDialog
        open={showCloseConfirm}
        onOpenChange={setShowCloseConfirm}
        title="Porzucić zmiany?"
        description="Masz niezapisane zmiany. Czy na pewno chcesz zamknąć bez zapisywania?"
        confirmText="Tak, zamknij"
        cancelText="Kontynuuj edycję"
        variant="destructive"
        onConfirm={handleConfirmClose}
      />

      <ExercisePreviewDialog
        open={previewExercise !== null}
        exercise={previewExercise}
        onOpenChange={(isOpen) => {
          if (!isOpen) setPreviewExercise(null);
        }}
        testIdPrefix="set-edit-full-preview"
      />
    </>
  );
}
