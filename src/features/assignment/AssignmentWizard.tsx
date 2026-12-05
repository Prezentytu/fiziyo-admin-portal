'use client';

import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { useQuery, useMutation, useApolloClient } from '@apollo/client/react';
import { useRouter } from 'next/navigation';
import { Loader2, ArrowLeft, ArrowRight, Users, Pencil, Sparkles, X } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import * as VisuallyHidden from '@radix-ui/react-visually-hidden';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { ScheduleSummary } from '@/components/shared';
import { ExerciseDialog, type ExerciseDialogSuccessEvent } from '@/features/exercises/ExerciseDialog';
import { PatientDialog } from '@/features/patients/PatientDialog';
import { defaultFrequency } from '@/features/exercise-sets/FrequencyPicker';

import { WizardStepIndicator } from './WizardStepIndicator';
import { SelectSetStep } from './SelectSetStep';
import { SelectPatientsStep } from './SelectPatientsStep';
import { CustomizeSetStep } from './CustomizeSetStep';
import { ScheduleStep } from './ScheduleStep';
import { SummaryStep } from './SummaryStep';
import { AssignmentSuccessDialog } from './AssignmentSuccessDialog';
import type { ExerciseInstance, ExerciseParams } from '@/components/shared/ExerciseSetBuilder';
import {
  canProceedFromStep,
  describeSubmitBlocker,
  SUBMIT_WAITS_FOR_DETAILS,
  toAssignmentNotePayload,
  toAssignmentNoteUpdatePayload,
  wizardEnterAdvances,
  wizardEnterSubmits,
} from './utils/assignmentWizardUtils';
import { decideAssignmentPlanMode, type AssignmentExecutionMode } from './utils/assignmentPlanDecision';
import {
  buildAssignmentOverrideDeltasFromBuilder,
  remapOverrideDeltasToMappingIds,
  stringifyAssignmentOverrides,
} from './utils/buildAssignmentOverrideDeltas';
import { buildStructuredLoad, mapAvailableExercises, type RawAvailableExercise } from './utils/availableExercisesMapper';
import { appendPatientIfMissing } from './utils/patientSelectionUtils';
import { computeExerciseDiff, type ExerciseMappingSnapshot } from './utils/exerciseDiff';
import { buildExerciseSetFromBuilder } from './utils/buildExerciseSetFromBuilder';
import { sortMappingsByOrder } from './utils/sortMappingsByOrder';
import { getDefaultPlanEndDate } from './utils/scheduleUtils';
import {
  getAssignmentOverrideForMapping,
  buildBuilderStateFromMappings,
  seedBuilderParamsFromMapping,
} from './utils/seedBuilderParamsFromMapping';
import {
  EXERCISE_OVERRIDES_CONFLICT_MESSAGE,
  fetchCurrentAssignmentOverrides,
  isExerciseOverridesConflictError,
  overridesVersionVariables,
} from '@/features/patients/utils/currentAssignmentOverrides';
import { mergeAssignmentOverridesOnEdit } from './utils/mergeAssignmentOverridesOnEdit';
import { saveAssignmentOverridesOrRollback } from './utils/saveAssignmentOverridesOrRollback';
import {
  buildAssignmentFrequencyPayload,
  normalizeFrequencySeed,
} from './utils/scheduleFrequencyUtils';
import {
  estimateEffectiveExerciseSeconds,
  resolveEffectiveExerciseParams,
} from '@/components/shared/exercise/resolveEffectiveExerciseParams';
import { normalizeExerciseSide } from '@/utils/exerciseEnums';
import { buildExerciseLoadMutationVars } from '@/utils/exerciseLoadMutation';
import { buildMappingOverridesFromParams } from '@/features/exercise-sets/utils/buildMappingOverridesFromParams';
import { exerciseNameFromSearch } from '@/features/exercise-sets/utils/appendCreatedExercise';
import { countExerciseUsage } from '@/features/exercise-sets/utils/builderExercises';
import {
  getWizardSteps,
  createGhostCopy,
  type AssignmentWizardProps,
  type WizardStep,
  type ExerciseSet,
  type Patient,
  type Frequency,
  type ExerciseOverride,
  type AssignedSetInfo,
  type AssignedPatientInfo,
  type Exercise,
  type LocalExerciseMapping,
} from './types';

import { aiService } from '@/services/aiService';

import {
  GET_ORGANIZATION_EXERCISE_SETS_QUERY,
  GET_EXERCISE_SET_WITH_ASSIGNMENTS_QUERY,
  GET_ORGANIZATION_EXERCISE_USAGE_QUERY,
} from '@/graphql/queries/exerciseSets.queries';
import { GET_ORGANIZATION_PATIENTS_QUERY } from '@/graphql/queries/therapists.queries';
import {
  ASSIGN_EXERCISE_SET_TO_PATIENT_MUTATION,
  REMOVE_EXERCISE_SET_ASSIGNMENT_MUTATION,
  CREATE_EXERCISE_SET_MUTATION,
  ADD_EXERCISE_TO_EXERCISE_SET_MUTATION,
  UPDATE_EXERCISE_SET_MUTATION,
  UPDATE_EXERCISE_IN_SET_MUTATION,
  REMOVE_EXERCISE_FROM_SET_MUTATION,
  UPDATE_EXERCISE_SET_ASSIGNMENT_MUTATION,
  UPDATE_PATIENT_EXERCISE_OVERRIDES_MUTATION,
  RESTART_ASSIGNMENT_PLAN_MUTATION,
} from '@/graphql/mutations/exercises.mutations';
import { useExercisePickerLibrary } from '@/hooks/useExercisePickerLibrary';
import { GET_PATIENT_ASSIGNMENTS_BY_USER_QUERY } from '@/graphql/queries/patientAssignments.queries';
import { planEditSummary, planEditToast } from './utils/planVersionNotice';
import { billingRefetchQueries } from '@/components/billing/utils/billingRefetch';
import { useRoleAccess } from '@/hooks/useRoleAccess';
import type { OrganizationExerciseSetsResponse, OrganizationPatientsResponse } from '@/types/apollo';
import type {
  AddExerciseToExerciseSetMutationData,
  AssignExerciseSetToPatientMutationData,
  CreateExerciseSetMutationData,
  ExerciseSetWithAssignmentsQueryData,
  PatientAssignmentsByUserQueryData,
} from '@/graphql/types/operation-responses';
import { isTemplateSet } from '@/features/exercise-sets/utils/setKind';
import { orderWarmupFirst, seedSourceWarmup } from '@/features/exercise-sets/utils/exerciseDependencies';
import { useMarkWarmupPositions } from '@/features/exercise-sets/hooks/useMarkWarmupPositions';
import { GET_EXERCISE_SET_DEPENDENCIES_QUERY } from '@/graphql/queries/exerciseSets.queries';
import type { GetExerciseSetDependenciesResponse } from '@/graphql/types';
import { polishPlural } from '@/utils/polishPlural';
import {
  trackAssignmentWizardAbandon,
  trackAssignmentWizardComplete,
  useAssignmentWizardTelemetry,
} from './useAssignmentWizardTelemetry';

// Success dialog data type
interface SuccessDialogData {
  patients: Array<{ id: string; name: string; email?: string }>;
  setName: string;
  assignmentMode: AssignmentExecutionMode;
  premiumValidUntil: string | null;
  exerciseSet: ExerciseSet;
  /** Delty przypisania kluczowane `instanceId`, czyli tym samym id co `exerciseSet.exerciseMappings` z buildera. */
  exerciseOverrides: string | null;
  frequency: Frequency;
  startDate: Date;
  endDate: Date;
}

