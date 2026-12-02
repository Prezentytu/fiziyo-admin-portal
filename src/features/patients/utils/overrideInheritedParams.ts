import {
  resolveEffectiveExerciseParams,
  type EffectiveMappingSource,
} from '@/components/shared/exercise/resolveEffectiveExerciseParams';

export interface OverrideInheritedParams {
  sets: number;
  reps: number;
  duration: number;
  /** `null` = nie ustawiono na żadnym poziomie; `0` = „Pacjent liczy sam” (T-0096). */
  executionTime: number | null;
  restSets: number;
  restReps: number;
  preparationTime: number;
  /** Odpoczynek po ćwiczeniu z pozycji (overridesJson); null = auto. */
  restAfterExercise: number | null;
  exerciseSide: string;
  /** Opór z overridesJson mappingu albo z ćwiczenia; '' = brak. */
  resistance: string;
  /** Sprzęt z overridesJson mappingu albo z ćwiczenia; '' = brak. */
  equipment: string;
}

/**
 * Wartości, które pacjent dostaje bez nadpisania przypisania:
 * mapping.overridesJson → kolumny mappingu → domyślne ćwiczenia (kanon).
 * Dialog nadpisań porównuje z nimi stan formularza i zapisuje tylko różnice.
 */
export function resolveOverrideInheritedParams(mapping: EffectiveMappingSource): OverrideInheritedParams {
  const effective = resolveEffectiveExerciseParams(mapping);
  return {
    sets: effective.sets,
    reps: effective.reps,
    duration: effective.duration ?? 0,
    executionTime: effective.executionTime ?? null,
    restSets: effective.restSets,
    restReps: effective.restReps,
    preparationTime: effective.preparationTime,
    restAfterExercise: effective.restAfterExercise ?? null,
    exerciseSide: effective.side ?? 'none',
    resistance: effective.resistance ?? '',
    equipment: effective.equipment ?? '',
  };
}
