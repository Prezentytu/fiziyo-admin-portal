'use client';

import * as React from 'react';
import { useState } from 'react';
import Image from 'next/image';
import { useApolloClient, useMutation } from '@apollo/client/react';
import {
  ChevronDown,
  ChevronRight,
  CalendarPlus,
  Dumbbell,
  MoreHorizontal,
  Pencil,
  Trash2,
  Pause,
  Play,
  Eye,
  EyeOff,
  Plus,
  FilePenLine,
  FileDown,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { pl } from 'date-fns/locale';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ImagePlaceholder } from '@/components/shared/ImagePlaceholder';
import { ScheduleSummary } from '@/components/shared';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import {
  EXERCISE_FIELD_METADATA,
  ExerciseExecutionCard,
  fromExerciseMapping,
  listOverriddenFieldKeys,
  mergeOverrideMap,
  resolveEffectiveExerciseParams,
  type ExerciseOverrideFields,
} from '@/components/shared/exercise';
import type { ExerciseMapping as AssignmentExerciseMapping } from '@/features/assignment/types';
import { cn } from '@/lib/utils';
import { toGqlStatus } from '@/utils/statusUtils';
import { getSetCoverImageUrl } from '@/features/exercises/utils/exerciseCardPreview';
import { resolveAssignmentDisplayStatus } from '@/features/patients/utils/assignmentDisplayStatus';
import {
  EXERCISE_OVERRIDES_CONFLICT_MESSAGE,
  fetchCurrentAssignmentOverrides,
  isExerciseOverridesConflictError,
  overridesVersionVariables,
} from '@/features/patients/utils/currentAssignmentOverrides';

import {
  UPDATE_EXERCISE_SET_ASSIGNMENT_MUTATION,
  UPDATE_PATIENT_EXERCISE_OVERRIDES_MUTATION,
  REMOVE_EXERCISE_SET_ASSIGNMENT_MUTATION,
} from '@/graphql/mutations/exercises.mutations';
import { GET_ORGANIZATION_EXERCISE_SETS_QUERY } from '@/graphql/queries/exerciseSets.queries';
import { GET_PATIENT_ASSIGNMENTS_BY_USER_QUERY } from '@/graphql/queries/patientAssignments.queries';
import { formatExerciseCount } from '@/utils/polishPlural';
import { TherapistNoteReadBadge } from './TherapistNoteReadBadge';
import {
  EMPTY_THERAPIST_NOTE_STAMP_INDEX,
  overrideEntryHasNotes,
  resolveTherapistNoteReadState,
  type TherapistNoteStampIndex,
} from './utils/therapistNoteReadStatus';
import type { AssignmentPrerequisiteControl } from './hooks/useAssignmentPrerequisites';

const NO_PREREQUISITE = 'none';

// Types
export interface Frequency {
  timesPerDay?: number;
  timesPerWeek?: number;
  breakBetweenSets?: number;
  isFlexible?: boolean;
  monday?: boolean;
  tuesday?: boolean;
  wednesday?: boolean;
  thursday?: boolean;
  friday?: boolean;
  saturday?: boolean;
  sunday?: boolean;
}

export interface ExerciseMapping {
  id: string;
  exerciseId: string;
  exerciseSetId?: string;
  order?: number;
  sets?: number;
  reps?: number;
  duration?: number;
  preparationTime?: number;
  restSets?: number;
  restReps?: number;
  executionTime?: number;
  tempo?: string;
  notes?: string;
  customName?: string;
  customDescription?: string;
  /** Personalizacja szablonu (SPEC-023); pobierana przez GET_PATIENT_ASSIGNMENTS_BY_USER_QUERY. */
  overridesJson?: string | null;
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
  };
  exercise?: {
    id: string;
    name: string;
    type?: string;
    side?: string;
    patientDescription?: string;
    clinicalDescription?: string;
    audioCue?: string;
    thumbnailUrl?: string;
    defaultSets?: number;
    defaultReps?: number;
    defaultDuration?: number;
    defaultRestBetweenSets?: number;
    defaultRestBetweenReps?: number;
    defaultExecutionTime?: number;
    preparationTime?: number;
    rangeOfMotion?: string;
    resistance?: string | null;
    equipment?: string | null;
    difficultyLevel?: string;
    tempo?: string;
    exerciseSide?: string;
    imageUrl?: string;
    images?: string[];
    videoUrl?: string;
    videos?: string[] | null;
    description?: string;
    /** Dokument treści; pobiera go `PATIENT_ASSIGNMENT_FULL_FRAGMENT`. Podgląd bierze z niego kroki. */
    enrichmentData?: import('@/graphql/types/exerciseEnrichment.types').ExerciseEnrichmentData | null;
    sets?: number;
    reps?: number;
    duration?: number;
  };
}