// Wrapper component that handles dialog state - content remounts on each open
export function AssignmentWizard(props: AssignmentWizardProps) {
  const { open, onOpenChange, therapistId, organizationId } = props;
  const router = useRouter();
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  // Success dialog state - lifted to wrapper so it persists after wizard closes
  const [showSuccessDialog, setShowSuccessDialog] = useState(false);
  const [successData, setSuccessData] = useState<SuccessDialogData | null>(null);

  const handleCloseAttempt = useCallback(() => {
    if (hasChanges) {
      setShowCloseConfirm(true);
    } else {
      trackAssignmentWizardAbandon();
      onOpenChange(false);
    }
  }, [hasChanges, onOpenChange]);

  const handleConfirmClose = useCallback(() => {
    setShowCloseConfirm(false);
    setHasChanges(false);
    trackAssignmentWizardAbandon();
    onOpenChange(false);
  }, [onOpenChange]);

  // Callback for AssignmentWizardContent to show success dialog
  const handleAssignmentSuccess = useCallback(
    (data: SuccessDialogData) => {
      trackAssignmentWizardComplete(data.patients.length);
      onOpenChange(false);
      setSuccessData(data);
      setShowSuccessDialog(true);
    },
    [onOpenChange]
  );

  // Reset when dialog opens
  if (!open && hasChanges) {
    setHasChanges(false);
  }

  return (
    <>
      <Dialog open={open} onOpenChange={() => handleCloseAttempt()}>
        {open && (
          <AssignmentWizardContent
            {...props}
            onCloseAttempt={handleCloseAttempt}
            onHasChanges={setHasChanges}
            onAssignmentSuccess={handleAssignmentSuccess}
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

      {/* Success dialog - OUTSIDE main dialog so it persists after wizard closes */}
      {successData && (
        <AssignmentSuccessDialog
          open={showSuccessDialog}
          onOpenChange={(open) => {
            setShowSuccessDialog(open);
            if (!open) {
              setSuccessData(null);
            }
          }}
          patients={successData.patients}
          setName={successData.setName}
          assignmentMode={successData.assignmentMode}
          premiumValidUntil={successData.premiumValidUntil}
          therapistId={therapistId}
          organizationId={organizationId}
          exerciseSet={successData.exerciseSet}
          exerciseOverrides={successData.exerciseOverrides}
          frequency={successData.frequency}
          startDate={successData.startDate}
          endDate={successData.endDate}
          onViewPlan={() => {
            const detailQuery = new URLSearchParams({
              from: 'patient-plans',
              filter: 'patient-plans',
              highlight: successData.exerciseSet.id,
            });
            router.push(`/exercise-sets/${successData.exerciseSet.id}?${detailQuery.toString()}`);
          }}
          onAssignAnother={() => {
            // Reset success state and reopen wizard
            setSuccessData(null);
            setShowSuccessDialog(false);
            onOpenChange(true);
          }}
        />
      )}
    </>
  );
}

// Extended props for inner component
interface AssignmentWizardContentProps extends AssignmentWizardProps {
  onCloseAttempt: () => void;
  onHasChanges: (hasChanges: boolean) => void;
  onAssignmentSuccess: (data: SuccessDialogData) => void;
}

// Inner component with all the wizard logic - remounts on each dialog open
function AssignmentWizardContent({
  open,
  onOpenChange: _onOpenChange,
  mode,
  preselectedSet,
  preselectedPatient,
  editMode = false,
  initialAssignment,
  organizationId,
  therapistId: _therapistId,
  onSuccess,
  onCloseAttempt,
  onHasChanges,
  onAssignmentSuccess,
}: AssignmentWizardContentProps) {
  const isEditMode = editMode && !!initialAssignment;

  // State for customize-set mode - true when creating new set, false when customizing existing
  const [isCreatingNewSet, setIsCreatingNewSet] = useState(false);
  const { canViewBilling } = useRoleAccess();

  // Compute dynamic steps based on what's preselected and if creating new set
  const steps = useMemo(
    () => getWizardSteps(mode, !!preselectedSet, !!preselectedPatient, isCreatingNewSet, isEditMode),
    [mode, preselectedSet, preselectedPatient, isCreatingNewSet, isEditMode]
  );

  // Get first step id
  const firstStepId = steps[0]?.id || 'select-set';

  // State - initialized directly from props (no useEffect needed)
  const [currentStep, setCurrentStep] = useState<WizardStep>(firstStepId);
  const [completedSteps, setCompletedSteps] = useState<Set<WizardStep>>(new Set());
  useAssignmentWizardTelemetry({
    currentStep,
    stepIndex: steps.findIndex((s) => s.id === currentStep),
    stepCount: steps.length,
    mode,
    isEditMode,
  });
  const [selectedSet, setSelectedSet] = useState<ExerciseSet | null>(preselectedSet || null);
  const [selectedPatients, setSelectedPatients] = useState<Patient[]>(preselectedPatient ? [preselectedPatient] : []);
  const [startDate, setStartDate] = useState<Date>(() => new Date());
  const [assignmentNote, setAssignmentNote] = useState('');
  const [endDate, setEndDate] = useState<Date>(() => getDefaultPlanEndDate(new Date()));
  const [frequency, setFrequency] = useState<Frequency>(() => normalizeFrequencySeed(defaultFrequency));
  const [isCreatingSet, setIsCreatingSet] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGeneratingName, setIsGeneratingName] = useState(false);

  // Ghost Copy state - lokalna tablica ćwiczeń (nie dotyka bazy)
  const [localExercises, setLocalExercises] = useState<LocalExerciseMapping[]>([]);
  // Nazwa planu dla pacjenta (Assignment name)
  const [planName, setPlanName] = useState<string>('');
  // Opcjonalny zapis kopii do biblioteki organizacji
  const [saveAsOrganizationSet, setSaveAsOrganizationSet] = useState(false);
  // Edycja planu: odnowienie zeruje postęp pacjenta (FR-008); domyślnie korekta, która postęp zachowuje.
  const [restartPlan, setRestartPlan] = useState(false);
  const [organizationSetName, setOrganizationSetName] = useState<string>('');
  // Wykluczone ćwiczenia (legacy - pustý Set bo customize step został usunięty)
  const [excludedExercises] = useState<Set<string>>(new Set());

  // State for CustomizeSetStep builder
  const [builderInstances, setBuilderInstances] = useState<ExerciseInstance[]>([]);
  const [builderParams, setBuilderParams] = useState<Map<string, ExerciseParams>>(new Map());
  const markWarmup = useMarkWarmupPositions();
  const [isExerciseDialogOpen, setIsExerciseDialogOpen] = useState(false);
  const [exerciseDialogInitialName, setExerciseDialogInitialName] = useState('');
  const [isPatientDialogOpen, setIsPatientDialogOpen] = useState(false);

  const initialEditSnapshots = useMemo<ExerciseMappingSnapshot[]>(() => {
    if (!isEditMode || !initialAssignment?.exerciseSet.exerciseMappings) {
      return [];
    }

    return sortMappingsByOrder(initialAssignment.exerciseSet.exerciseMappings).map((mapping, index) => ({
      mappingId: mapping.id,
      exerciseId: mapping.exerciseId,
      order: mapping.order ?? index + 1,
      params: {
        sets: mapping.sets ?? undefined,
        reps: mapping.reps ?? undefined,
        duration: mapping.duration ?? undefined,
        restSets: mapping.restSets ?? undefined,
        restReps: mapping.restReps ?? undefined,
        preparationTime: mapping.preparationTime ?? undefined,
        executionTime: mapping.executionTime ?? undefined,
        notes: mapping.notes ?? '',
        customName: mapping.customName ?? '',
        customDescription: mapping.customDescription ?? '',
        tempo: mapping.tempo ?? '',
        loadType: mapping.loadType ?? undefined,
        loadValue: mapping.loadValue ?? undefined,
        loadUnit: mapping.loadUnit ?? undefined,
        loadText: mapping.loadText ?? undefined,
        loadWeightKg: mapping.load?.loadWeightKg ?? mapping.loadValue ?? undefined,
        loadSource: mapping.load?.loadSource ?? undefined,
      },
    }));
  }, [initialAssignment, isEditMode]);

  // Track changes for close confirmation
  const hasChanges = !preselectedSet ? selectedSet !== null : selectedPatients.length > (preselectedPatient ? 1 : 0);

  // Notify parent about changes
  useEffect(() => {
    onHasChanges(hasChanges);
  }, [hasChanges, onHasChanges]);

  // Seed edit state once per opened assignment. The parent rebuilds `initialAssignment` and
  // `preselectedPatient` on every Apollo cache update, so reseeding on identity would throw the
  // therapist back to step 1 and drop choices such as "Rozpocznij plan od nowa".
  const seededAssignmentIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!open || !isEditMode || !initialAssignment || !preselectedPatient) {
      return;
    }
    if (seededAssignmentIdRef.current === initialAssignment.id) {
      return;
    }
    seededAssignmentIdRef.current = initialAssignment.id;

    const assignmentSet = initialAssignment.exerciseSet;
    const assignmentMappings = sortMappingsByOrder(assignmentSet.exerciseMappings);

    const instances: ExerciseInstance[] = [];
    const params = new Map<string, ExerciseParams>();

    assignmentMappings.forEach((mapping) => {
      const instanceId = `existing-${mapping.id}`;
      instances.push({
        instanceId,
        exerciseId: mapping.exerciseId,
      });
      const assignmentOverride = getAssignmentOverrideForMapping(
        initialAssignment.exerciseOverrides,
        mapping.id
      );
      const seeded = seedBuilderParamsFromMapping(mapping, assignmentOverride);
      params.set(instanceId, {
        ...seeded,
        loadType: seeded.load?.type ?? mapping.loadType ?? undefined,
        loadValue: seeded.loadWeightKg ?? seeded.load?.value ?? mapping.loadValue ?? undefined,
        loadUnit: seeded.load?.unit ?? mapping.loadUnit ?? undefined,
        loadText: seeded.load?.text ?? mapping.loadText ?? undefined,
        loadWeightKg:
          seeded.loadWeightKg ?? mapping.load?.loadWeightKg ?? mapping.loadValue ?? undefined,
        loadSource: seeded.load?.loadSource ?? mapping.load?.loadSource ?? undefined,
      });
    });

    setCurrentStep('customize-set');
    setCompletedSteps(new Set());
    setSelectedSet(assignmentSet);
    setSelectedPatients([preselectedPatient]);
    setIsCreatingNewSet(false);
    setBuilderInstances(instances);
    setBuilderParams(params);
    setLocalExercises(assignmentMappings.map(createGhostCopy));
    setPlanName(assignmentSet.name || 'Plan pacjenta');
    setOrganizationSetName(`${assignmentSet.name || 'Plan pacjenta'} (organizacja)`);
    setSaveAsOrganizationSet(false);
    setRestartPlan(false);
    setFrequency(normalizeFrequencySeed(initialAssignment.frequency));
    setStartDate(new Date(initialAssignment.startDate));
    setEndDate(new Date(initialAssignment.endDate));
    setAssignmentNote(initialAssignment.notes ?? '');
  }, [open, isEditMode, initialAssignment, preselectedPatient]);

  // SPEC-061: rozgrzewka zestawu źródłowego przechodzi do nowego planu (kopia idzie pozycja po pozycji).
  // errorPolicy all: API bez fizjo-app#682 = brak flag, bez błędu.
  const sourceSetId = isEditMode ? undefined : (selectedSet?.id ?? preselectedSet?.id);
  const { data: sourceDependencies } = useQuery<GetExerciseSetDependenciesResponse>(GET_EXERCISE_SET_DEPENDENCIES_QUERY, {
    variables: { exerciseSetId: sourceSetId ?? '' },
    skip: !open || !sourceSetId,
    errorPolicy: 'all',
  });
  const sourceWarmupMappingIds = useMemo(
    () =>
      (sourceDependencies?.exerciseSetById?.exerciseMappings ?? [])
        .filter((mapping) => mapping.isWarmup)
        .map((mapping) => mapping.id),
    [sourceDependencies]
  );
  useEffect(() => {
    if (sourceWarmupMappingIds.length === 0) return;
    const seeded = seedSourceWarmup(builderInstances, builderParams, sourceWarmupMappingIds);
    if (!seeded) return;
    setBuilderParams(seeded);
    setBuilderInstances(orderWarmupFirst(builderInstances, (instance) => seeded.get(instance.instanceId)?.isWarmup === true));
  }, [sourceWarmupMappingIds, builderInstances, builderParams]);

  // Handle set change - create Ghost Copy and apply Smart Defaults
  const handleSetChange = useCallback((set: ExerciseSet | null) => {
    setSelectedSet(set);
    // Clear create-new mode when selecting existing set
    setIsCreatingNewSet(false);

    // Ghost Copy - kopiuj ćwiczenia do lokalnego stanu (nie dotyka bazy)
    if (set?.exerciseMappings) {
      const { mappings, instances, params } = buildBuilderStateFromMappings(set.exerciseMappings);
      setLocalExercises(mappings.map(createGhostCopy));

      // Also populate builder state for customize-set step
      setBuilderInstances(instances);
      setBuilderParams(params);
    } else {
      setLocalExercises([]);
      setBuilderInstances([]);
      setBuilderParams(new Map());
    }

    // Set plan name (dla pacjenta) i nazwa zestawu organizacji (dla biblioteki)
    const baseName = set?.name || 'Nowy Plan';
    setPlanName(baseName);
    setOrganizationSetName(`${baseName} (organizacja)`);
    setSaveAsOrganizationSet(false);
    setRestartPlan(false);

    // Smart Defaults: wypełnij frequency z szablonu jeśli dostępne
    if (set?.frequency) {
      setFrequency(normalizeFrequencySeed(set.frequency));
    }
  }, []);

  // Queries - load sets if needed (from-patient mode, no preselected set, or user navigates to select-set step)
  const needsSets = !isEditMode && (mode === 'from-patient' || !preselectedSet || currentStep === 'select-set');
  const { data: setsData, loading: loadingSets } = useQuery<OrganizationExerciseSetsResponse>(
    GET_ORGANIZATION_EXERCISE_SETS_QUERY,
    {
    variables: { organizationId },
    skip: !organizationId || !open || !needsSets,
    }
  );

  // Load patients if needed (from-set mode or no preselected patient)
  const needsPatients = !isEditMode && !preselectedPatient;
  const { data: patientsData, loading: loadingPatients, refetch: refetchPatientsList } =
    useQuery<OrganizationPatientsResponse>(GET_ORGANIZATION_PATIENTS_QUERY, {
    variables: { organizationId, filter: 'all' },
    skip: !organizationId || !open || !needsPatients,
    });
  const isLoadingPatientsInitially = loadingPatients && !patientsData;

  // Load patient's existing assignments (for from-patient mode - to show which sets are already assigned)
  const { data: patientAssignmentsData, refetch: refetchPatientAssignments } = useQuery<PatientAssignmentsByUserQueryData>(
    GET_PATIENT_ASSIGNMENTS_BY_USER_QUERY,
    {
      variables: { userId: preselectedPatient?.id || '' },
      skip: !preselectedPatient?.id || !open || mode !== 'from-patient',
    }
  );

  // Load exercise set's existing assignments (for from-set mode OR when a set is selected in from-patient mode)
  // This allows showing which patients already have the selected set
  const effectiveSetId = preselectedSet?.id || selectedSet?.id;
  const { data: setAssignmentsData, refetch: refetchSetAssignments } = useQuery<ExerciseSetWithAssignmentsQueryData>(
    GET_EXERCISE_SET_WITH_ASSIGNMENTS_QUERY,
    {
      variables: { exerciseSetId: effectiveSetId || '' },
      skip: !effectiveSetId || !open,
    }
  );

  // Rapid Builder library (includes global FiziYo exercises); content only for exercises in the plan.
  const builderExerciseIds = useMemo(
    () => builderInstances.map((instance) => instance.exerciseId),
    [builderInstances]
  );
  // Set mappings already carry each exercise's full content, so those exercises need no extra request.
  const knownEnrichment = useMemo(
    () =>
      [...(initialAssignment?.exerciseSet.exerciseMappings ?? []), ...(selectedSet?.exerciseMappings ?? [])].map(
        (mapping) => ({ id: mapping.exerciseId, enrichmentData: mapping.exercise?.enrichmentData })
      ),
    [initialAssignment, selectedSet]
  );
  const { data: exerciseUsageData } = useQuery<OrganizationExerciseSetsResponse>(GET_ORGANIZATION_EXERCISE_USAGE_QUERY, {
    variables: { organizationId },
    skip: !organizationId || !open,
  });
  const exercisePopularity = useMemo(
    () => countExerciseUsage(exerciseUsageData?.exerciseSets ?? []),
    [exerciseUsageData]
  );
  const {
    exercises: rawAvailableExercises,
    library: exerciseLibrary,
    loadExercise,
    detailsPending,
    ensureDetailsReady,
  } = useExercisePickerLibrary<RawAvailableExercise>({
    organizationId,
    skip: !open,
    detailExerciseIds: builderExerciseIds,
    knownEnrichment,
    popularity: exercisePopularity,
  });

  // Apollo client - uzywany do final refetch po petli mutacji w handleEditSubmit,
  // zeby UI admina zobaczyl spojny stan nawet jesli backend wykonuje czesc operacji
  // asynchronicznie i nie wszystkie mutacje w petli maja wlasne refetchQueries.
  const apolloClient = useApolloClient();

  // Mutations
  const [assignSet, { loading: assigning }] = useMutation<AssignExerciseSetToPatientMutationData>(
    ASSIGN_EXERCISE_SET_TO_PATIENT_MUTATION
  );
  const [removeAssignment, { loading: removing }] = useMutation(REMOVE_EXERCISE_SET_ASSIGNMENT_MUTATION);
  const [createExerciseSet] = useMutation<CreateExerciseSetMutationData>(CREATE_EXERCISE_SET_MUTATION, {
    refetchQueries: [{ query: GET_ORGANIZATION_EXERCISE_SETS_QUERY, variables: { organizationId } }],
    awaitRefetchQueries: true,
  });
  const [addExerciseToSet] = useMutation<AddExerciseToExerciseSetMutationData>(
    ADD_EXERCISE_TO_EXERCISE_SET_MUTATION,
    {
    refetchQueries: [{ query: GET_ORGANIZATION_EXERCISE_SETS_QUERY, variables: { organizationId } }],
    }
  );
  const [updateExerciseSet] = useMutation(UPDATE_EXERCISE_SET_MUTATION);
  const [updateExerciseInSet] = useMutation(UPDATE_EXERCISE_IN_SET_MUTATION);
  const [removeExerciseFromSet] = useMutation(REMOVE_EXERCISE_FROM_SET_MUTATION);
  const [updateAssignment] = useMutation(UPDATE_EXERCISE_SET_ASSIGNMENT_MUTATION);
  const [updatePatientExerciseOverrides] = useMutation(UPDATE_PATIENT_EXERCISE_OVERRIDES_MUTATION);
  const [restartAssignmentPlan] = useMutation<{
    restartAssignmentPlan: { planVersion: number; startsAt: string; startsTomorrow: boolean };
  }>(RESTART_ASSIGNMENT_PLAN_MUTATION);

  // State for unassign confirmation dialog
  const [unassignConfirm, setUnassignConfirm] = useState<{
    open: boolean;
    assignmentId: string;
    name: string;
    type: 'set' | 'patient';
  } | null>(null);

  // Process data - map all fields including sets, reps, duration from both mapping and exercise
  const exerciseSets: ExerciseSet[] = useMemo(() => {
    return (setsData?.exerciseSets || []).map((set) => ({
      id: set.id,
      name: set.name,
      description: set.description,
      isActive: set.isActive,
      isTemplate: set.isTemplate,
      kind: set.kind,
      templateSource: set.templateSource,
      reviewStatus: set.reviewStatus,
      sourceExerciseSetId: set.sourceExerciseSetId,
      frequency: set.frequency as Frequency | undefined,
      exerciseMappings: set.exerciseMappings?.map((m) => {
        const mappingLoad =
          buildStructuredLoad(m.load) ??
          buildStructuredLoad({
            loadWeightKg: m.load?.loadWeightKg,
            loadSource: m.load?.loadSource,
            type: m.loadType,
            value: m.loadValue,
            unit: m.loadUnit,
            text: m.loadText,
          });
        const exerciseLoad =
          buildStructuredLoad(m.exercise?.defaultLoad) ??
          buildStructuredLoad({
            loadWeightKg: m.exercise?.defaultLoad?.loadWeightKg,
            loadSource: m.exercise?.defaultLoad?.loadSource,
            type: m.exercise?.loadType,
            value: m.exercise?.loadValue,
            unit: m.exercise?.loadUnit,
            text: m.exercise?.loadText,
          });

        return {
        id: m.id,
        exerciseId: m.exerciseId,
        exerciseSetId: m.exerciseSetId,
        order: m.order,
        // Mapping-level overrides
        sets: m.sets,
        reps: m.reps,
        duration: m.duration,
        restSets: m.restSets,
        restReps: m.restReps,
        preparationTime: m.preparationTime,
        executionTime: m.executionTime,
        tempo: m.tempo,
        load: mappingLoad,
        loadType: m.loadType,
        loadValue: m.loadValue,
        loadUnit: m.loadUnit,
        loadText: m.loadText,
        notes: m.notes,
        customName: m.customName,
        customDescription: m.customDescription,
        videoUrl: m.videoUrl,
        videos: m.videos,
        imageUrl: m.imageUrl,
        images: m.images,
        // Exercise data with all fields (support both new and legacy names)
        exercise: m.exercise
          ? {
              id: m.exercise.id,
              name: m.exercise.name,
              type: m.exercise.type,
              // Support both new and legacy field names
              description: m.exercise.patientDescription || m.exercise.description,
              patientDescription: m.exercise.patientDescription,
              clinicalDescription: m.exercise.clinicalDescription,
              audioCue: m.exercise.audioCue,
              rangeOfMotion: m.exercise.rangeOfMotion,
              resistance: m.exercise.resistance,
              equipment: m.exercise.equipment,
              side: m.exercise.side,
              exerciseSide: normalizeExerciseSide(m.exercise.side ?? m.exercise.exerciseSide),
              imageUrl: m.exercise.thumbnailUrl || m.exercise.imageUrl,
              thumbnailUrl: m.exercise.thumbnailUrl,
              images: m.exercise.images,
              gifUrl: m.exercise.gifUrl,
              videoUrl: m.exercise.videoUrl,
              videos: m.exercise.videos,
              notes: m.exercise.notes,
              // GraphQL Exercise ma tylko pola default*; kopie pod starymi nazwami dla czytników legacy.
              sets: m.exercise.defaultSets,
              reps: m.exercise.defaultReps,
              duration: m.exercise.defaultDuration,
              restSets: m.exercise.defaultRestBetweenSets,
              restReps: m.exercise.defaultRestBetweenReps,
              preparationTime: m.exercise.preparationTime,
              executionTime: m.exercise.defaultExecutionTime,
              tempo: m.exercise.tempo,
              defaultLoad: exerciseLoad,
              loadType: m.exercise.loadType,
              loadValue: m.exercise.loadValue,
              loadUnit: m.exercise.loadUnit,
              loadText: m.exercise.loadText,
              defaultSets: m.exercise.defaultSets,
              defaultReps: m.exercise.defaultReps,
              defaultDuration: m.exercise.defaultDuration,
              defaultRestBetweenSets: m.exercise.defaultRestBetweenSets,
              defaultRestBetweenReps: m.exercise.defaultRestBetweenReps,
              defaultExecutionTime: m.exercise.defaultExecutionTime,
              mainTags: m.exercise.mainTags,
              additionalTags: m.exercise.additionalTags,
              difficultyLevel: m.exercise.difficultyLevel,
              scope: m.exercise.scope,
              status: m.exercise.status,
              enrichmentData: m.exercise.enrichmentData,
            }
          : undefined,
      };
      }),
    }));
  }, [setsData]);

  const assignableSourceSets = useMemo(
    () => exerciseSets.filter(isTemplateSet),
    [exerciseSets]
  );

  const patients: Patient[] = useMemo(() => {
    return (patientsData?.organizationPatients || [])
      .filter((entry) => !!entry.patient?.id)
      .map((entry) => ({
        id: entry.patient.id,
        name: entry.patient.fullname || 'Nieznany',
        email: entry.patient.email,
        image: entry.patient.image,
        isShadowUser: entry.patient.isShadowUser,
      }));
  }, [patientsData]);

  // Process patient's assigned sets (for from-patient mode)
  const assignedSets: AssignedSetInfo[] = useMemo(() => {
    if (mode !== 'from-patient' || !patientAssignmentsData) return [];
    const assignments = patientAssignmentsData?.patientAssignments || [];

    return assignments
      .filter((assignment) => Boolean(assignment.exerciseSetId))
      .map((assignment) => ({
          exerciseSetId: assignment.exerciseSetId as string,
          assignmentId: assignment.id,
          assignedAt: assignment.assignedAt ?? '',
          status: assignment.status ?? '',
        }));
  }, [mode, patientAssignmentsData]);

  // Process exercise set's assigned patients (for from-set mode OR when a set is selected)
  // This works for:
  // 1. from-set mode with preselectedSet
  // 2. from-patient mode without preselectedPatient (dashboard) - when user selects a set
  const assignedPatients: AssignedPatientInfo[] = useMemo(() => {
    if (!setAssignmentsData) return [];
    const setData = setAssignmentsData?.exerciseSetById;
    const assignments = setData?.patientAssignments || [];
    return assignments.map((assignment) => ({
      patientId: assignment.userId ?? '',
      assignmentId: assignment.id,
      assignedAt: assignment.assignedAt ?? '',
      status: assignment.status ?? '',
    }));
  }, [setAssignmentsData]);

  // Process available exercises for Rapid Builder (includes global FiziYo exercises)
  const availableExercises: Exercise[] = useMemo(() => {
    return mapAvailableExercises(rawAvailableExercises);
  }, [rawAvailableExercises]);

  // Handle create new set - sets mode to creating new and navigates to customize step
  const handleCreateSet = useCallback((searchQuery?: string) => {
    const today = format(new Date(), 'dd.MM.yyyy');

    // Użyj przekazanej nazwy z wyszukiwarki lub domyślnej
    const baseName = searchQuery && searchQuery.trim().length > 0
      ? searchQuery.trim()
      : 'Nowy zestaw';

    const setNamePattern = `${baseName} - ${today}`;

    // Reset builder state for new set
    setBuilderInstances([]);
    setBuilderParams(new Map());
    setPlanName(setNamePattern);
    setOrganizationSetName(`${setNamePattern} (organizacja)`);
    setSaveAsOrganizationSet(false);
    setRestartPlan(false);

    // Clear any previously selected set
    setSelectedSet(null);
    setLocalExercises([]);

    // Switch to creating-new mode and navigate to customize step
    setIsCreatingNewSet(true);
    setCurrentStep('customize-set');
  }, []);

  const restoreFocusAfterDialog = useCallback((selector: string) => {
    window.setTimeout(() => {
      const element = document.querySelector<HTMLElement>(selector);
      element?.focus();
    }, 80);
  }, []);

  const handleExerciseDialogSuccess = useCallback(
    async (event?: ExerciseDialogSuccessEvent) => {
      if (!event || (event.action !== 'created' && event.action !== 'existing')) {
        return;
      }

      const createdRecord = await loadExercise(event.exerciseId);
      const [createdExercise] = mapAvailableExercises(createdRecord ? [createdRecord] : []);

      if (!createdExercise) {
        toast.success('Ćwiczenie utworzone. Możesz dodać je z listy wyszukiwarki.');
        restoreFocusAfterDialog('[data-testid="create-set-step"], [data-testid="customize-set-step"]');
        return;
      }

      const alreadyExists = builderInstances.some((instance) => instance.exerciseId === createdExercise.id);
      if (alreadyExists) {
        toast.success(`Ćwiczenie "${createdExercise.name}" jest już w planie`);
        restoreFocusAfterDialog('[data-testid="create-set-step"], [data-testid="customize-set-step"]');
        return;
      }

      const newInstanceId = `new-${createdExercise.id}-${Date.now()}`;
      setBuilderInstances((previous) => [
        ...previous,
        {
          instanceId: newInstanceId,
          exerciseId: createdExercise.id,
        },
      ]);

      setBuilderParams((previous) => {
        const next = new Map(previous);
        next.set(newInstanceId, {
          sets: createdExercise.defaultSets ?? undefined,
          reps: createdExercise.defaultReps ?? undefined,
          duration: createdExercise.defaultDuration ?? undefined,
          restSets: createdExercise.defaultRestBetweenSets ?? undefined,
          restReps: createdExercise.defaultRestBetweenReps ?? undefined,
          executionTime: createdExercise.defaultExecutionTime ?? undefined,
          preparationTime: createdExercise.preparationTime ?? undefined,
          tempo: createdExercise.tempo ?? '',
          load: buildStructuredLoad({
            type: createdExercise.loadType ?? undefined,
            value: createdExercise.loadValue ?? undefined,
            unit: createdExercise.loadUnit ?? undefined,
            text: createdExercise.loadText ?? undefined,
          }),
          notes: createdExercise.notes ?? '',
          customName: '',
          customDescription: '',
        });
        return next;
      });

      toast.success(`Dodano ćwiczenie "${createdExercise.name}" do planu`);
      restoreFocusAfterDialog('[data-testid="create-set-step"], [data-testid="customize-set-step"]');
    },
    [builderInstances, loadExercise, restoreFocusAfterDialog]
  );

  const handlePatientCreated = useCallback(
    (patient: Patient) => {
      setSelectedPatients((previous) => appendPatientIfMissing(previous, patient));
      toast.success(`Pacjent "${patient.name}" został dodany i zaznaczony`);
      restoreFocusAfterDialog('[data-testid="assign-patient-search"]');

      // Keep list freshness, but never block selection UX on network.
      void refetchPatientsList().catch((error) => {
        console.error('Nie udało się odświeżyć listy pacjentów po dodaniu:', error);
      });
    },
    [refetchPatientsList, restoreFocusAfterDialog]
  );

  // AI: Generowanie ulepszonej nazwy planu na podstawie wybranych ćwiczeń
  const handleGenerateAIName = useCallback(async () => {
    if (builderInstances.length === 0) {
      toast.error('Dodaj przynajmniej jedno ćwiczenie, aby AI mogło zasugerować nazwę');
      return;
    }

    try {
      setIsGeneratingName(true);
      // Pobieramy pełne nazwy ćwiczeń na podstawie instance.exerciseId
      const exerciseNames = builderInstances
        .map((instance) => availableExercises.find((e) => e.id === instance.exerciseId)?.name)
        .filter((name): name is string => Boolean(name));

      const response = await aiService.suggestSetName(planName, exerciseNames);

      if (response && response.suggestedName) {
        setPlanName(response.suggestedName);
        toast.success('Nazwa została wygenerowana');
      } else {
        toast.error('AI nie zwróciło poprawnej nazwy');
      }
    } catch (error) {
      toast.error('Nie udało się wygenerować nazwy');
      console.error(error);
    } finally {
      setIsGeneratingName(false);
    }
  }, [builderInstances, availableExercises, planName]);

  // Ghost Copy - synchronizuj localExercises gdy zmieni się selectedSet z zewnątrz (z query)
  useEffect(() => {
    if (isEditMode) return;
    if (selectedSet && exerciseSets.length > 0) {
      const updatedSet = exerciseSets.find((s) => s.id === selectedSet.id);
      // Tylko przy pierwszym załadowaniu (gdy localExercises jest puste)
      if (updatedSet && localExercises.length === 0 && updatedSet.exerciseMappings?.length) {
        setLocalExercises(sortMappingsByOrder(updatedSet.exerciseMappings).map(createGhostCopy));
      }
    }
  }, [exerciseSets, selectedSet, localExercises.length, isEditMode]);

  // From set-details: preselectedSet is passed but sets query is skipped → init state from preselectedSet
  useEffect(() => {
    if (isEditMode) return;
    if (!open || !preselectedSet || localExercises.length > 0) return;
    const set = preselectedSet;
    if (set.exerciseMappings?.length) {
      const { mappings, instances, params } = buildBuilderStateFromMappings(set.exerciseMappings);
      setLocalExercises(mappings.map(createGhostCopy));
      setBuilderInstances(instances);
      setBuilderParams(params);
    }
    setPlanName(set.name || 'Nowy Plan');
    setOrganizationSetName(`${set.name || 'Nowy Plan'} (organizacja)`);
    setSaveAsOrganizationSet(false);
    setRestartPlan(false);
    if (set.frequency) {
      setFrequency(normalizeFrequencySeed(set.frequency));
    }
  }, [open, preselectedSet, localExercises.length, isEditMode]);

  // Handle unassign action
  const handleUnassignRequest = useCallback((assignmentId: string, name: string, type: 'set' | 'patient') => {
    setUnassignConfirm({ open: true, assignmentId, name, type });
  }, []);

  const handleUnassignConfirm = useCallback(async () => {
    if (!unassignConfirm) return;

    try {
      // Find the exercise set ID and patient ID for the mutation
      let exerciseSetId: string | undefined;
      let patientId: string | undefined;

      if (unassignConfirm.type === 'set') {
        // Unassigning a set from a patient (from-patient mode with preselectedPatient)
        const assignment = assignedSets.find((a) => a.assignmentId === unassignConfirm.assignmentId);
        if (assignment) {
          exerciseSetId = assignment.exerciseSetId;
          patientId = preselectedPatient?.id;
        }
      } else {
        // Unassigning a patient from a set (from-set mode OR dashboard mode with selected set)
        const assignment = assignedPatients.find((a) => a.assignmentId === unassignConfirm.assignmentId);
        if (assignment) {
          exerciseSetId = preselectedSet?.id || selectedSet?.id;
          patientId = assignment.patientId;
        }
      }

      if (!exerciseSetId || !patientId) {
        toast.error('Nie udało się znaleźć danych przypisania');
        return;
      }

      const refetchQueries = [
        // Refetch patient's assignments (for patient detail page)
        {
          query: GET_PATIENT_ASSIGNMENTS_BY_USER_QUERY,
          variables: { userId: patientId },
        },
        // Refetch exercise set with assignments (for set detail page)
        {
          query: GET_EXERCISE_SET_WITH_ASSIGNMENTS_QUERY,
          variables: { exerciseSetId },
        },
        ...(organizationId
          ? [
              {
                query: GET_ORGANIZATION_EXERCISE_SETS_QUERY,
                variables: { organizationId },
              },
            ]
          : []),
      ];

      await removeAssignment({
        variables: { exerciseSetId, patientId },
        refetchQueries,
      });

      toast.success(
        unassignConfirm.type === 'set'
          ? `Zestaw "${unassignConfirm.name}" został odpisany`
          : `Pacjent "${unassignConfirm.name}" został odpisany`
      );

      // Refetch the wizard's local data as well
      if (mode === 'from-patient' && preselectedPatient) {
        refetchPatientAssignments();
      }
      if (effectiveSetId) {
        refetchSetAssignments();
      }
    } catch (error) {
      console.error('Błąd odpisywania:', error);
      toast.error('Nie udało się odpisać');
    } finally {
      setUnassignConfirm(null);
    }
  }, [
    unassignConfirm,
    assignedSets,
    assignedPatients,
    preselectedPatient,
    preselectedSet?.id,
    selectedSet?.id,
    effectiveSetId,
    organizationId,
    removeAssignment,
    mode,
    refetchPatientAssignments,
    refetchSetAssignments,
  ]);

  const assignmentPlanDecision = useMemo(
    () =>
      decideAssignmentPlanMode({
        sourceSet: selectedSet,
        isCreatingNewSet,
        planName,
        saveAsTemplate: saveAsOrganizationSet,
        builderInstances,
        builderParams,
        availableExercises,
      }),
    [
      selectedSet,
      isCreatingNewSet,
      planName,
      saveAsOrganizationSet,
      builderInstances,
      builderParams,
      availableExercises,
    ]
  );

  const summaryOverrides = useMemo(() => {
    const map = new Map<string, ExerciseOverride>();
    for (const [instanceId, delta] of Object.entries(assignmentPlanDecision.overridesByMappingId)) {
      map.set(instanceId, { ...delta, exerciseMappingId: instanceId });
    }
    return map;
  }, [assignmentPlanDecision.overridesByMappingId]);

  // Determine step title and description
  const getStepInfo = () => {
    if (isEditMode) {
      switch (currentStep) {
        case 'customize-set':
          return {
            title: 'Edycja planu pacjenta',
            description: preselectedPatient
              ? `Zmień ćwiczenia planu pacjenta ${preselectedPatient.name}`
              : 'Zmień ćwiczenia w planie pacjenta',
          };
        case 'schedule':
          return {
            title: 'Harmonogram planu',
            description: 'Zmień okres i częstotliwość, sprawdź zmiany po prawej',
          };
        default:
          return { title: '', description: '' };
      }
    }

    switch (currentStep) {
      case 'select-set':
        return {
          title: 'Wybierz zestaw ćwiczeń',
          description: preselectedPatient
            ? `Wybierz zestaw dla pacjenta ${preselectedPatient.name}`
            : 'Wybierz zestaw ćwiczeń do personalizacji i przypisania',
        };
      case 'customize-set':
        return {
          title: isCreatingNewSet ? 'Tworzenie planu pacjenta' : 'Personalizacja planu pacjenta',
          description: isCreatingNewSet
            ? preselectedPatient
              ? `Utwórz plan dla pacjenta ${preselectedPatient.name}`
              : 'Dodaj ćwiczenia i skonfiguruj plan pacjenta'
            : preselectedPatient
              ? `Dostosuj nazwę i ćwiczenia planu dla pacjenta ${preselectedPatient.name}`
              : 'Dostosuj nazwę i parametry planu pacjenta',
        };
      case 'select-patients':
        return {
          title: 'Wybierz pacjentów',
          description: selectedSet
            ? `Wybierz pacjentów dla planu "${selectedSet.name}"`
            : planName
              ? `Wybierz pacjentów dla planu "${planName}"`
              : 'Wybierz pacjentów do przypisania',
        };
      case 'schedule':
        return {
          title: 'Harmonogram',
          description: 'Ustal okres i częstotliwość, sprawdź podsumowanie po prawej',
        };
      default:
        return { title: '', description: '' };
    }
  };

  const stepInfo = getStepInfo();

  // Navigation
  const canProceed = useCallback(
    () =>
      canProceedFromStep(currentStep, {
        selectedSet,
        builderInstancesLength: builderInstances.length,
        planNameTrimLength: planName.trim().length,
        selectedPatientsCount: selectedPatients.length,
        frequency,
      }),
    [currentStep, selectedSet, builderInstances.length, planName, selectedPatients.length, frequency]
  );

  // Track animation direction
  const [slideDirection, setSlideDirection] = useState<'left' | 'right'>('right');
  const [_isAnimating, _setIsAnimating] = useState(false);
  const animationKey = useRef(0);

  const goToStep = (step: WizardStep) => {
    const targetIndex = steps.findIndex((s) => s.id === step);
    const currentIdx = steps.findIndex((s) => s.id === currentStep);
    setSlideDirection(targetIndex > currentIdx ? 'right' : 'left');
    animationKey.current += 1;
    setCurrentStep(step);
  };

  const goNext = useCallback(() => {
    const currentIndex = steps.findIndex((s) => s.id === currentStep);
    if (currentIndex < steps.length - 1) {
      setSlideDirection('right');
      animationKey.current += 1;
      setCompletedSteps((prev) => new Set([...prev, currentStep]));
      setCurrentStep(steps[currentIndex + 1].id);
    }
  }, [steps, currentStep]);

  const goBack = useCallback(() => {
    const currentIndex = steps.findIndex((s) => s.id === currentStep);
    if (currentIndex > 0) {
      setSlideDirection('left');
      animationKey.current += 1;
      setCurrentStep(steps[currentIndex - 1].id);
    }
  }, [steps, currentStep]);

  const estimatedSessionDurationSeconds = useMemo(() => {
    return builderInstances.reduce((totalSeconds, instance) => {
      const params = builderParams.get(instance.instanceId);
      const exercise = availableExercises.find((item) => item.id === instance.exerciseId);
      const effective = resolveEffectiveExerciseParams(
        {
          id: instance.instanceId,
          sets: params?.sets,
          reps: params?.reps,
          duration: params?.duration,
          executionTime: params?.executionTime,
          restSets: params?.restSets,
          restReps: params?.restReps,
          preparationTime: params?.preparationTime,
          tempo: params?.tempo,
          exercise,
        },
        params?.exerciseSide ? { exerciseSide: params.exerciseSide } : undefined
      );
      return totalSeconds + estimateEffectiveExerciseSeconds(effective);
    }, 0);
  }, [availableExercises, builderInstances, builderParams]);

  const normalizeMutationText = useCallback((value?: string) => {
    if (!value) return null;
    const trimmedValue = value.trim();
    return trimmedValue.length > 0 ? trimmedValue : null;
  }, []);

  const buildAddExerciseVariables = useCallback(
    (
      instance: ExerciseInstance,
      exerciseSetId: string,
      order: number,
      { patientPlan }: { patientPlan: boolean }
    ) => {
      const params = builderParams.get(instance.instanceId);
      const exercise = availableExercises.find((item) => item.id === instance.exerciseId);
      // W planie pacjenta odpoczynek po ćwiczeniu żyje w exerciseOverrides (delta kreatora), nie w pozycji:
      // inaczej wyczyszczenie w edycji planu wracałoby z pozycji. Zestaw organizacji trzyma go w pozycji.
      const mappingParams = patientPlan ? { ...params, restAfterExercise: undefined } : (params ?? {});
      const overridesJson = buildMappingOverridesFromParams(exercise, mappingParams);

      return {
        exerciseId: instance.exerciseId,
        exerciseSetId,
        order,
        sets: params?.sets ?? exercise?.defaultSets ?? 3,
        reps: params?.reps ?? exercise?.defaultReps ?? 10,
        duration: params?.duration ?? exercise?.defaultDuration ?? null,
        restSets: params?.restSets ?? exercise?.defaultRestBetweenSets ?? null,
        restReps: params?.restReps ?? exercise?.defaultRestBetweenReps ?? null,
        preparationTime: params?.preparationTime ?? exercise?.preparationTime ?? null,
        executionTime: params?.executionTime ?? exercise?.defaultExecutionTime ?? null,
        tempo: normalizeMutationText(params?.tempo),
        notes: normalizeMutationText(params?.notes),
        customName: normalizeMutationText(params?.customName),
        customDescription: normalizeMutationText(params?.customDescription),
        ...buildExerciseLoadMutationVars(params?.loadWeightKg ?? params?.loadValue),
        overridesJson: overridesJson ?? '',
      };
    },
    [availableExercises, builderParams, normalizeMutationText]
  );

  const buildUpdateExerciseVariables = useCallback(
    (exerciseSetId: string, mappingId: string, exerciseId: string, order: number) => {
      const params = builderParams.get(`existing-${mappingId}`);

      return {
        exerciseId,
        exerciseSetId,
        order,
        sets: params?.sets,
        reps: params?.reps,
        duration: params?.duration,
        restSets: params?.restSets,
        restReps: params?.restReps,
        preparationTime: params?.preparationTime,
        executionTime: params?.executionTime,
        tempo: normalizeMutationText(params?.tempo),
        notes: normalizeMutationText(params?.notes),
        customName: normalizeMutationText(params?.customName),
        customDescription: normalizeMutationText(params?.customDescription),
        ...buildExerciseLoadMutationVars(params?.loadWeightKg ?? params?.loadValue),
      };
    },
    [builderParams, normalizeMutationText]
  );

  const announceSubmitBlocker = (): boolean => {
    const blocker = describeSubmitBlocker({
      isEditMode,
      hasPlan: !!selectedSet,
      exerciseCount: builderInstances.length,
      patientCount: selectedPatients.length,
      detailsPending,
    });
    if (blocker) {
      toast.info(blocker);
    }
    return blocker !== null;
  };

  const handleEditSubmit = async () => {
    if (!isEditMode || !initialAssignment || isSubmitting) return;
    if (announceSubmitBlocker()) return;
    if (!selectedSet || !ensureDetailsReady()) return;

    setIsSubmitting(true);
    try {
      await updateExerciseSet({
        variables: {
          exerciseSetId: selectedSet.id,
          name: planName.trim(),
          description: selectedSet.description ?? null,
        },
        awaitRefetchQueries: true,
      });

      const diff = computeExerciseDiff(initialEditSnapshots, {
        instances: builderInstances,
        params: builderParams,
      });

      const instanceIdToMappingId = new Map<string, string>();
      for (const instance of builderInstances) {
        if (instance.instanceId.startsWith('existing-')) {
          instanceIdToMappingId.set(
            instance.instanceId,
            instance.instanceId.slice('existing-'.length)
          );
        }
      }

      for (const removedMapping of diff.removed) {
        await removeExerciseFromSet({
          variables: {
            exerciseId: removedMapping.exerciseId,
            exerciseSetId: selectedSet.id,
          },
          awaitRefetchQueries: true,
        });
      }

      for (const addedItem of diff.added) {
        const addResult = await addExerciseToSet({
          variables: buildAddExerciseVariables(addedItem.instance, selectedSet.id, addedItem.order, {
            patientPlan: true,
          }),
          awaitRefetchQueries: true,
        });
        const mappingId = addResult.data?.addExerciseToExerciseSet?.id;
        if (mappingId) {
          instanceIdToMappingId.set(addedItem.instance.instanceId, mappingId);
        }
      }

      for (const updatedItem of diff.updated) {
        await updateExerciseInSet({
          variables: buildUpdateExerciseVariables(
            selectedSet.id,
            updatedItem.mappingId,
            updatedItem.exerciseId,
            updatedItem.order
          ),
          awaitRefetchQueries: true,
        });
      }

      const patientId = preselectedPatient?.id;
      await updateAssignment({
        variables: {
          assignmentId: initialAssignment.id,
          startDate: startDate.toISOString(),
          endDate: endDate.toISOString(),
          frequency: buildAssignmentFrequencyPayload(frequency),
          notes: toAssignmentNoteUpdatePayload(assignmentNote, initialAssignment.notes),
        },
        refetchQueries: [
          ...(patientId
            ? [
                {
                  query: GET_PATIENT_ASSIGNMENTS_BY_USER_QUERY,
                  variables: { userId: patientId },
                },
              ]
            : []),
          {
            query: GET_EXERCISE_SET_WITH_ASSIGNMENTS_QUERY,
            variables: { exerciseSetId: selectedSet.id },
          },
          ...(organizationId
            ? [
                { query: GET_ORGANIZATION_EXERCISE_SETS_QUERY, variables: { organizationId } },
                { query: GET_ORGANIZATION_PATIENTS_QUERY, variables: { organizationId, filter: 'all' } },
              ]
            : []),
        ],
        awaitRefetchQueries: true,
      });

      const deltasByInstanceId = buildAssignmentOverrideDeltasFromBuilder(
        builderInstances,
        builderParams,
        availableExercises
      );
      const clinicalByMappingId = remapOverrideDeltasToMappingIds(
        deltasByInstanceId,
        instanceIdToMappingId
      );
      const activeMappingIds = [...instanceIdToMappingId.values()];
      const mappingIdsWithWrittenDosage = [
        ...diff.updated.map((item) => item.mappingId),
        ...diff.added
          .map((item) => instanceIdToMappingId.get(item.instance.instanceId))
          .filter((mappingId): mappingId is string => Boolean(mappingId)),
      ];
      try {
        // Baza scalenia to dokument czytany tuż przed zapisem, nie stan z otwarcia kreatora: zmiana innej pozycji
        // zapisana w międzyczasie (ukrycie, uwaga, druga karta) zostaje (#244).
        const currentOverrides = await fetchCurrentAssignmentOverrides(apolloClient, initialAssignment.id);
        const currentOverridesJson = currentOverrides.json;
        const exerciseOverridesJson = mergeAssignmentOverridesOnEdit({
          existingJson: currentOverridesJson,
          clinicalByMappingId,
          activeMappingIds,
          mappingIdsWithWrittenDosage,
        });
        if (exerciseOverridesJson !== (currentOverridesJson?.trim() || '{}')) {
          await updatePatientExerciseOverrides({
            variables: {
              assignmentId: initialAssignment.id,
              exerciseOverrides: exerciseOverridesJson,
              ...overridesVersionVariables(currentOverrides),
            },
          });
        }
      } catch (overrideError) {
        console.error('Błąd zapisu personalizacji przy edycji planu:', overrideError);
        // Zestaw i harmonogram są zapisane; odmowę ze starej wersji (fizjo-app#509) dostała tylko personalizacja.
        toast.warning(
          isExerciseOverridesConflictError(overrideError)
            ? `Plan zaktualizowany, ale bez personalizacji parametrów. ${EXERCISE_OVERRIDES_CONFLICT_MESSAGE}`
            : 'Plan zaktualizowany, ale nie udało się zapisać pełnej personalizacji parametrów'
        );
      }

      // Final refetch po petli - gwarantuje, ze admin UI widzi spojny stan
      // wszystkich mappingow przed zamknieciem wizarda. Zabezpiecza przed sytuacja,
      // gdy ktora-s mutacja w petli zmodyfikowala cache w sposob niespojny.
      await apolloClient.refetchQueries({
        include: [
          GET_EXERCISE_SET_WITH_ASSIGNMENTS_QUERY,
          ...(patientId ? [GET_PATIENT_ASSIGNMENTS_BY_USER_QUERY] : []),
        ],
      });

      // Odnowienie (FR-008) po zapisie zmian: ta sama edycja, więc backend łączy je w jedną wersję planu.
      let restart: Parameters<typeof planEditToast>[0] = null;
      if (restartPlan) {
        try {
          const { data } = await restartAssignmentPlan({ variables: { assignmentId: initialAssignment.id } });
          restart = data?.restartAssignmentPlan ?? 'failed';
        } catch (restartError) {
          console.error('Błąd odnowienia planu:', restartError);
          restart = 'failed';
        }
      }

      const { kind, title, description } = planEditToast(restart);
      toast[kind](title, description ? { description } : undefined);
      onSuccess?.();
      _onOpenChange(false);
    } catch (error) {
      console.error('Błąd aktualizacji planu:', error);
      const errorMessage = error instanceof Error ? error.message : null;
      toast.error(errorMessage || 'Nie udało się zaktualizować planu');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async () => {
    if (isEditMode || isSubmitting) return;
    if (announceSubmitBlocker()) return;
    if (!ensureDetailsReady()) return;

    // Refetched once after the assignment loop instead of once per patient (each pulls full org lists).
    const assignRefetchQueries = [
      // Billing status (aktywni pacjenci premium) - odświeża badge na dashboardzie, tylko owner i admin
      ...billingRefetchQueries(canViewBilling, organizationId),
      // Refresh sets list to update assignment counters on cards
      { query: GET_ORGANIZATION_EXERCISE_SETS_QUERY, variables: { organizationId } },
      // Always refetch patients list (premium status may change)
      { query: GET_ORGANIZATION_PATIENTS_QUERY, variables: { organizationId, filter: 'all' } },
      ...(mode === 'from-patient' && preselectedPatient
        ? [
            {
              query: GET_PATIENT_ASSIGNMENTS_BY_USER_QUERY,
              variables: { userId: preselectedPatient.id },
            },
          ]
        : []),
      ...(mode === 'from-set' && preselectedSet
        ? [
            {
              query: GET_EXERCISE_SET_WITH_ASSIGNMENTS_QUERY,
              variables: { exerciseSetId: preselectedSet.id },
            },
          ]
        : []),
    ];
    let assignedAnyPatient = false;

    setIsSubmitting(true);
    try {
      let lastPremiumValidUntil: string | null = null;

      let exerciseSetIdToAssign = '';
      let effectiveSetForSuccess: ExerciseSet | null = null;

      const instanceIdToMappingId = new Map<string, string>();
      const isWarmupInstance = (instance: ExerciseInstance) => builderParams.get(instance.instanceId)?.isWarmup === true;
      const orderedInstances = orderWarmupFirst(builderInstances, isWarmupInstance);
      const warmupFlags = orderedInstances.map(isWarmupInstance);
      const deltasByInstanceId = buildAssignmentOverrideDeltasFromBuilder(
        builderInstances,
        builderParams,
        availableExercises
      );

      setIsCreatingSet(true);
      try {
        const createResult = await createExerciseSet({
          variables: {
            organizationId,
            name: planName.trim(),
            description: isCreatingNewSet ? null : `Plan pacjenta utworzony na bazie: ${selectedSet?.name || 'zestawu'}`,
            kind: 'PATIENT_PLAN',
            sourceExerciseSetId: selectedSet?.id ?? null,
            isTemplate: false,
          },
        });

        const newSet = createResult.data?.createExerciseSet;
        if (!newSet?.id) {
          throw new Error('Nie udało się utworzyć planu pacjenta');
        }

        for (let i = 0; i < orderedInstances.length; i++) {
          const instance = orderedInstances[i];
          const exercise = availableExercises.find((item) => item.id === instance.exerciseId);

          try {
            const addResult = await addExerciseToSet({
              variables: buildAddExerciseVariables(instance, newSet.id, i + 1, { patientPlan: true }),
            });
            const mappingId = addResult.data?.addExerciseToExerciseSet?.id;
            if (mappingId) {
              instanceIdToMappingId.set(instance.instanceId, mappingId);
            }
          } catch (error) {
            const exerciseName = exercise?.name || 'Nieznane cwiczenie';
            console.error('Błąd dodawania ćwiczenia do planu:', error);
            throw new Error(`Nie udalo sie dodac cwiczenia "${exerciseName}" do planu pacjenta`);
          }
        }

        exerciseSetIdToAssign = newSet.id;
        await markWarmup(newSet.id, warmupFlags);
        effectiveSetForSuccess = buildExerciseSetFromBuilder({
          setId: newSet.id,
          setName: planName.trim(),
          description: undefined,
          builderInstances: orderedInstances,
          builderParams,
          availableExercises,
        });
      } catch (createError) {
        console.error('Błąd tworzenia planu pacjenta:', createError);
        toast.error('Nie udało się utworzyć planu pacjenta');
        setIsCreatingSet(false);
        return;
      } finally {
        setIsCreatingSet(false);
      }

      const overridesByMappingId = remapOverrideDeltasToMappingIds(
        deltasByInstanceId,
        instanceIdToMappingId
      );
      const exerciseOverridesJson = stringifyAssignmentOverrides(overridesByMappingId);

      // Jeśli saveAsOrganizationSet - utwórz DODATKOWY zestaw organizacji (kopia do ponownego użycia)
      if (saveAsOrganizationSet && organizationSetName.trim() && builderInstances.length > 0) {
        try {
          const organizationSetResult = await createExerciseSet({
            variables: {
              organizationId,
              name: organizationSetName.trim(),
              description: `Zestaw organizacji utworzony z planu: ${planName}`,
              kind: 'TEMPLATE',
              templateSource: 'ORGANIZATION_PRIVATE',
              reviewStatus: 'DRAFT',
              sourceExerciseSetId: exerciseSetIdToAssign,
              isTemplate: true,
              frequency: buildAssignmentFrequencyPayload(frequency),
            },
          });

          const organizationSet = organizationSetResult.data?.createExerciseSet;
          if (organizationSet?.id) {
            for (let i = 0; i < orderedInstances.length; i++) {
              const instance = orderedInstances[i];
              const exercise = availableExercises.find((item) => item.id === instance.exerciseId);

              try {
                await addExerciseToSet({
                  variables: buildAddExerciseVariables(instance, organizationSet.id, i + 1, { patientPlan: false }),
                });
              } catch (error) {
                const exerciseName = exercise?.name || 'Nieznane cwiczenie';
                console.error('Błąd dodawania ćwiczenia do zestawu organizacji:', error);
                throw new Error(`Nie udalo sie dodac cwiczenia "${exerciseName}" do zestawu organizacji`);
              }
            }
            await markWarmup(organizationSet.id, warmupFlags);
            toast.success(`Zapisano zestaw organizacji "${organizationSetName}"`);
          }
        } catch (organizationSetError) {
          console.error('Błąd tworzenia zestawu organizacji:', organizationSetError);
          toast.error('Nie udało się zapisać zestawu organizacji, ale przypisanie będzie kontynuowane');
        }
      }

      for (const patient of selectedPatients) {
        // Step 1: Assign the exercise set (auto-aktywuje Premium)
        const frequencyPayload = buildAssignmentFrequencyPayload(frequency);

        const assignResult = await assignSet({
          variables: {
            exerciseSetId: exerciseSetIdToAssign,
            patientId: patient.id,
            startDate: startDate.toISOString(),
            endDate: endDate.toISOString(),
            frequency: frequencyPayload,
            notes: toAssignmentNotePayload(assignmentNote),
          },
        });
        assignedAnyPatient = true;

        // Pobierz premiumValidUntil z odpowiedzi (Beta Pilot Flow)
        const responseData = assignResult.data?.assignExerciseSetToPatient;
        if (responseData?.premiumValidUntil) {
          lastPremiumValidUntil = responseData.premiumValidUntil;
        }

        const assignmentId = responseData?.id;
        if (assignmentId && exerciseOverridesJson) {
          await saveAssignmentOverridesOrRollback({
            patientName: patient.name,
            saveOverrides: () =>
              updatePatientExerciseOverrides({
                variables: {
                  assignmentId,
                  exerciseOverrides: exerciseOverridesJson,
                },
              }),
            rollbackAssignment: () =>
              removeAssignment({
                variables: { exerciseSetId: exerciseSetIdToAssign, patientId: patient.id },
              }),
          });
        }
      }

      if (!effectiveSetForSuccess) {
        throw new Error('Nie udało się przygotować danych utworzonego planu');
      }

      // 🎯 Beta Pilot Flow: Pokazuj QR dialog zamiast zamykać od razu
      // Call parent to show success dialog (lifted state to wrapper)
      onAssignmentSuccess({
        patients: selectedPatients.map((p) => ({
          id: p.id,
          name: p.name,
          email: p.email,
        })),
        setName: planName || effectiveSetForSuccess?.name || 'Nowy plan pacjenta',
        assignmentMode: assignmentPlanDecision.mode,
        premiumValidUntil: lastPremiumValidUntil,
        exerciseSet: effectiveSetForSuccess,
        exerciseOverrides: stringifyAssignmentOverrides(deltasByInstanceId),
        frequency,
        startDate,
        endDate,
      });

      // Notify success callback
      onSuccess?.();
    } catch (error) {
      console.error('Błąd przypisywania:', error);
      const errorMessage = error instanceof Error ? error.message : null;
      toast.error(errorMessage || 'Nie udało się przypisać zestawu');
    } finally {
      if (assignedAnyPatient) {
        void Promise.all(
          assignRefetchQueries.map((refetch) => apolloClient.query({ ...refetch, fetchPolicy: 'network-only' }))
        ).catch((refetchError) => console.error('Błąd odświeżania po przypisaniu:', refetchError));
      }
      setIsSubmitting(false);
    }
  };

  const isLoading = loadingSets || loadingPatients || assigning || removing || isSubmitting;
  const isFirstStep = steps.length > 0 && currentStep === steps[0].id;
  const isLastStep = steps.length > 0 && currentStep === steps[steps.length - 1].id;
  const handleFinalSubmit = isEditMode ? handleEditSubmit : handleSubmit;
  const handleSubmitRef = useRef(handleFinalSubmit);

  useEffect(() => {
    handleSubmitRef.current = handleFinalSubmit;
  }, [handleFinalSubmit]);

  // Get contextual next button text
  const getNextButtonText = () => {
    if (isLastStep) {
      if (isSubmitting) {
        return isEditMode ? 'Zapisywanie zmian...' : 'Tworzenie planu...';
      }
      return isEditMode ? 'Zapisz zmiany' : 'Utwórz plan i przypisz';
    }

    if (currentStep === 'select-patients' && selectedPatients.length > 0) {
      return `Dalej · ${selectedPatients.length} ${polishPlural(selectedPatients.length, 'wybrany', 'wybranych', 'wybranych')}`;
    }

    return 'Dalej';
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is typing in an input
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      if (e.key === 'Enter' && !e.shiftKey) {
        const proceed = canProceed();
        if (
          wizardEnterSubmits({
            isLastStep,
            canProceed: proceed,
            shiftKey: e.shiftKey,
            metaKey: e.metaKey,
            ctrlKey: e.ctrlKey,
          })
        ) {
          e.preventDefault();
          handleSubmitRef.current();
          return;
        }
        if (wizardEnterAdvances({ isLastStep, canProceed: proceed, shiftKey: e.shiftKey })) {
          e.preventDefault();
          goNext();
        }
      }

      if (e.key === 'Backspace' && !isFirstStep) {
        e.preventDefault();
        goBack();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFirstStep, isLastStep, canProceed, goNext, goBack]);

  // Render step content
  const renderStepContent = () => {
    switch (currentStep) {
      case 'select-set':
        return (
          <SelectSetStep
            exerciseSets={assignableSourceSets}
            selectedSet={selectedSet}
            onSelectSet={handleSetChange}
            assignedSets={assignedSets}
            onUnassign={(assignmentId, setName) => handleUnassignRequest(assignmentId, setName, 'set')}
            loading={loadingSets}
            // Phantom Set props
            onCreateSet={handleCreateSet}
            isCreatingSet={isCreatingSet}
            patientName={preselectedPatient?.name}
          />
        );

      case 'customize-set':
        return (
          <CustomizeSetStep
            planName={planName}
            onPlanNameChange={setPlanName}
            isCreatingNew={isCreatingNewSet}
            sourceSetName={selectedSet?.name}
            selectedInstances={builderInstances}
            onSelectedInstancesChange={setBuilderInstances}
            exerciseParams={builderParams}
            onExerciseParamsChange={setBuilderParams}
            availableExercises={availableExercises}
            library={exerciseLibrary}
            organizationId={organizationId}
            patientName={preselectedPatient?.name}
            showAI={true}
            hideNameSection
            onCreateExercise={(searchQuery) => {
              setExerciseDialogInitialName(exerciseNameFromSearch(searchQuery));
              setIsExerciseDialogOpen(true);
            }}
            isCreatingExercise={isExerciseDialogOpen}
            showWarmupToggle={!isEditMode}
          />
        );

      case 'select-patients':
        return (
          <SelectPatientsStep
            patients={patients}
            selectedPatients={selectedPatients}
            onSelectPatients={setSelectedPatients}
            assignedPatients={assignedPatients}
            onUnassign={(assignmentId, patientName) => handleUnassignRequest(assignmentId, patientName, 'patient')}
            loading={isLoadingPatientsInitially}
            onCreatePatient={_therapistId ? () => setIsPatientDialogOpen(true) : undefined}
            isCreatingPatient={isPatientDialogOpen}
          />
        );

      case 'schedule': {
        // When creating new set, we use builderInstances instead of selectedSet
        if (!isCreatingNewSet && !selectedSet && !isEditMode) return null;

        const summaryExerciseSet: ExerciseSet | null =
          builderInstances.length > 0
            ? buildExerciseSetFromBuilder({
                setId: isCreatingNewSet ? 'new-set' : selectedSet?.id || 'customized-set',
                setName: planName,
                description: selectedSet?.description,
                builderInstances,
                builderParams,
                availableExercises,
              })
            : null;

        const summaryLocalExercises =
          summaryExerciseSet?.exerciseMappings?.map((m) => ({
            ...m,
            isNew: isCreatingNewSet,
          })) || [];

        return (
          <div className="grid min-h-full lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]">
            <div className="min-w-0">
              <ScheduleStep
                startDate={startDate}
                endDate={endDate}
                frequency={frequency}
                estimatedSessionDurationSeconds={estimatedSessionDurationSeconds}
                onStartDateChange={setStartDate}
                onEndDateChange={setEndDate}
                onFrequencyChange={setFrequency}
                note={assignmentNote}
                onNoteChange={setAssignmentNote}
              />
            </div>
            {summaryExerciseSet && (
              <aside
                aria-label="Podsumowanie"
                className="min-w-0 border-t-[0.5px] border-separator bg-grouped-tertiary/60 lg:border-l-[0.5px] lg:border-t-0"
              >
                <SummaryStep
                  exerciseSet={summaryExerciseSet}
                  localExercises={summaryLocalExercises}
                  selectedPatients={selectedPatients}
                  startDate={startDate}
                  endDate={endDate}
                  frequency={frequency}
                  overrides={summaryOverrides}
                  excludedExercises={excludedExercises}
                  saveAsTemplate={saveAsOrganizationSet}
                  onSaveAsTemplateChange={setSaveAsOrganizationSet}
                  onGoToStep={goToStep}
                  editMode={isEditMode}
                  layout="aside"
                />
              </aside>
            )}
          </div>
        );
      }

      default:
        return null;
    }
  };

  return (
    <>
      <DialogContent
        className="max-w-7xl w-[98vw] max-h-[95vh] h-[90vh] md:h-[85vh] flex flex-col p-0 gap-0 overflow-hidden"
        hideCloseButton
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => {
          e.preventDefault();
          onCloseAttempt();
        }}
        data-testid="assign-wizard"
      >
        <VisuallyHidden.Root>
          <DialogTitle>{isEditMode ? 'Edytuj plan pacjenta' : 'Przypisz zestaw'} – {stepInfo.title}</DialogTitle>
        </VisuallyHidden.Root>
        {/* Toolbar: row-1 = eyebrow (h-7), row-2 = input + stepper + X (h-9). All on same grid → perfect alignment */}
        <div className="shrink-0 bg-surface/95 backdrop-blur-sm border-b border-border px-6">
          {/* Row 1: eyebrow — fixed height with padding */}
          <div className="h-7 flex items-end pb-1">
            <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60 leading-none">
              {isEditMode ? 'Edytuj plan pacjenta' : 'Przypisz zestaw'}
            </span>
          </div>
          {/* Row 2: input (left) + stepper + X (right) — all h-9, same row → centers aligned by definition */}
          <div className="h-11 flex items-center gap-0 -mx-1">
            {/* Left: plan name editable or step title */}
            <div className="w-full lg:w-[40%] min-w-0 pr-3 flex items-center gap-1">
              {(currentStep !== 'select-set' || selectedSet || isCreatingNewSet) ? (
                <label className="flex-1 flex h-9 items-center min-w-0 rounded-md border border-transparent px-1.5 focus-within:bg-surface focus-within:border-border focus-within:ring-1 focus-within:ring-primary/20 transition-colors cursor-text hover:bg-surface-light/50">
                  <input
                    data-testid="wizard-plan-name-input"
                    type="text"
                    value={planName}
                    onChange={(e) => setPlanName(e.target.value)}
                    placeholder="Nazwa planu pacjenta"
                    autoComplete="off"
                    className="peer flex-1 min-w-0 bg-transparent text-base font-semibold text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-0 border-none p-0 cursor-text"
                  />
                  <Pencil className="h-3.5 w-3.5 text-muted-foreground/40 shrink-0 ml-2 peer-focus:hidden transition-opacity pointer-events-none" aria-hidden />
                  <button
                    type="button"
                    title="Wygeneruj nazwę AI"
                    className={cn(
                      "p-1.5 rounded-md text-muted-foreground hover:text-secondary hover:bg-secondary/10 shrink-0 transition-colors ml-1 relative z-10",
                      isGeneratingName && "opacity-50 pointer-events-none cursor-not-allowed"
                    )}
                    data-testid="wizard-plan-name-ai-btn"
                    aria-label="Wygeneruj nazwę AI"
                    onClick={(e) => { e.preventDefault(); handleGenerateAIName(); }}
                    disabled={isGeneratingName}
                  >
                    {isGeneratingName ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                  </button>
                </label>
              ) : (
                <span className="flex h-9 items-center text-base font-semibold text-muted-foreground/60 truncate min-w-0 px-1.5">
                  {stepInfo.title}
                </span>
              )}
            </div>
            {/* Right: context chip + stepper + X — all h-9, centered in the same row */}
            <div className="flex-1 flex items-center gap-3 min-w-0 pl-3">
              {selectedPatients.length > 0 || currentStep === 'schedule' ? (
                <div className="hidden sm:flex items-center gap-2 px-2 py-1 rounded-md bg-surface-light/40 text-[10px] text-muted-foreground shrink-0">
                  {selectedPatients.length > 0 && (
                    <div className="flex items-center gap-1">
                      <Users className="h-3 w-3" />
                      <span className="font-medium">{selectedPatients.length} {selectedPatients.length === 1 ? 'pacjent' : 'pacjentów'}</span>
                    </div>
                  )}
                  {selectedPatients.length > 0 && currentStep === 'schedule' && (
                    <span className="text-border">·</span>
                  )}
                  {currentStep === 'schedule' && (
                    <ScheduleSummary
                      startDate={startDate}
                      endDate={endDate}
                      frequency={frequency}
                      variant="compact"
                      showSessions={false}
                      showStartInDays={false}
                      testIdPrefix="assign-wizard-header"
                      className="max-w-[280px]"
                    />
                  )}
                </div>
              ) : null}
              <div className="flex-1 min-w-0 flex items-center justify-end gap-2">
                <WizardStepIndicator
                  steps={steps}
                  currentStep={currentStep}
                  completedSteps={completedSteps}
                  onStepClick={goToStep}
                  allowNavigation={completedSteps.size > 0}
                  variant="compact"
                />
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={onCloseAttempt}
                className="h-9 w-9 min-w-9 shrink-0 text-muted-foreground hover:text-foreground rounded-md"
                data-testid="assign-wizard-close-btn"
                aria-label="Zamknij"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
          {/* Bottom padding row — same height as eyebrow row to center the main row vertically */}
          <div className="h-7" />
        </div>

        {/* Content - overflow-hidden dla clip animacji, scroll wewnątrz */}
        <div className="flex-1 overflow-hidden min-h-0">
          <div
            key={animationKey.current}
            className={cn(
              'h-full overflow-y-auto',
              slideDirection === 'right' ? 'animate-wizard-slide-in-right' : 'animate-wizard-slide-in-left'
            )}
          >
            {renderStepContent()}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border shrink-0 flex items-center justify-between gap-4">
          {/* Left side - Cancel button */}
          <Button
            variant="ghost"
            onClick={onCloseAttempt}
            className="text-muted-foreground hover:text-foreground"
            data-testid="assign-wizard-close-btn"
          >
            Anuluj
          </Button>

          {/* Right side - Navigation */}
          <div className="flex items-center gap-3">
            {currentStep === 'schedule' && isEditMode && (
              <div className="flex max-w-md flex-col gap-1.5" data-testid="assign-edit-restart">
                <label
                  className="flex items-center gap-2.5 rounded-lg border border-border/60 bg-surface-light/40 px-3 py-2"
                  data-testid="assign-edit-restart-toggle"
                >
                  <Switch
                    checked={restartPlan}
                    onCheckedChange={setRestartPlan}
                    data-testid="assign-edit-restart-switch"
                  />
                  <span className="text-xs font-medium text-foreground">Rozpocznij plan od nowa</span>
                </label>
                <p className="text-xs text-muted-foreground" data-testid="assign-edit-restart-summary">
                  {planEditSummary(restartPlan)}
                </p>
              </div>
            )}
            {currentStep === 'schedule' && !isEditMode && (
              <label
                className="flex items-center gap-2.5 rounded-lg border border-border/60 bg-surface-light/40 px-3 py-2"
                data-testid="assign-schedule-save-template-toggle"
              >
                <Switch
                  checked={saveAsOrganizationSet}
                  onCheckedChange={setSaveAsOrganizationSet}
                  data-testid="assign-schedule-save-template-switch"
                />
                <span className="text-xs font-medium text-foreground" data-testid="assign-schedule-save-template-label">
                  Zapisz także jako zestaw organizacji
                </span>
              </label>
            )}
            {!isFirstStep && (
              <Button
                variant="ghost"
                onClick={goBack}
                className="text-muted-foreground hover:text-foreground"
                data-testid="assign-wizard-back-btn"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Wstecz
              </Button>
            )}

            {isLastStep && detailsPending && (
              <p role="status" className="max-w-[220px] text-xs text-muted-foreground" data-testid="assign-wizard-submit-pending">
                {SUBMIT_WAITS_FOR_DETAILS}
              </p>
            )}
            <Button
              onClick={isLastStep ? handleFinalSubmit : goNext}
              disabled={isLoading || !canProceed() || (isLastStep && detailsPending)}
              className="min-w-[160px]"
              data-testid={isLastStep ? 'assign-summary-submit-btn' : 'assign-wizard-next-btn'}
            >
              {(isLoading || (isLastStep && detailsPending)) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {getNextButtonText()}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Unassign confirmation dialog */}
        <ConfirmDialog
          open={unassignConfirm?.open ?? false}
          onOpenChange={(open) => !open && setUnassignConfirm(null)}
          title={unassignConfirm?.type === 'set' ? 'Odpisać zestaw?' : 'Odpisać pacjenta?'}
          description={
            unassignConfirm?.type === 'set'
              ? `Czy na pewno chcesz odpisać zestaw "${unassignConfirm?.name}" od tego pacjenta?`
              : `Czy na pewno chcesz odpisać pacjenta "${unassignConfirm?.name}" od tego zestawu?`
          }
          confirmText="Tak, odpisz"
          cancelText="Anuluj"
          variant="destructive"
          onConfirm={handleUnassignConfirm}
          isLoading={removing}
        />
      </DialogContent>

      <ExerciseDialog
        open={isExerciseDialogOpen}
        onOpenChange={setIsExerciseDialogOpen}
        organizationId={organizationId}
        onSuccess={handleExerciseDialogSuccess}
        initialName={exerciseDialogInitialName}
      />

      {_therapistId && (
        <PatientDialog
          open={isPatientDialogOpen}
          onOpenChange={setIsPatientDialogOpen}
          organizationId={organizationId}
          therapistId={_therapistId}
          embeddedMode="assignment"
          onPatientCreated={handlePatientCreated}
        />
      )}
    </>
  );
}
