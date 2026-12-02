'use client';

import * as React from 'react';
import { useState, useCallback, useMemo } from 'react';
import { useMutation } from '@apollo/client/react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import {
  ExerciseExecutionCard,
  fromExerciseMapping,
  getMappingEditableCardFields,
} from '@/components/shared/exercise';
import type { ExerciseExecutionCardData } from '@/components/shared/exercise';
import { buildMappingOverridesJson } from '@/components/shared/exercise/mappingOverrides';
import { buildEnrichmentOverrideDelta } from '@/components/shared/exercise/enrichmentOverride';
import { resolveExerciseEquipmentText } from '@/components/shared/exercise/displayNormalizer';
import type { ExerciseLoad, ExerciseMapping as AssignmentExerciseMapping } from '@/features/assignment/types';
import { buildExerciseLoadMutationVars } from '@/utils/exerciseLoadMutation';

import { UPDATE_EXERCISE_IN_SET_MUTATION } from '@/graphql/mutations/exercises.mutations';
import { GET_EXERCISE_SET_WITH_ASSIGNMENTS_QUERY } from '@/graphql/queries/exerciseSets.queries';

interface ExerciseMapping {
  id: string;
  exerciseId: string;
  exerciseSetId?: string;
  order?: number;
  sets?: number;
  reps?: number;
  duration?: number;
  restSets?: number;
  restReps?: number;
  preparationTime?: number;
  executionTime?: number;
  tempo?: string;
  notes?: string;
  customName?: string;
  customDescription?: string;
  overridesJson?: string | null;
  loadType?: string;
  loadValue?: number;
  loadUnit?: string;
  loadText?: string;
  load?: ExerciseLoad | null;
  exercise?: {
    id: string;
    name: string;
    patientDescription?: string;
    clinicalDescription?: string;
    audioCue?: string;
    rangeOfMotion?: string;
    resistance?: string | null;
    equipment?: string | null;
    difficultyLevel?: string;
    side?: string;
    thumbnailUrl?: string;
    defaultSets?: number;
    defaultReps?: number;
    defaultDuration?: number;
    defaultExecutionTime?: number;
    defaultRestBetweenSets?: number;
    defaultRestBetweenReps?: number;
    preparationTime?: number;
    description?: string;
    type?: string;
    imageUrl?: string;
    images?: string[];
    exerciseSide?: string;
    defaultLoad?: ExerciseLoad | null;
    loadType?: string;
    loadValue?: number;
    loadUnit?: string;
    loadText?: string;
    enrichmentData?: import('@/graphql/types/exerciseEnrichment.types').ExerciseEnrichmentData | null;
  };
}

interface EditExerciseInSetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exerciseMapping: ExerciseMapping | null;
  exerciseSetId: string;
  onSuccess?: () => void;
}

export function EditExerciseInSetDialog({
  open,
  onOpenChange,
  exerciseMapping,
  exerciseSetId,
  onSuccess,
}: EditExerciseInSetDialogProps) {
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  const handleCloseAttempt = useCallback(() => {
    if (hasChanges) {
      setShowCloseConfirm(true);
    } else {
      onOpenChange(false);
    }
  }, [hasChanges, onOpenChange]);

  const handleConfirmClose = useCallback(() => {
    setShowCloseConfirm(false);
    setHasChanges(false);
    onOpenChange(false);
  }, [onOpenChange]);

  if (!open && hasChanges) {
    setHasChanges(false);
  }

  return (
    <Dialog open={open} onOpenChange={() => handleCloseAttempt()}>
      {open && exerciseMapping && (
        <EditExerciseInSetDialogContent
          exerciseMapping={exerciseMapping}
          exerciseSetId={exerciseSetId}
          onOpenChange={onOpenChange}
          onSuccess={onSuccess}
          onCloseAttempt={handleCloseAttempt}
          onHasChanges={setHasChanges}
        />
      )}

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
    </Dialog>
  );
}

interface EditExerciseInSetDialogContentProps {
  exerciseMapping: ExerciseMapping;
  exerciseSetId: string;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
  onCloseAttempt: () => void;
  onHasChanges: (hasChanges: boolean) => void;
}