/** Patient JSON override — SSOT keys from SPEC-012 / exerciseOverride.ts */
export type ExerciseOverride = ExerciseOverrideFields;

export interface PatientAssignment {
  id: string;
  userId: string;
  assignedBy?: {
    id: string;
    fullname?: string;
    email?: string;
  };
  exerciseSetId?: string;
  exerciseOverrides?: string;
  status?: string;
  assignedAt?: string;
  startDate?: string;
  endDate?: string;
  completionCount?: number;
  lastCompletedAt?: string;
  currentCycleStartedAt?: string;
  notes?: string;
  frequency?: Frequency;
  exerciseSet?: {
    id: string;
    name: string;
    description?: string;
    organizationId?: string;
    /** PATIENT_PLAN: uwaga z „Dostosuj parametry” idzie do pozycji planu (S-01 R1). */
    kind?: 'TEMPLATE' | 'PATIENT_PLAN' | null;
    exerciseMappings?: ExerciseMapping[];
  };
}

interface PatientAssignmentCardProps {
  readonly assignment: PatientAssignment;
  readonly patientId: string;
  readonly patientPremiumValidUntil?: string | null;
  /** Znaczniki „pacjent przeczytał” uwag fizjoterapeuty (S-01 R3); bez nich nic nie pokazujemy. */
  readonly noteStamps?: TherapistNoteStampIndex;
  readonly onEditPlan?: (assignment: PatientAssignment) => void;
  readonly onEditExercise?: (
    assignment: PatientAssignment,
    mapping: ExerciseMapping,
    override?: ExerciseOverride
  ) => void;
  readonly onPreviewExercise?: (mapping: ExerciseMapping, override?: ExerciseOverride) => void;
  readonly onAddExercise?: (assignment: PatientAssignment) => void;
  readonly onExtend?: (assignment: PatientAssignment) => void;
  readonly onGeneratePDF?: (assignment: PatientAssignment) => void;
  readonly onActivatePremium?: () => void;
  readonly onRefresh?: () => void;
  /** „Zestaw po zestawie” (SPEC-061); brak = API bez pola, sekcja ukryta. */
  readonly prerequisite?: AssignmentPrerequisiteControl | null;
}

function toPositiveNumber(value: number | string | null | undefined): number | undefined {
  if (value === null || value === undefined) {
    return undefined;
  }

  const numericValue = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numericValue) || numericValue <= 0) {
    return undefined;
  }

  return numericValue;
}

// Helper functions

export function buildUnassignRefetchQueries(patientId: string, organizationId?: string) {
  return [
    { query: GET_PATIENT_ASSIGNMENTS_BY_USER_QUERY, variables: { userId: patientId } },
    ...(organizationId ? [{ query: GET_ORGANIZATION_EXERCISE_SETS_QUERY, variables: { organizationId } }] : []),
  ];
}