function EditExerciseInSetDialogContent({
  exerciseMapping,
  exerciseSetId,
  onOpenChange,
  onSuccess,
  onCloseAttempt,
  onHasChanges,
}: EditExerciseInSetDialogContentProps) {
  const initialData = useMemo(
    () => fromExerciseMapping(exerciseMapping as AssignmentExerciseMapping),
    [exerciseMapping]
  );
  const [draft, setDraft] = useState<ExerciseExecutionCardData>(initialData);

  const hasChanges = useMemo(() => {
    return (
      draft.sets !== initialData.sets ||
      draft.reps !== initialData.reps ||
      (draft.duration ?? 0) !== (initialData.duration ?? 0) ||
      // 0 = „Pacjent liczy sam”, puste = nie ustawiono: to dwa różne stany (T-0096).
      (draft.executionTime ?? null) !== (initialData.executionTime ?? null) ||
      (draft.restSets ?? 0) !== (initialData.restSets ?? 0) ||
      (draft.restReps ?? 0) !== (initialData.restReps ?? 0) ||
      (draft.preparationTime ?? 0) !== (initialData.preparationTime ?? 0) ||
      (draft.restAfterExercise ?? null) !== (initialData.restAfterExercise ?? null) ||
      (draft.notes ?? '') !== (initialData.notes ?? '') ||
      (draft.customName ?? '') !== (initialData.customName ?? '') ||
      (draft.customDescription ?? '') !== (initialData.customDescription ?? '') ||
      (draft.tempo ?? '') !== (initialData.tempo ?? '') ||
      (draft.loadKg ?? null) !== (initialData.loadKg ?? null) ||
      (draft.side ?? '') !== (initialData.side ?? '') ||
      (draft.rangeOfMotion ?? '') !== (initialData.rangeOfMotion ?? '') ||
      (draft.resistance ?? '') !== (initialData.resistance ?? '') ||
      (draft.equipment ?? '') !== (initialData.equipment ?? '') ||
      (draft.difficultyLevel ?? '') !== (initialData.difficultyLevel ?? '') ||
      (draft.patientDescription ?? '') !== (initialData.patientDescription ?? '') ||
      (draft.clinicalDescription ?? '') !== (initialData.clinicalDescription ?? '') ||
      (draft.audioCue ?? '') !== (initialData.audioCue ?? '') ||
      JSON.stringify(draft.enrichment ?? null) !== JSON.stringify(initialData.enrichment ?? null)
    );
  }, [draft, initialData]);

  React.useEffect(() => {
    onHasChanges(hasChanges);
  }, [hasChanges, onHasChanges]);

  const [updateExercise, { loading }] = useMutation(UPDATE_EXERCISE_IN_SET_MUTATION);

  const handleSave = useCallback(async () => {
    try {
      const template = exerciseMapping.exercise;
      const enrichmentDelta = buildEnrichmentOverrideDelta(
        template?.enrichmentData,
        draft.enrichment
      );
      const overridesJson = buildMappingOverridesJson(
        {
          side: template?.side ?? template?.exerciseSide,
          exerciseSide: template?.exerciseSide ?? template?.side,
          rangeOfMotion: template?.rangeOfMotion,
          resistance: template?.resistance ?? undefined,
          equipment: resolveExerciseEquipmentText(template),
          difficultyLevel: template?.difficultyLevel,
          patientDescription: template?.patientDescription ?? template?.description,
          clinicalDescription: template?.clinicalDescription,
          audioCue: template?.audioCue,
        },
        {
          side: draft.side,
          rangeOfMotion: draft.rangeOfMotion,
          resistance: draft.resistance,
          equipment: draft.equipment,
          difficultyLevel: draft.difficultyLevel,
          patientDescription: draft.patientDescription,
          clinicalDescription: draft.clinicalDescription,
          audioCue: draft.audioCue,
          // Puste pole (null) = auto: klucz znika z overridesJson; 0 zapisuje „bez odpoczynku”.
          restAfterExercise: draft.restAfterExercise ?? null,
        },
        enrichmentDelta
      );

      await updateExercise({
        variables: {
          exerciseId: exerciseMapping.exerciseId,
          exerciseSetId,
          sets: draft.sets ?? null,
          reps: draft.reps ?? null,
          duration: draft.duration ?? null,
          restSets: draft.restSets ?? null,
          restReps: draft.restReps ?? null,
          preparationTime: draft.preparationTime ?? null,
          executionTime: draft.executionTime ?? null,
          notes: draft.notes || null,
          customName: draft.customName || null,
          customDescription: draft.customDescription ?? null,
          tempo: draft.tempo || null,
          ...buildExerciseLoadMutationVars(draft.loadKg),
          // Backend: null = leave unchanged; "" = clear (SPEC-023)
          overridesJson: overridesJson ?? '',
        },
        refetchQueries: [
          {
            query: GET_EXERCISE_SET_WITH_ASSIGNMENTS_QUERY,
            variables: { exerciseSetId },
          },
        ],
      });

      toast.success('Parametry ćwiczenia zostały zaktualizowane');
      onOpenChange(false);
      onSuccess?.();
    } catch (error) {
      console.error('Błąd podczas aktualizacji:', error);
      toast.error('Nie udało się zaktualizować parametrów');
    }
  }, [draft, exerciseMapping, exerciseSetId, onOpenChange, onSuccess, updateExercise]);

  const handleChange = useCallback((patch: Partial<ExerciseExecutionCardData>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
  }, []);

  return (
    <DialogContent
      className="max-w-xl max-h-[90vh] flex flex-col p-0 overflow-hidden"
      onInteractOutside={(e) => e.preventDefault()}
      onEscapeKeyDown={(e) => {
        e.preventDefault();
        onCloseAttempt();
      }}
      data-testid="set-edit-exercise-dialog"
    >
      <DialogHeader className="px-6 pt-6 pb-4 shrink-0">
        <DialogTitle>Edytuj parametry</DialogTitle>
        <DialogDescription>Dostosuj parametry ćwiczenia w tym zestawie</DialogDescription>
      </DialogHeader>

      <div className="flex-1 min-h-0 overflow-y-auto px-6 pb-4">
        <ExerciseExecutionCard
          mode="edit"
          exercise={draft}
          onChange={handleChange}
          testIdPrefix="set-edit-exercise"
          defaultExpanded
          editableFields={getMappingEditableCardFields()}
        />
      </div>

      <div className="flex justify-end gap-3 px-6 py-4 border-t border-border bg-background/95 backdrop-blur-sm shrink-0">
        <Button
          data-testid="set-edit-exercise-cancel-btn"
          variant="outline"
          onClick={onCloseAttempt}
          className="rounded-xl"
        >
          Anuluj
        </Button>
        <Button
          data-testid="set-edit-exercise-submit-btn"
          onClick={handleSave}
          disabled={loading}
          className="rounded-xl font-semibold"
        >
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Zapisz
        </Button>
      </div>
    </DialogContent>
  );
}