export function PatientAssignmentCard({
  assignment,
  patientId,
  patientPremiumValidUntil,
  noteStamps = EMPTY_THERAPIST_NOTE_STAMP_INDEX,
  onEditPlan,
  onEditExercise,
  onPreviewExercise,
  onAddExercise,
  onExtend,
  onGeneratePDF,
  onActivatePremium,
  onRefresh,
  prerequisite,
}: PatientAssignmentCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [removingExerciseId, setRemovingExerciseId] = useState<string | null>(null);
  const [removingExerciseName, setRemovingExerciseName] = useState<string>('');

  // Parse exercise overrides
  const exerciseOverrides: Record<string, ExerciseOverride> = React.useMemo(() => {
    if (!assignment.exerciseOverrides) return {};
    try {
      return JSON.parse(assignment.exerciseOverrides);
    } catch {
      return {};
    }
  }, [assignment.exerciseOverrides]);

  // Mutations
  const [updateAssignment, { loading: updating }] = useMutation(UPDATE_EXERCISE_SET_ASSIGNMENT_MUTATION);

  const apolloClient = useApolloClient();
  const [updateOverrides] = useMutation(UPDATE_PATIENT_EXERCISE_OVERRIDES_MUTATION);

  const [removeAssignment, { loading: removing }] = useMutation(REMOVE_EXERCISE_SET_ASSIGNMENT_MUTATION);

  const exerciseSet = assignment.exerciseSet;
  const exercises = exerciseSet?.exerciseMappings || [];
  // Okładka zestawu: zdjęcie ćwiczenia, a bez zdjęć klatka z filmu YouTube.
  const setCoverImageUrl = getSetCoverImageUrl(exercises.map((mapping) => mapping.exercise));
  const assignmentDisplayStatus = React.useMemo(
    () =>
      resolveAssignmentDisplayStatus({
        status: assignment.status,
        endDate: assignment.endDate,
        premiumValidUntil: patientPremiumValidUntil,
      }),
    [assignment.endDate, assignment.status, patientPremiumValidUntil]
  );

  const visibleExercises = exercises.filter((m) => {
    const override = exerciseOverrides[m.id];
    return !override?.hidden;
  });
  const hiddenExercisesCount = exercises.length - visibleExercises.length;

  // Handlers
  const handleToggleStatus = async () => {
    if (assignmentDisplayStatus.primary.kind === 'expired') {
      toast.error('Ten plan wygasł. Użyj akcji „Przedłuż zestaw”.');
      return;
    }
    const newStatus = assignment.status === 'active' ? 'paused' : 'active';
    try {
      await updateAssignment({
        variables: {
          assignmentId: assignment.id,
          status: toGqlStatus(newStatus),
          statusLegacy: newStatus,
        },
        refetchQueries: [{ query: GET_PATIENT_ASSIGNMENTS_BY_USER_QUERY, variables: { userId: patientId } }],
      });
      toast.success(newStatus === 'active' ? 'Zestaw wznowiony' : 'Zestaw wstrzymany');
      onRefresh?.();
    } catch (error) {
      console.error('Błąd zmiany statusu:', error);
      toast.error('Nie udało się zmienić statusu');
    }
  };

  /** Odmowa zapisu ze starej wersji (fizjo-app#509): komunikat i odświeżony plan zamiast ponowienia na ślepo. */
  const handleOverridesConflict = async (error: unknown): Promise<boolean> => {
    if (!isExerciseOverridesConflictError(error)) return false;
    toast.error(EXERCISE_OVERRIDES_CONFLICT_MESSAGE);
    await apolloClient.refetchQueries({ include: [GET_PATIENT_ASSIGNMENTS_BY_USER_QUERY] });
    onRefresh?.();
    return true;
  };

  /** Jeden zapis dla wszystkich ukrytych: osobne zapisy całego dokumentu nadpisywałyby się nawzajem. */
  const handleShowAllExercises = async () => {
    const hiddenIds = exercises.filter((m) => exerciseOverrides[m.id]?.hidden).map((m) => m.id);
    if (hiddenIds.length === 0) return;

    try {
      const current = await fetchCurrentAssignmentOverrides(apolloClient, assignment.id);
      await updateOverrides({
        variables: {
          assignmentId: assignment.id,
          exerciseOverrides: hiddenIds.reduce<string | null>(
            (json, mappingId) => mergeOverrideMap(json, mappingId, { hidden: false }),
            current.json
          ),
          ...overridesVersionVariables(current),
        },
        refetchQueries: [{ query: GET_PATIENT_ASSIGNMENTS_BY_USER_QUERY, variables: { userId: patientId } }],
      });
      toast.success('Ćwiczenia pokazane');
      onRefresh?.();
    } catch (error) {
      console.error('Błąd zmiany widoczności:', error);
      if (await handleOverridesConflict(error)) return;
      toast.error('Nie udało się zmienić widoczności ćwiczeń');
    }
  };

  const handleRemoveExercise = async () => {
    if (!removingExerciseId) return;

    try {
      const current = await fetchCurrentAssignmentOverrides(apolloClient, assignment.id);
      await updateOverrides({
        variables: {
          assignmentId: assignment.id,
          exerciseOverrides: mergeOverrideMap(current.json, removingExerciseId, { hidden: true }),
          ...overridesVersionVariables(current),
        },
        refetchQueries: [{ query: GET_PATIENT_ASSIGNMENTS_BY_USER_QUERY, variables: { userId: patientId } }],
      });
      toast.success('Ćwiczenie usunięte z zestawu pacjenta');
      setRemovingExerciseId(null);
      setRemovingExerciseName('');
      onRefresh?.();
    } catch (error) {
      console.error('Błąd usuwania ćwiczenia:', error);
      if (await handleOverridesConflict(error)) {
        setRemovingExerciseId(null);
        setRemovingExerciseName('');
        return;
      }
      toast.error('Nie udało się usunąć ćwiczenia');
    }
  };

  const handleStartRemoveExercise = (mappingId: string, exerciseName: string) => {
    setRemovingExerciseId(mappingId);
    setRemovingExerciseName(exerciseName);
  };

  const handleDelete = async () => {
    if (!exerciseSet) return;

    const refetchQueries = buildUnassignRefetchQueries(patientId, exerciseSet.organizationId);

    try {
      await removeAssignment({
        variables: {
          exerciseSetId: exerciseSet.id,
          patientId,
        },
        refetchQueries,
      });
      toast.success('Przypisanie zostało usunięte');
      setIsDeleteDialogOpen(false);
      onRefresh?.();
    } catch (error) {
      console.error('Błąd usuwania:', error);
      toast.error('Nie udało się usunąć przypisania');
    }
  };

  const getEffectiveParams = (mapping: ExerciseMapping) => {
    const override = exerciseOverrides[mapping.id];
    const effective = resolveEffectiveExerciseParams(
      {
        id: mapping.id,
        sets: mapping.sets,
        reps: mapping.reps,
        duration: mapping.duration,
        executionTime: mapping.executionTime,
        restSets: mapping.restSets,
        restReps: mapping.restReps,
        preparationTime: mapping.preparationTime,
        tempo: mapping.tempo,
        notes: mapping.notes,
        customName: mapping.customName,
        customDescription: mapping.customDescription,
        overridesJson: mapping.overridesJson,
        load: mapping.load,
        loadType: mapping.loadType,
        loadValue: mapping.loadValue,
        loadUnit: mapping.loadUnit,
        loadText: mapping.loadText,
        exercise: mapping.exercise,
      },
      override
    );

    return {
      sets: toPositiveNumber(effective.sets),
      reps: toPositiveNumber(effective.reps),
      duration: toPositiveNumber(effective.duration),
      executionTime: toPositiveNumber(effective.executionTime),
      restSets: toPositiveNumber(effective.restSets),
      restReps: toPositiveNumber(effective.restReps),
      preparationTime: toPositiveNumber(effective.preparationTime),
      tempo: effective.tempo,
      loadKg: effective.loadKg,
      rangeOfMotion: effective.rangeOfMotion,
      resistance: effective.resistance,
      equipment: effective.equipment,
      side: effective.side,
      notes: effective.notes,
      customName: effective.customName,
      customDescription: effective.customDescription,
      customImages: effective.customImages ?? [],
      hidden: effective.hidden,
      overriddenKeys: effective.overriddenKeys,
    };
  };

  return (
    <>
      <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
        <Card
          className={cn(
            'overflow-hidden rounded-[16px] bg-grouped-tertiary transition-colors duration-200',
            isExpanded && 'ring-1 ring-tint/30'
          )}
          data-testid={`patient-assignment-${assignment.id}`}
        >
          {/* Header - always visible */}
          <CollapsibleTrigger asChild>
            <div className="flex items-center gap-4 p-4 cursor-pointer hover:bg-fill-quaternary transition-colors">
              {/* Expand icon */}
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-fill-tertiary text-label-secondary">
                {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              </div>

              {/* Set thumbnail */}
              <div className="relative h-12 w-12 rounded-[8px] overflow-hidden shrink-0 bg-card">
                {setCoverImageUrl ? (
                  <Image src={setCoverImageUrl} alt="" fill className="object-contain" sizes="48px" />
                ) : (
                  <ImagePlaceholder type="set" iconClassName="h-5 w-5" />
                )}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-semibold truncate">{exerciseSet?.name || 'Nieznany zestaw'}</p>
                  <Badge
                    variant={assignmentDisplayStatus.primary.variant}
                    className="text-[10px] shrink-0"
                    data-testid={`patient-assignment-status-badge-${assignment.id}`}
                  >
                    {assignmentDisplayStatus.primary.label}
                  </Badge>
                  {assignmentDisplayStatus.secondary &&
                    (onActivatePremium ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onActivatePremium();
                        }}
                        data-testid={`patient-assignment-premium-hint-${assignment.id}`}
                        className="inline-flex"
                      >
                        <Badge
                          variant={assignmentDisplayStatus.secondary.variant}
                          className="text-[10px] shrink-0 cursor-pointer hover:opacity-80 transition-opacity"
                        >
                          {assignmentDisplayStatus.secondary.label}
                        </Badge>
                      </button>
                    ) : (
                      <Badge
                        variant={assignmentDisplayStatus.secondary.variant}
                        className="text-[10px] shrink-0"
                        data-testid={`patient-assignment-premium-hint-${assignment.id}`}
                      >
                        {assignmentDisplayStatus.secondary.label}
                      </Badge>
                    ))}
                </div>
                <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Dumbbell className="h-3.5 w-3.5" />
                    {formatExerciseCount(visibleExercises.length)}
                  </span>
                </div>
                {assignment.startDate && assignment.endDate && assignment.frequency && (
                  <ScheduleSummary
                    startDate={assignment.startDate}
                    endDate={assignment.endDate}
                    frequency={assignment.frequency}
                    variant="compact"
                    showSessions={false}
                    showStartInDays={false}
                    testIdPrefix={`patient-assignment-${assignment.id}`}
                    className="mt-1"
                  />
                )}
              </div>

              {/* Actions */}
              <div className="flex items-center gap-1">
                {assignmentDisplayStatus.primary.kind === 'expired' && onExtend && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs gap-1.5 shrink-0 border-primary/40 text-primary hover:bg-primary/5"
                    onClick={(e) => {
                      e.stopPropagation();
                      onExtend(assignment);
                    }}
                    data-testid={`patient-assignment-${assignment.id}-extend-quick-btn`}
                  >
                    <CalendarPlus className="h-3.5 w-3.5" />
                    Przedłuż
                  </Button>
                )}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={(event) => event.stopPropagation()}
                      aria-label={`Więcej: ${exerciseSet?.name || 'Nieznany zestaw'}`}
                      data-testid={`patient-assignment-${assignment.id}-menu-trigger`}
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onClick={() => onGeneratePDF?.(assignment)}
                      data-testid={`patient-assignment-${assignment.id}-pdf-btn`}
                    >
                      <FileDown className="mr-2 h-4 w-4" />
                      Pobierz PDF
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => onEditPlan?.(assignment)}
                      data-testid={`patient-assignment-${assignment.id}-edit-plan-btn`}
                    >
                      <FilePenLine className="mr-2 h-4 w-4" />
                      Edytuj plan
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => onExtend?.(assignment)}
                      data-testid={`patient-assignment-${assignment.id}-extend-btn`}
                    >
                      <CalendarPlus className="mr-2 h-4 w-4" />
                      {assignmentDisplayStatus.primary.kind === 'expired'
                        ? 'Przedłuż wygasły zestaw'
                        : 'Przedłuż zestaw'}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={handleToggleStatus}
                      disabled={updating || assignmentDisplayStatus.primary.kind === 'expired'}
                    >
                      {assignment.status === 'active' ? (
                        <>
                          <Pause className="mr-2 h-4 w-4" />
                          Wstrzymaj
                        </>
                      ) : (
                        <>
                          <Play className="mr-2 h-4 w-4" />
                          Wznów
                        </>
                      )}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => setIsDeleteDialogOpen(true)}
                      className="text-destructive focus:text-destructive"
                      data-testid={`patient-assignment-${assignment.id}-remove-btn`}
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Usuń przypisanie
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          </CollapsibleTrigger>

          {/* Expanded content */}
          <CollapsibleContent>
            <CardContent className="space-y-4 pt-0 pb-4">
              <div className="rounded-control bg-card p-3.5">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Plan pacjenta</p>
                    {assignment.startDate && assignment.endDate && assignment.frequency && (
                      <ScheduleSummary
                        startDate={assignment.startDate}
                        endDate={assignment.endDate}
                        frequency={assignment.frequency}
                        variant="card"
                        showSessions
                        showStartInDays={false}
                        className="border-0 bg-transparent p-0"
                        testIdPrefix={`patient-assignment-expanded-${assignment.id}`}
                      />
                    )}
                    {assignment.frequency?.breakBetweenSets && (
                      <p className="text-sm text-muted-foreground">
                        Min. {assignment.frequency.breakBetweenSets}h między sesjami
                      </p>
                    )}
                    {assignment.assignedBy?.fullname && (
                      <p className="text-xs text-muted-foreground">Przypisał: {assignment.assignedBy.fullname}</p>
                    )}
                    {assignment.notes?.trim() && (
                      <div className="pt-1" data-testid={`patient-assignment-${assignment.id}-plan-note`}>
                        <p className="text-xs font-medium text-muted-foreground">Notatka dla pacjenta</p>
                        <p className="text-sm text-foreground whitespace-pre-line break-words">
                          {assignment.notes.trim()}
                        </p>
                        <TherapistNoteReadBadge
                          state={resolveTherapistNoteReadState(noteStamps.plans.get(assignment.id), {
                            noteText: assignment.notes,
                          })}
                          testId={`patient-assignment-${assignment.id}-plan-note-read`}
                        />
                      </div>
                    )}
                    {prerequisite && (prerequisite.options.length > 0 || prerequisite.currentId) && (
                      <div
                        className="space-y-1 pt-1"
                        data-testid={`patient-assignment-${assignment.id}-prerequisite-field`}
                      >
                        <Label
                          htmlFor={`patient-assignment-${assignment.id}-prerequisite-select`}
                          className="text-xs font-medium text-muted-foreground"
                        >
                          Przed tym zestawem zrób
                        </Label>
                        <Select
                          data-testid={`patient-assignment-${assignment.id}-prerequisite`}
                          value={prerequisite.currentId ?? NO_PREREQUISITE}
                          disabled={prerequisite.saving}
                          onValueChange={(value) => prerequisite.onChange(value === NO_PREREQUISITE ? null : value)}
                        >
                          <SelectTrigger
                            id={`patient-assignment-${assignment.id}-prerequisite-select`}
                            className="w-full sm:w-72"
                            data-testid={`patient-assignment-${assignment.id}-prerequisite-select`}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={NO_PREREQUISITE}>Nic – można zacząć od razu</SelectItem>
                            {prerequisite.options.map((option) => (
                              <SelectItem key={option.id} value={option.id}>
                                {option.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                  </div>
                  <Button
                    size="sm"
                    onClick={() => onEditPlan?.(assignment)}
                    className="shrink-0"
                    data-testid={`patient-assignment-${assignment.id}-edit-plan-primary-btn`}
                  >
                    <FilePenLine className="mr-2 h-4 w-4" />
                    Edytuj plan
                  </Button>
                </div>
              </div>

              {/* Exercises list */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Ćwiczenia ({visibleExercises.length}
                    {hiddenExercisesCount > 0 ? `/${exercises.length}` : ''})
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onAddExercise?.(assignment)}
                    className="h-8 text-xs gap-1.5 border-dashed hover:border-primary hover:bg-primary/5"
                    data-testid={`patient-assignment-${assignment.id}-add-exercise-btn`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Dodaj ćwiczenie
                  </Button>
                </div>

                <TooltipProvider delayDuration={300}>
                  <div className="space-y-2">
                    {[...exercises]
                      .sort((a, b) => (a.order || 0) - (b.order || 0))
                      .filter((m) => !exerciseOverrides[m.id]?.hidden)
                      .map((mapping) => {
                        const override = exerciseOverrides[mapping.id];
                        const params = getEffectiveParams(mapping);
                        const exerciseName = params.customName || mapping.exercise?.name || 'Nieznane';
                        const overriddenKeys = listOverriddenFieldKeys(override).filter(
                          (key) => key !== 'hidden' && key !== 'customImages' && key !== 'load'
                        );
                        const cardData = fromExerciseMapping(
                          {
                            ...mapping,
                            exerciseId: mapping.exerciseId,
                            exercise: mapping.exercise,
                          } as AssignmentExerciseMapping,
                          override
                        );

                        return (
                          <div
                            key={mapping.id}
                            className="overflow-hidden rounded-control bg-card"
                            data-testid={`patient-assignment-exercise-${mapping.id}`}
                          >
                            <div className="flex items-stretch gap-1">
                              <div className="min-w-0 flex-1">
                                <ExerciseExecutionCard
                                  mode="view"
                                  viewVariant="readable"
                                  exercise={cardData}
                                  testIdPrefix="patient-assignment-exercise-card"
                                  onPreview={() => onPreviewExercise?.(mapping, override)}
                                  className="rounded-none border-0 bg-transparent"
                                />
                                <div className="px-4 pb-2 empty:hidden">
                                  <TherapistNoteReadBadge
                                    state={resolveTherapistNoteReadState(noteStamps.mappings.get(mapping.id), {
                                      noteText: params.notes,
                                      overrideHasNotes: overrideEntryHasNotes(exerciseOverrides, mapping),
                                    })}
                                    testId={`patient-assignment-exercise-${mapping.id}-note-read`}
                                  />
                                </div>
                                {overriddenKeys.length > 0 ? (
                                  <div
                                    className="flex flex-wrap gap-1 px-4 pb-3"
                                    data-testid={`patient-assignment-exercise-${mapping.id}-override-badges`}
                                  >
                                    {overriddenKeys.map((key) => {
                                      const metadataKey =
                                        key === 'loadWeightKg' ? 'load' : key === 'exerciseSide' ? 'side' : key;
                                      const label =
                                        metadataKey in EXERCISE_FIELD_METADATA
                                          ? EXERCISE_FIELD_METADATA[metadataKey as keyof typeof EXERCISE_FIELD_METADATA]
                                              .label
                                          : key === 'customName'
                                            ? 'Własna nazwa'
                                            : key === 'customDescription'
                                              ? 'Własny opis'
                                              : key;
                                      return (
                                        <span
                                          key={key}
                                          className="rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary"
                                          data-testid={`patient-assignment-exercise-${mapping.id}-badge-${key}`}
                                          title="Nadpisane dla pacjenta"
                                        >
                                          {label}
                                        </span>
                                      );
                                    })}
                                  </div>
                                ) : null}
                              </div>
                              <div className="flex shrink-0 flex-col items-center justify-center gap-1 border-l border-border/30 px-1.5 py-2">
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8 text-muted-foreground hover:text-foreground"
                                      onClick={() => onPreviewExercise?.(mapping, override)}
                                      aria-label={`Podgląd: ${exerciseName}`}
                                      data-testid={`patient-assignment-exercise-${mapping.id}-preview-btn`}
                                    >
                                      <Eye className="h-4 w-4" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent side="top">Podgląd</TooltipContent>
                                </Tooltip>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8 text-muted-foreground hover:text-foreground"
                                      onClick={() => onEditExercise?.(assignment, mapping, override)}
                                      aria-label={`Edytuj parametry: ${exerciseName}`}
                                      data-testid={`patient-assignment-exercise-${mapping.id}-edit-btn`}
                                    >
                                      <Pencil className="h-4 w-4" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent side="top">Edytuj parametry</TooltipContent>
                                </Tooltip>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                      onClick={() => handleStartRemoveExercise(mapping.id, exerciseName)}
                                      aria-label={`Usuń z zestawu: ${exerciseName}`}
                                      data-testid={`patient-assignment-exercise-${mapping.id}-remove-btn`}
                                    >
                                      <X className="h-4 w-4" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent side="top">Usuń z zestawu</TooltipContent>
                                </Tooltip>
                              </div>
                            </div>
                          </div>
                        );
                      })}

                    {/* Show hidden exercises count */}
                    {hiddenExercisesCount > 0 && (
                      <div className="flex items-center justify-center gap-2 py-2 text-xs text-muted-foreground">
                        <EyeOff className="h-3.5 w-3.5" />
                        {hiddenExercisesCount} ukrytych ćwiczeń
                        <Button
                          variant="link"
                          size="sm"
                          className="h-auto p-0 text-xs text-primary"
                          data-testid={`patient-assignment-${assignment.id}-show-all-btn`}
                          onClick={() => void handleShowAllExercises()}
                        >
                          Pokaż wszystkie
                        </Button>
                      </div>
                    )}
                  </div>
                </TooltipProvider>
              </div>

              {/* Stats */}
              {assignment.completionCount !== undefined && assignment.completionCount > 0 && (
                <div className="mt-4 pt-3 border-t-[0.5px] border-separator">
                  <p className="text-xs text-muted-foreground">
                    Wykonano: <span className="font-medium text-foreground">{assignment.completionCount}</span> razy
                    {assignment.lastCompletedAt && (
                      <> • Ostatnio: {format(new Date(assignment.lastCompletedAt), 'd MMM', { locale: pl })}</>
                    )}
                  </p>
                </div>
              )}
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>

      {/* Delete Assignment Confirmation */}
      <ConfirmDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        title="Usuń przypisanie"
        description={`Czy na pewno chcesz usunąć przypisanie zestawu "${exerciseSet?.name}" dla tego pacjenta? Ta operacja jest nieodwracalna. Usunięcie przypisania może skrócić okres dostępu Premium pacjenta.`}
        confirmText="Usuń"
        variant="destructive"
        onConfirm={handleDelete}
        isLoading={removing}
      />

      {/* Remove Exercise Confirmation */}
      <ConfirmDialog
        open={!!removingExerciseId}
        onOpenChange={(open) => {
          if (!open) {
            setRemovingExerciseId(null);
            setRemovingExerciseName('');
          }
        }}
        title="Usuń ćwiczenie z zestawu"
        description={`Czy na pewno chcesz usunąć ćwiczenie "${removingExerciseName}" z zestawu tego pacjenta? Ćwiczenie pozostanie w oryginalnym zestawie.`}
        confirmText="Usuń"
        variant="destructive"
        onConfirm={handleRemoveExercise}
      />
    </>
  );
}
