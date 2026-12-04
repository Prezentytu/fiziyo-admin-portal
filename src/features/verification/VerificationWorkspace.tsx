'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import { CombinedGraphQLErrors } from '@apollo/client/errors';
import { useMutation, useQuery } from '@apollo/client/react';
import { useRouter } from 'next/navigation';
import { useUser } from '@clerk/nextjs';
import { Archive, ArrowLeft, FileText, Loader2, Smartphone } from 'lucide-react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { MediaGallery, buildMediaItems } from '@/components/shared';
import { fromBuilderExercise } from '@/components/shared/exercise/adapters';
import { PatientPreviewDialog } from '@/components/shared/exercise/patient-preview/PatientPreviewDialog';
import { readExerciseContent } from '@/components/shared/exercise/readExerciseContent';
import { PageSheet } from '@/components/shared/page';
import { useExerciseEditorForm, type ExerciseCoreDraft } from '@/features/exercises/useExerciseEditorForm';
import { useExerciseImageGeneration } from '@/features/exercises/useExerciseImageGeneration';
import { toV3 } from '@/features/verification/utils/enrichmentToV3';
import { cn } from '@/lib/utils';
import { VerificationExerciseName } from '@/features/verification/VerificationExerciseName';

import { ORG_VERIFICATION_REFETCH_QUERIES } from '@/hooks/useOrganizationVerificationRealtime';
import { useSystemRole } from '@/hooks/useSystemRole';
import { useVerificationHotkeys } from '@/hooks/useVerificationHotkeys';
import { aiService } from '@/services/aiService';

import {
  APPROVE_EXERCISE_MUTATION,
  REJECT_EXERCISE_MUTATION,
  UPDATE_EXERCISE_FIELD_MUTATION,
} from '@/graphql/mutations/adminExercises.mutations';
import {
  UPDATE_EXERCISE_MUTATION as UPDATE_EXERCISE_DETAILS_MUTATION,
  UPLOAD_EXERCISE_IMAGE_MUTATION,
  DELETE_EXERCISE_IMAGE_MUTATION,
} from '@/graphql/mutations/exercises.mutations';
import {
  GET_VERIFICATION_QUEUE_NAVIGATOR_QUERY,
  GET_VERIFICATION_QUEUE_PAGE_QUERY,
  GET_VERIFICATION_STATS_QUERY,
} from '@/graphql/queries/adminExercises.queries';
import {
  COMPLETE_INTERNAL_EXERCISE_FIXES_MUTATION,
  SEND_EXERCISE_REVIEW_NOTES_MUTATION,
} from '@/graphql/mutations/exerciseReviewNotes.mutations';
import {
  GET_EXERCISE_REVIEW_LOG_ACCESS_QUERY,
  GET_EXERCISE_REVIEW_NOTES_QUERY,
  GET_EXERCISE_REVIEW_WORKFLOW_QUERY,
} from '@/graphql/queries/exerciseReviewNotes.queries';
import type {
  ExerciseReviewNotesTarget,
  GetExerciseReviewLogAccessResponse,
  GetExerciseReviewNotesResponse,
} from '@/graphql/types/exerciseReviewNote.types';

import { normalizeVideoList, setVideoStartInList } from '@/utils/exerciseVideos';
import { getMediaUrl, getMediaUrls } from '@/utils/mediaUrl';
import type {
  AdminExercise,
  ApproveExerciseResponse,
  OrganizationVerificationStatus,
  RejectExerciseResponse,
} from '@/graphql/types/adminExercise.types';
import type { ExerciseEnrichmentData, ExerciseEnrichmentPatientV3 } from '@/graphql/types/exerciseEnrichment.types';
import type { ExerciseReportReasonCategory } from '@/types/exercise-report.types';

import { DecisionStage, type DecisionRow } from './stages/DecisionStage';
import { DuplicateDialog, type DuplicateTarget } from './stages/DuplicateDialog';
import { RelatedExercisesSection } from '@/features/exercises/RelatedExercisesSection';

import { ContractFacts } from './stages/ContractFacts';
import { ExerciseSaveConflictNotice } from '@/features/exercises/ExerciseSaveConflictNotice';
import { ExtraContentSection } from './stages/ExtraContentSection';
import { InstructionStage } from './stages/InstructionStage';
import { MaterialStage, type PendingPhoto } from './stages/MaterialStage';
import { ParametersStage } from './stages/ParametersStage';
import { PhotoReplaceDialog } from './stages/PhotoReplaceDialog';
import { SafetyStage } from './stages/SafetyStage';
import { VerificationFloatingBar, type FloatingBarAction } from './stages/VerificationFloatingBar';
import { VerificationStageNav, type StageNavItem, type StageNavState } from './stages/VerificationStageNav';
import { countFilledMistakes, countFilledTexts, summarizeChanges, toChangeSnapshot } from './utils/changeSummary';
import { readContraindicationTextsV33 } from './utils/contentV33';
import { EXTRA_CONTENT_GROUPS_V33 } from './utils/extraContent';
import { buildVerificationFactsV33, sideColumnDiffersFromMode } from './utils/verificationFacts';
import { exerciseRangesOf, sideForColumn } from './utils/v33Prescription';
import {
  applyInstructionProposal,
  buildInstructionProposal,
  type InstructionProposal,
} from './utils/instructionProposal';
import {
  acknowledgeAllSuggestions,
  acknowledgeFinding,
  buildPatientParameterLine,
  createParameterReview,
  deriveExecutionMode,
  evaluateParameters,
  findHardcodedNumbers,
  formatSessionDuration,
  markParameterEdited,
  replaceHardcodedNumbers,
  reviewValues,
  toCoreUpdates,
  type AcknowledgeKey,
  type CoreParameterUpdates,
  type ParameterKey,
} from './utils/parameterRules';
import {
  canApproveOrganizationExercise,
  canArchiveOrganizationExercise,
  canRequestOrganizationChanges,
} from './utils/orgStateMachine';
import { MAX_PHOTOS, validatePhotoFile } from './utils/photoValidation';
import { getVerificationStatusBadge } from './utils/statusBadge';
import { buildStageCopy } from './utils/stageCopy';
import {
  describeReadingFocus,
  resolveFocusedMedia,
  type FocusedMedia,
  keepExistingImages,
  replaceLinkedImage,
} from './utils/stepMedia';
import {
  STAGE_TITLES,
  VERIFICATION_STAGES,
  canDecideOnExercise,
  computeVerificationStages,
  hasOnlySuggestions,
  countStopIfSymptoms,
  hasPatientVideo,
  pluralizePl,
  type VerificationStageKey,
} from './utils/verificationStages';
import { ReviewNotesPanel, reviewLogVariables } from './ReviewNotesPanel';
import { openReportsFromLog, unsentAuthorNotes, unsentReviewNotes } from './utils/reviewNotes';

const PRIMARY_LABELS: Record<VerificationStageKey, string> = {
  material: 'Materiał gotowy, dalej',
  parameters: 'Parametry gotowe, dalej',
  instruction: 'Instrukcja gotowa, dalej',
  safety: 'Bezpieczeństwo gotowe, dalej',
  decision: 'Zatwierdź i opublikuj',
};

const REPORT_STAGE: Record<ExerciseReportReasonCategory, VerificationStageKey> = {
  WRONG_DESCRIPTION: 'instruction',
  WRONG_MEDIA: 'material',
  CLINICAL_RISK: 'safety',
  DUPLICATE: 'decision',
  OUTDATED_CONTENT: 'instruction',
  NEEDS_IMPROVEMENT: 'parameters',
  OTHER: 'parameters',
};

function reportStageFor(reasonCategory: string | null | undefined): VerificationStageKey {
  return REPORT_STAGE[reasonCategory as ExerciseReportReasonCategory] ?? 'parameters';
}

/**
 * Organization track (clinic queue and backoffice cross-org moderation): the page owns the mutations,
 * the workspace owns stages, notes and navigation after the decision.
 */
export interface OrganizationDecision {
  status: OrganizationVerificationStatus | undefined;
  isBusy: boolean;
  onApprove: () => Promise<void>;
  onArchive: () => Promise<void>;
}

interface VerificationWorkspaceProps {
  exercise: AdminExercise;
  queuePosition: number | null;
  queueTotal: number;
  nextExerciseId: string | null;
  listUrl: string;
  buildDetailUrl: (exerciseId: string) => string;
  reloadImages: () => Promise<string[]>;
  canEditPhotos?: boolean;
  /** Without it the workspace runs the global track (publish, duplicate). */
  organizationDecision?: OrganizationDecision;
  /** Overrides the default enrichment save (admin `updateExerciseField`). */
  saveEnrichment?: (payload: ExerciseEnrichmentData) => Promise<void>;
  onSaveError?: (error: unknown) => void;
  /**
   * Reads the stored document past the cache. With it a 3.3 save first checks that nobody else changed
   * the record since it was loaded; a difference stops the save and every decision that depends on it.
   */
  fetchCurrentEnrichment?: () => Promise<ExerciseEnrichmentData | string | null | undefined>;
  backTestId?: string;
  /** Active organization from the token; enables the related exercises section. */
  organizationId?: string | null;
  'data-testid'?: string;
}

/** Pending edits did not reach the database, so the action that needed them was stopped. */
class UnsavedChangesError extends Error {
  constructor(readonly outcome: 'conflict' | 'error') {
    super(
      outcome === 'conflict'
        ? 'Ktoś zmienił to ćwiczenie. Wczytaj aktualną wersję, zanim przejdziesz dalej.'
        : 'Zmiany nie zostały zapisane. Spróbuj ponownie, zanim przejdziesz dalej.'
    );
  }
}

function actionErrorMessage(error: unknown, fallback: string): string {
  return error instanceof UnsavedChangesError ? error.message : fallback;
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error ?? new Error('Nie udało się odczytać pliku'));
    reader.readAsDataURL(file);
  });
}

function SaveStatus({ status }: Readonly<{ status: 'idle' | 'saving' | 'success' | 'error' }>) {
  if (status === 'saving') {
    return (
      <span className="flex items-center gap-1.5 text-[13px] text-label-secondary" role="status">
        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Zapisywanie…
      </span>
    );
  }
  if (status === 'error') {
    return (
      <span className="text-[13px] font-semibold text-status-danger" role="status">
        Nie zapisano zmian
      </span>
    );
  }
  if (status === 'success') {
    return (
      <span className="text-[13px] text-label-secondary" role="status">
        Zapisano
      </span>
    );
  }
  return null;
}

export function VerificationWorkspace({
  exercise,
  queuePosition,
  queueTotal,
  nextExerciseId,
  listUrl,
  buildDetailUrl,
  reloadImages,
  canEditPhotos = true,
  organizationDecision,
  saveEnrichment,
  onSaveError,
  fetchCurrentEnrichment,
  backTestId = 'verification-back-btn',
  organizationId = null,
  'data-testid': rootTestId = 'verification-workspace',
}: VerificationWorkspaceProps) {
  const router = useRouter();
  const { user } = useUser();
  const { canReviewExercises, canVerifyCatalog } = useSystemRole();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [isNotesPanelOpen, setIsNotesPanelOpen] = useState(false);

  // Contract v3.3 (FR-007): the record is read and saved in contract places; a legacy record keeps the old path.
  const isV33 = useMemo(() => readExerciseContent(exercise).version === '3.3', [exercise]);
  const contractFacts = useMemo(() => (isV33 ? buildVerificationFactsV33(exercise) : null), [exercise, isV33]);

  // ============================================
  // MUTATIONS
  // ============================================

  const [approveExercise, { loading: approving }] = useMutation<ApproveExerciseResponse>(APPROVE_EXERCISE_MUTATION, {
    refetchQueries: [{ query: GET_VERIFICATION_STATS_QUERY }],
  });
  const [rejectExercise, { loading: rejecting }] = useMutation<RejectExerciseResponse>(REJECT_EXERCISE_MUTATION, {
    refetchQueries: [{ query: GET_VERIFICATION_STATS_QUERY }],
  });
  const reviewLogTrack = organizationDecision !== undefined ? 'organization' : 'catalog';
  const reviewLogQueryVariables = reviewLogVariables(exercise.id, reviewLogTrack);
  // Panel uwag i pasek decyzji czytają ten sam wpis cache (te same zmienne), więc pasek wie o nowej uwadze od razu.
  const { data: reviewLogData } = useQuery<GetExerciseReviewNotesResponse>(GET_EXERCISE_REVIEW_NOTES_QUERY, {
    variables: reviewLogQueryVariables,
    fetchPolicy: 'cache-and-network',
  });
  const { data: reviewLogAccessData } = useQuery<GetExerciseReviewLogAccessResponse>(
    GET_EXERCISE_REVIEW_LOG_ACCESS_QUERY,
    { variables: reviewLogQueryVariables, fetchPolicy: 'cache-and-network' }
  );
  const [sendReviewNotes] = useMutation(SEND_EXERCISE_REVIEW_NOTES_MUTATION, {
    refetchQueries: [
      { query: GET_VERIFICATION_STATS_QUERY },
      { query: GET_EXERCISE_REVIEW_NOTES_QUERY, variables: reviewLogQueryVariables },
      { query: GET_EXERCISE_REVIEW_LOG_ACCESS_QUERY, variables: reviewLogQueryVariables },
      { query: GET_EXERCISE_REVIEW_WORKFLOW_QUERY, variables: { id: exercise.id } },
      // Odesłanie w organizacji zmienia jej licznik i wiersz kolejki, do których wraca `leaveToNext`.
      ...(reviewLogTrack === 'organization' ? ORG_VERIFICATION_REFETCH_QUERIES : []),
    ],
  });
  const [updateExerciseField] = useMutation(UPDATE_EXERCISE_FIELD_MUTATION, {
    onError: (error) => toast.error(`Błąd zapisu: ${error.message}`),
  });
  const [updateExerciseDetails] = useMutation(UPDATE_EXERCISE_DETAILS_MUTATION, {
    onError: (error) => toast.error(`Błąd zapisu: ${error.message}`),
  });
  const [uploadExerciseImage] = useMutation(UPLOAD_EXERCISE_IMAGE_MUTATION, {
    onError: (error) => toast.error(`Błąd uploadu zdjęcia: ${error.message}`),
  });
  const [deleteExerciseImage] = useMutation(DELETE_EXERCISE_IMAGE_MUTATION);

  // ============================================
  // FORM (autosave)
  // ============================================

  const updateCore = useCallback(
    async (variables: Record<string, unknown>) => {
      // A 3.3 record: the form hook already leaves the retired description columns out of `variables`.
      await updateExerciseDetails({ variables: { exerciseId: exercise.id, ...variables } });
    },
    [exercise.id, updateExerciseDetails]
  );

  const updateEnrichment = useCallback(
    // A 3.3 record: `payload` is the loaded document with the edited paths only (`writeExerciseContent`).
    async (payload: ExerciseEnrichmentData) => {
      if (saveEnrichment) {
        await saveEnrichment(payload);
        return;
      }
      await updateExerciseField({
        variables: { exerciseId: exercise.id, fieldName: 'enrichmentData', value: JSON.stringify(payload ?? {}) },
      });
    },
    [exercise.id, saveEnrichment, updateExerciseField]
  );

  const form = useExerciseEditorForm({
    source: exercise,
    updateCore,
    updateEnrichment,
    onError: onSaveError ?? (() => toast.error('Nie udało się zapisać zmian')),
    autosaveDelayMs: 900,
    fetchCurrentEnrichment,
  });
  const { core, enrichment, setCoreField, setEnrichmentPath, flush: flushForm } = form;
  /**
   * Saves pending edits before an action that relies on them. A 3.3 record throws when the save was refused
   * (someone else changed the record) or failed, so nothing gets published or left behind unsaved.
   * A legacy record keeps its behaviour: a failed save is reported by the hook and the action goes on.
   */
  const flush = useCallback(async () => {
    const outcome = await flushForm();
    if (isV33 && (outcome === 'conflict' || outcome === 'error')) throw new UnsavedChangesError(outcome);
  }, [flushForm, isV33]);
  /** A decision never rests on content that was not saved, whatever the record version. */
  const flushBeforeDecision = useCallback(async () => {
    const outcome = await flushForm();
    if (outcome === 'conflict' || outcome === 'error') throw new UnsavedChangesError(outcome);
  }, [flushForm]);
  const patient = useMemo<ExerciseEnrichmentPatientV3>(() => enrichment.patient ?? {}, [enrichment.patient]);
  /**
   * A 3.3 record is saved path by path, so a changed `patient` goes in as its changed keys: a key outside
   * the editable list is then refused by the form hook instead of vanishing at save.
   */
  const setPatient = useCallback(
    (next: ExerciseEnrichmentPatientV3) => {
      if (!isV33) {
        setEnrichmentPath('patient', next);
        return;
      }
      const before = patient as Record<string, unknown>;
      const after = next as Record<string, unknown>;
      for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
        if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) setEnrichmentPath(`patient.${key}`, after[key]);
      }
    },
    [isV33, patient, setEnrichmentPath]
  );
  // The text the patient reads first: the description column on a legacy record, `patient.summary` in v3.3.
  const patientLead = isV33 ? (patient.summary ?? '') : core.patientDescription;
  const therapistLead = isV33 ? '' : core.clinicalDescription;

  // ============================================
  // STATE
  // ============================================

  const [stage, setStage] = useState<VerificationStageKey>('material');
  const [visited, setVisited] = useState<ReadonlySet<VerificationStageKey>>(() => new Set(['material']));
  const [parameterReview, setParameterReview] = useState(() => createParameterReview());
  const [descriptionAcknowledged, setDescriptionAcknowledged] = useState(false);
  const [proposal, setProposal] = useState<InstructionProposal | null>(null);
  const [isGeneratingProposal, setIsGeneratingProposal] = useState(false);
  const [photoDialogIndex, setPhotoDialogIndex] = useState<number | null>(null);
  const [isPatientPreviewOpen, setIsPatientPreviewOpen] = useState(false);
  const patientPreviewExercise = useMemo(() => fromBuilderExercise(exercise, {}), [exercise]);
  const [mediaIndex, setMediaIndex] = useState(0);
  const [isMediaFollowingText, setIsMediaFollowingText] = useState(true);
  const [focusedStep, setFocusedStep] = useState<number | null>(null);
  const [generatingIndex, setGeneratingIndex] = useState<number | null>(null);
  const [pendingPhoto, setPendingPhoto] = useState<PendingPhoto | null>(null);
  const [isSavingPhoto, setIsSavingPhoto] = useState(false);
  const [replacedPhotoCount, setReplacedPhotoCount] = useState(0);
  const [isDuplicateOpen, setIsDuplicateOpen] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const lastPhotoRequestRef = useRef<{ index: number; problems: string[]; note: string } | null>(null);

  const imageGeneration = useExerciseImageGeneration({ showSuccessToast: false });

  // ============================================
  // DERIVED
  // ============================================

  const photos = useMemo(() => (exercise.images ?? []).filter((url) => url.trim().length > 0), [exercise.images]);
  const allMediaUrls = useMemo(
    () => getMediaUrls([exercise.thumbnailUrl, exercise.imageUrl, ...(exercise.images ?? [])]),
    [exercise.thumbnailUrl, exercise.imageUrl, exercise.images]
  );
  const draftVideos = useMemo(() => normalizeVideoList(core.videos), [core.videos]);
  const hasVideo = Boolean(draftVideos.length > 0 || exercise.gifUrl);
  const patientHasVideo = hasPatientVideo({ videoUrl: draftVideos[0], gifUrl: exercise.gifUrl });

  const mediaItems = useMemo(
    () =>
      buildMediaItems({
        thumbnailUrl: exercise.thumbnailUrl,
        imageUrl: exercise.imageUrl,
        images: exercise.images,
        videoUrl: exercise.videoUrl,
        videos: draftVideos.length > 0 ? draftVideos : exercise.videos,
        gifUrl: exercise.gifUrl,
        title: core.name,
      }),
    [
      exercise.thumbnailUrl,
      exercise.imageUrl,
      exercise.images,
      exercise.videoUrl,
      exercise.videos,
      exercise.gifUrl,
      draftVideos,
      core.name,
    ]
  );

  const readingFocus = describeReadingFocus({
    focusedStep,
    steps: patient.steps ?? [],
    stepImages: patient.step_images,
    photos,
    description: patientLead,
    hasVideo,
  });
  const isFollowingText = stage === 'instruction' && isMediaFollowingText;
  const focusedMedia: FocusedMedia = isFollowingText
    ? resolveFocusedMedia(mediaItems, { isDescription: readingFocus.isDescription, photoUrl: readingFocus.photoUrl })
    : { kind: 'free' };
  const galleryItems = focusedMedia.kind === 'empty' ? [] : mediaItems;
  const galleryIndex =
    focusedMedia.kind === 'item' ? focusedMedia.index : focusedMedia.kind === 'empty' ? 0 : mediaIndex;

  const handleFocusStep = (stepIndex: number | null) => {
    setFocusedStep(stepIndex);
    setIsMediaFollowingText(true);
  };

  const handleGalleryIndexChange = (index: number) => {
    if (index === galleryIndex) return;
    setMediaIndex(index);
    if (isFollowingText) setIsMediaFollowingText(false);
  };

  const handlePreviewPhoto = (url: string) => {
    const index = mediaItems.findIndex((item) => item.kind === 'image' && item.src === getMediaUrl(url));
    if (index >= 0) handleGalleryIndexChange(index);
  };

  const mode = deriveExecutionMode(core);
  /** Rekord 3.3: sugestie liczone od zakresów z treści ćwiczenia, nie od ogólnych. */
  const exerciseRanges = useMemo(
    () => (isV33 ? exerciseRangesOf(enrichment.prescription) : undefined),
    [isV33, enrichment.prescription]
  );
  const parameterValues = useMemo(() => reviewValues(core), [core]);
  const evaluation = useMemo(
    () =>
      evaluateParameters({
        values: parameterValues,
        mode,
        side: core.side,
        acknowledged: parameterReview.acknowledged,
        acknowledgedSessionSeconds: parameterReview.acknowledgedSessionSeconds,
        timing: {
          tempo: core.tempo,
          duration: core.duration,
          restReps: core.restReps,
          preparationTime: core.preparationTime,
        },
        isV33,
        exerciseRanges,
      }),
    [
      exerciseRanges,
      parameterValues,
      mode,
      core.side,
      core.tempo,
      core.duration,
      core.restReps,
      core.preparationTime,
      parameterReview.acknowledged,
      parameterReview.acknowledgedSessionSeconds,
      isV33,
    ]
  );
  const descriptionNumbers = useMemo(
    () => (descriptionAcknowledged || isV33 ? [] : findHardcodedNumbers(core.patientDescription)),
    [descriptionAcknowledged, isV33, core.patientDescription]
  );
  const stopIfCount = countStopIfSymptoms(enrichment.safety?.stop_if);

  const stages = useMemo(
    () =>
      computeVerificationStages({
        name: core.name,
        patientDescription: core.patientDescription,
        therapistDescription: core.clinicalDescription,
        hasVideo: patientHasVideo,
        imageCount: allMediaUrls.length,
        hasPendingPhoto: pendingPhoto !== null,
        parameters: evaluation,
        descriptionNumberCount: descriptionNumbers.length,
        hasPendingProposal: proposal !== null,
        stopIfCount,
        v33: isV33 ? { stepCount: countFilledTexts(patient.steps) } : undefined,
      }),
    [
      isV33,
      patient.steps,
      core.name,
      core.patientDescription,
      core.clinicalDescription,
      patientHasVideo,
      allMediaUrls.length,
      pendingPhoto,
      evaluation,
      descriptionNumbers.length,
      proposal,
      stopIfCount,
    ]
  );

  const contentVersion = isV33 ? '3.3' : 'legacy';
  const [initialSnapshot] = useState(() => toChangeSnapshot(core, photos.length, enrichment, contentVersion));

  const changes = useMemo(
    () =>
      summarizeChanges(
        initialSnapshot,
        toChangeSnapshot(core, photos.length, enrichment, contentVersion),
        replacedPhotoCount
      ),
    [initialSnapshot, core, photos.length, enrichment, contentVersion, replacedPhotoCount]
  );

  // Zgłoszenia od fizjoterapeutów żyją w logu uwag (A1): otwarte to wpisy REPORTED po ostatnich poprawkach.
  const openReports = useMemo(
    () => openReportsFromLog(reviewLogData?.exerciseReviewNotes ?? []),
    [reviewLogData]
  );
  const latestReport = openReports[0] ?? null;

  // ============================================
  // NAVIGATION
  // ============================================

  const goToStage = useCallback((key: VerificationStageKey) => {
    setStage(key);
    if (key === 'instruction') setIsMediaFollowingText(true);
    setVisited((previous) => new Set([...previous, key]));
    rootRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, []);

  const leaveToNext = useCallback(() => {
    router.push(nextExerciseId ? buildDetailUrl(nextExerciseId) : listUrl);
  }, [buildDetailUrl, listUrl, nextExerciseId, router]);

  // Zamknięcie poprawek wewnętrznych dopisuje linię, po której wpisy REPORTED przestają być otwarte (ta sama
  // reguła w backendzie i w `openReportsFromLog`). Zamyka je decyzja w weryfikacji albo jawna akcja w banerze,
  // bo zgłoszone ćwiczenie jest zwykle już opublikowane i nie ma dla niego decyzji.
  const [completeInternalFixes, { loading: resolvingReports }] = useMutation(
    COMPLETE_INTERNAL_EXERCISE_FIXES_MUTATION,
    {
      refetchQueries: [
        { query: GET_VERIFICATION_STATS_QUERY },
        { query: GET_EXERCISE_REVIEW_NOTES_QUERY, variables: reviewLogQueryVariables },
        { query: GET_EXERCISE_REVIEW_WORKFLOW_QUERY, variables: { id: exercise.id } },
        GET_VERIFICATION_QUEUE_PAGE_QUERY,
        GET_VERIFICATION_QUEUE_NAVIGATOR_QUERY,
      ],
      awaitRefetchQueries: true,
    }
  );
  /** Po udanej decyzji: błąd zamknięcia nie cofa decyzji, ale nie może zniknąć po cichu. */
  const resolveReportsAfterDecision = useCallback(async () => {
    if (openReports.length === 0) return;
    try {
      await completeInternalFixes({ variables: { exerciseId: exercise.id } });
    } catch (error) {
      console.error('Błąd zamykania zgłoszeń:', error);
      toast.error(actionErrorMessage(error, 'Nie udało się zamknąć zgłoszeń. Zamknij je w banerze ćwiczenia.'));
    }
  }, [completeInternalFixes, exercise.id, openReports.length]);

  // ============================================
  // HANDLERS: parameters
  // ============================================

  const applyCoreUpdates = useCallback(
    (updates: CoreParameterUpdates) => {
      for (const [field, value] of Object.entries(updates) as [keyof CoreParameterUpdates, number | null][]) {
        setCoreField(field, value);
      }
    },
    [setCoreField]
  );

  const handleParameterChange = useCallback(
    (key: ParameterKey, value: number | null) => {
      applyCoreUpdates(toCoreUpdates(key, value, core));
      setParameterReview((previous) => markParameterEdited(previous, key));
    },
    [applyCoreUpdates, core]
  );

  /** Rekord 3.3: strona ciała to kolumna i `side.mode` naraz, żeby nie było dwóch prawd o stronie. */
  const handleParameterCoreFieldChange = useCallback(
    <K extends keyof ExerciseCoreDraft>(field: K, value: ExerciseCoreDraft[K]) => {
      setCoreField(field, value);
      if (field === 'side' && isV33) setEnrichmentPath('side', sideForColumn(enrichment.side, String(value)));
    },
    [setCoreField, setEnrichmentPath, isV33, enrichment.side]
  );

  const handleAcknowledge = useCallback(
    (key: AcknowledgeKey) => {
      setParameterReview((previous) => acknowledgeFinding(previous, key, evaluation.sessionSeconds));
    },
    [evaluation.sessionSeconds]
  );

  /** Suggestions are advice, not errors: the reviewer who knows the values are right accepts them in one click. */
  const handleAcknowledgeAll = useCallback(() => {
    setParameterReview((previous) => acknowledgeAllSuggestions(previous, evaluation));
    if (descriptionNumbers.length > 0) setDescriptionAcknowledged(true);
  }, [evaluation, descriptionNumbers.length]);

  // ============================================
  // HANDLERS: photos
  // ============================================

  const replacePhotoAt = useCallback(
    async (index: number, dataUrl: string) => {
      const previousUrl = photos[index];
      if (!previousUrl) return;
      setIsSavingPhoto(true);
      try {
        await flush();
        const nextImages = photos.map((url, imageIndex) => (imageIndex === index ? dataUrl : url));
        await updateExerciseDetails({ variables: { exerciseId: exercise.id, images: nextImages } });
        const savedImages = await reloadImages();
        const nextUrl = savedImages[index];
        if (nextUrl && nextUrl !== previousUrl) {
          setEnrichmentPath('patient.step_images', replaceLinkedImage(patient.step_images, previousUrl, nextUrl));
          if (!savedImages.includes(previousUrl)) {
            await deleteExerciseImage({ variables: { exerciseId: exercise.id, imageUrl: previousUrl } }).catch(
              () => undefined
            );
          }
        }
        setPendingPhoto(null);
        setReplacedPhotoCount((count) => count + 1);
        toast.success(`Zdjęcie ${index + 1} wymienione`);
      } catch (error) {
        console.error('Błąd wymiany zdjęcia:', error);
        toast.error('Nie udało się wymienić zdjęcia');
      } finally {
        setIsSavingPhoto(false);
      }
    },
    [
      deleteExerciseImage,
      exercise.id,
      flush,
      patient.step_images,
      photos,
      reloadImages,
      setEnrichmentPath,
      updateExerciseDetails,
    ]
  );

  const appendPhoto = useCallback(
    async (dataUrl: string) => {
      setIsSavingPhoto(true);
      try {
        const [header, base64Image = ''] = dataUrl.split(',');
        const contentType = /^data:([^;]+)/.exec(header ?? '')?.[1] ?? 'image/png';
        await uploadExerciseImage({ variables: { exerciseId: exercise.id, base64Image, contentType } });
        await reloadImages();
        setPendingPhoto(null);
        toast.success('Dodano zdjęcie');
      } catch (error) {
        console.error('Błąd dodawania zdjęcia:', error);
        toast.error('Nie udało się dodać zdjęcia');
      } finally {
        setIsSavingPhoto(false);
      }
    },
    [exercise.id, reloadImages, uploadExerciseImage]
  );

  const generatePhoto = useCallback(
    async (index: number, problems: string[], note: string) => {
      lastPhotoRequestRef.current = { index, problems, note };
      setPhotoDialogIndex(null);
      setGeneratingIndex(index);
      const corrections = [problems.length > 0 ? `Popraw: ${problems.join(', ')}.` : '', note]
        .filter(Boolean)
        .join(' ');
      const file = await imageGeneration.generate({
        exerciseName: core.name,
        exerciseDescription: [patientLead, corrections].filter(Boolean).join(' '),
        exerciseType: mode === 'hold' ? 'time' : 'reps',
      });
      setGeneratingIndex(null);
      if (!file) return;
      const previewUrl = await fileToDataUrl(file);
      setPendingPhoto({ index, previewUrl });
    },
    [core.name, patientLead, imageGeneration, mode]
  );

  const handleRetryPhoto = useCallback(() => {
    const last = lastPhotoRequestRef.current;
    if (last) void generatePhoto(last.index, last.problems, last.note);
  }, [generatePhoto]);

  const handleUploadOwnPhoto = useCallback(
    async (file: File) => {
      const index = photoDialogIndex;
      setPhotoDialogIndex(null);
      if (index == null) return;
      const photoError = validatePhotoFile(file);
      if (photoError) {
        toast.error(photoError);
        return;
      }
      await replacePhotoAt(index, await fileToDataUrl(file));
    },
    [photoDialogIndex, replacePhotoAt]
  );

  const handleAddPhotos = useCallback(
    async (fileList: FileList) => {
      const slots = Math.max(0, MAX_PHOTOS - photos.length);
      const accepted = Array.from(fileList)
        .filter((file) => {
          const photoError = validatePhotoFile(file);
          if (photoError) toast.error(photoError);
          return photoError === null;
        })
        .slice(0, slots);
      if (accepted.length === 0) return;
      setIsSavingPhoto(true);
      try {
        for (const file of accepted) {
          const dataUrl = await fileToDataUrl(file);
          await uploadExerciseImage({
            variables: { exerciseId: exercise.id, base64Image: dataUrl.split(',')[1] ?? '', contentType: file.type },
          });
        }
        await reloadImages();
        toast.success(accepted.length === 1 ? 'Dodano zdjęcie' : `Dodano zdjęcia: ${accepted.length}`);
      } catch (error) {
        console.error('Błąd dodawania zdjęć:', error);
        toast.error('Nie udało się dodać wszystkich zdjęć');
      } finally {
        setIsSavingPhoto(false);
      }
    },
    [exercise.id, photos.length, reloadImages, uploadExerciseImage]
  );

  const handleDeletePhoto = useCallback(
    async (url: string) => {
      setIsSavingPhoto(true);
      try {
        await deleteExerciseImage({ variables: { exerciseId: exercise.id, imageUrl: url } });
        const savedImages = await reloadImages();
        if (patient.step_images?.some((link) => link.url === url)) {
          setEnrichmentPath('patient.step_images', keepExistingImages(patient.step_images, savedImages));
        }
      } catch {
        toast.error('Nie udało się usunąć zdjęcia');
      } finally {
        setIsSavingPhoto(false);
      }
    },
    [deleteExerciseImage, exercise.id, patient.step_images, reloadImages, setEnrichmentPath]
  );

  // ============================================
  // HANDLERS: instruction proposal
  // ============================================

  const handleRequestProposal = useCallback(async () => {
    setIsGeneratingProposal(true);
    try {
      const response = await aiService.generateEnrichment({
        exerciseName: core.name,
        patientDescription: patientLead,
        clinicalDescription: therapistLead,
        type: mode === 'hold' ? 'time' : 'reps',
        tags: [...core.mainTags, ...core.additionalTags],
        existingEnrichmentJson: JSON.stringify(enrichment),
      });
      if (!response?.success || !response.enrichmentData) {
        toast.error('Agent nie przygotował propozycji. Spróbuj ponownie.');
        return;
      }
      const nextProposal = buildInstructionProposal(patient, toV3(response.enrichmentData).patient);
      if (!nextProposal) {
        toast.info('Agent nie ma nic nowego do dodania.');
        return;
      }
      setProposal(nextProposal);
    } finally {
      setIsGeneratingProposal(false);
    }
  }, [core, enrichment, mode, patient, patientLead, therapistLead]);

  // ============================================
  // HANDLERS: decisions
  // ============================================

  const isOrganization = organizationDecision !== undefined;
  // DEC-20261110-01: pola zespołu i AI rekordu 3.3 tylko w torze katalogu Fizjo. O torze decyduje trasa
  // (prop `organizationDecision`), a nie rola ani parametr adresu: w weryfikacji organizacji nie widzi ich nikt.
  const showTeamFields = canReviewExercises && !isOrganization;
  const organizationStatus = organizationDecision?.status;
  const canDecide = isOrganization
    ? canApproveOrganizationExercise(organizationStatus)
    : canDecideOnExercise(exercise.status);
  const canRequestChanges = isOrganization && canRequestOrganizationChanges(organizationStatus);
  const canArchive = isOrganization && canArchiveOrganizationExercise(organizationStatus);

  const handlePublish = useCallback(async () => {
    if (!canDecide || !stages.canPublish) return;
    setIsLeaving(true);
    if (organizationDecision) {
      try {
        await flushBeforeDecision();
        await organizationDecision.onApprove();
        toast.success('Ćwiczenie zweryfikowane w gabinecie');
        leaveToNext();
      } catch (error) {
        console.error('Błąd zatwierdzania w organizacji:', error);
        toast.error(actionErrorMessage(error, 'Nie udało się zatwierdzić ćwiczenia'));
        setIsLeaving(false);
      }
      return;
    }
    try {
      await flushBeforeDecision();
      await approveExercise({ variables: { exerciseId: exercise.id, reviewNotes: null } });
      toast.success('Zweryfikowane i opublikowane w Katalogu FiziYo');
      await resolveReportsAfterDecision();
      leaveToNext();
    } catch (error) {
      console.error('Błąd zatwierdzania:', error);
      toast.error(actionErrorMessage(error, 'Nie udało się zatwierdzić ćwiczenia'));
      setIsLeaving(false);
    }
  }, [
    approveExercise,
    canDecide,
    exercise.id,
    flushBeforeDecision,
    leaveToNext,
    organizationDecision,
    resolveReportsAfterDecision,
    stages.canPublish,
  ]);

  /**
   * „Odeślij do autora” i „Do poprawek wewnętrznych” działają od razu, bez modala (BW-FZ-125): treścią dla autora
   * są niewysłane uwagi z zakresem AUTHOR z panelu uwag; backend dopisuje linię rundy do logu.
   */
  const handleSendNotes = useCallback(
    async (target: ExerciseReviewNotesTarget) => {
      setIsLeaving(true);
      try {
        await flushBeforeDecision();
        await sendReviewNotes({ variables: { exerciseId: exercise.id, target } });
        toast.success(target === 'AUTHOR' ? 'Odesłane do autora' : 'Wysłane do poprawek wewnętrznych');
        leaveToNext();
      } catch (error) {
        console.error('Błąd wysyłania uwag:', error);
        toast.error(actionErrorMessage(error, 'Nie udało się wysłać uwag'));
        setIsLeaving(false);
      }
    },
    [exercise.id, flushBeforeDecision, leaveToNext, sendReviewNotes]
  );

  const handleArchive = useCallback(async () => {
    if (!organizationDecision || !canArchive) return;
    setIsLeaving(true);
    try {
      await flushBeforeDecision();
      await organizationDecision.onArchive();
      toast.success('Ćwiczenie zarchiwizowane');
      router.push(listUrl);
    } catch (error) {
      console.error('Błąd archiwizacji:', error);
      toast.error(actionErrorMessage(error, 'Nie udało się zarchiwizować ćwiczenia'));
      setIsLeaving(false);
    }
  }, [canArchive, flushBeforeDecision, listUrl, organizationDecision, router]);

  const handleMarkDuplicate = useCallback(
    async (target: DuplicateTarget) => {
      if (!canDecide) return;
      setIsLeaving(true);
      // The API reads the original ID from this established feedback format (SPEC-030).
      const notes = `To ćwiczenie jest już w bazie jako „${target.name}” (ID: ${target.id}).`;
      try {
        await flushBeforeDecision();
        const { data } = await rejectExercise({
          variables: { exerciseId: exercise.id, rejectionReason: 'POTENTIAL_DUPLICATE', notes },
        });
        if (data?.rejectExercise?.status !== 'ARCHIVED_GLOBAL') {
          toast.error('Serwer nie potwierdził wycofania zgłoszenia. Spróbuj ponownie.');
          setIsLeaving(false);
          return;
        }
        toast.success('Wycofano zgłoszenie do FiziYo jako duplikat');
        await resolveReportsAfterDecision();
        setIsDuplicateOpen(false);
        leaveToNext();
      } catch (error) {
        console.error('Błąd oznaczania duplikatu:', error);
        const originalError =
          CombinedGraphQLErrors.is(error) &&
          error.errors.find(
            ({ extensions }) =>
              extensions?.code === 'DUPLICATE_ORIGINAL_UNAVAILABLE' ||
              extensions?.code === 'DUPLICATE_ORIGINAL_NOTES_FULL' ||
              extensions?.code === 'DUPLICATE_SUBMISSION_UNAVAILABLE'
          );
        toast.error(
          originalError ? originalError.message : actionErrorMessage(error, 'Nie udało się oznaczyć duplikatu')
        );
        setIsLeaving(false);
      }
    },
    [canDecide, exercise.id, flushBeforeDecision, leaveToNext, rejectExercise, resolveReportsAfterDecision]
  );

  /** Poprawki zapisane w ćwiczeniu (zwykle opublikowanym): zespół zamyka zgłoszenia i zostaje na ekranie. */
  const handleResolveReports = useCallback(async () => {
    try {
      await flushBeforeDecision();
      await completeInternalFixes({ variables: { exerciseId: exercise.id } });
      toast.success(openReports.length > 1 ? 'Zgłoszenia zamknięte' : 'Zgłoszenie zamknięte');
    } catch (error) {
      console.error('Błąd zamykania zgłoszeń:', error);
      toast.error(actionErrorMessage(error, 'Nie udało się zamknąć zgłoszeń'));
    }
  }, [completeInternalFixes, exercise.id, flushBeforeDecision, openReports.length]);

  const handleSkip = useCallback(() => {
    flush().then(leaveToNext, (error: unknown) =>
      toast.error(actionErrorMessage(error, 'Nie udało się zapisać zmian'))
    );
  }, [flush, leaveToNext]);

  /** The back arrow leaves only after pending edits are saved; a refused or failed 3.3 save keeps the screen. */
  const handleBack = useCallback(() => {
    flush().then(
      () => router.push(listUrl),
      (error: unknown) => toast.error(actionErrorMessage(error, 'Nie udało się zapisać zmian'))
    );
  }, [flush, listUrl, router]);

  const handleSave = useCallback(() => {
    flush().then(
      () => toast.success('Zmiany zapisane'),
      (error: unknown) => toast.error(actionErrorMessage(error, 'Nie udało się zapisać zmian'))
    );
  }, [flush]);

  const stageHasIssues = (key: VerificationStageKey) =>
    key === 'decision' ? canDecide && !stages.canPublish : stages.issues[key].length > 0;
  const isPrimaryBlocked = stageHasIssues(stage);
  const stageHasOnlySuggestions = (key: VerificationStageKey) =>
    key === 'decision'
      ? stages.openStages.length > 0 && stages.openStages.every((open) => stages.suggestionOnlyStages.includes(open))
      : hasOnlySuggestions(stages.issues[key]);

  const handlePrimary = useCallback(() => {
    if (isPrimaryBlocked || isLeaving) return;
    if (stage === 'decision') {
      if (canDecide) void handlePublish();
      else handleSkip();
      return;
    }
    const nextStage = VERIFICATION_STAGES[VERIFICATION_STAGES.indexOf(stage) + 1];
    if (nextStage) goToStage(nextStage);
  }, [canDecide, goToStage, handlePublish, handleSkip, isLeaving, isPrimaryBlocked, stage]);

  const isPhotoDialogOpen = canEditPhotos && photoDialogIndex !== null;
  const isDialogOpen = isPhotoDialogOpen || isDuplicateOpen;

  useVerificationHotkeys({
    onApproveAndNext: handlePrimary,
    onSaveDraft: handleSave,
    enabled: !isDialogOpen,
  });

  // ============================================
  // VIEW MODEL
  // ============================================

  const sessionLine = `${parameterValues.sets ?? '–'} × ${
    mode === 'reps' ? (parameterValues.reps ?? '–') : `${parameterValues.hold ?? '–'} s`
  } · ${formatSessionDuration(evaluation.sessionSeconds, evaluation.sessionIsEstimate)}`;
  const photoLabel = pluralizePl(allMediaUrls.length, 'zdjęcie', 'zdjęcia', 'zdjęć');

  const { subs, hints } = buildStageCopy({
    stages,
    parameters: evaluation,
    hasPendingPhoto: canEditPhotos && pendingPhoto !== null,
    hasPendingProposal: proposal !== null,
    hasVideo: patientHasVideo,
    photoLabel,
    sessionLine,
    stopIfCount,
    canDecide,
    signerName: user?.fullName ?? 'Twoje konto',
    isV33,
    organization: isOrganization
      ? {
          statusLabel: getVerificationStatusBadge(
            { status: exercise.status, organizationVerificationStatus: organizationStatus },
            'organization'
          ).label,
        }
      : undefined,
  });

  const navItems: StageNavItem[] = VERIFICATION_STAGES.map((key) => {
    const hasIssues = stageHasIssues(key);
    let state: StageNavState = 'todo';
    if (key === stage) state = 'current';
    else if (visited.has(key)) state = hasIssues ? 'problem' : 'done';
    return {
      key,
      title: STAGE_TITLES[key],
      sub: subs[key],
      state,
      hasIssues,
      onlySuggestions: hasIssues && stageHasOnlySuggestions(key),
    };
  });

  const decisionRows: DecisionRow[] = [
    {
      key: 'material',
      title: STAGE_TITLES.material,
      summary: `${patientHasVideo ? 'Nagranie i ' : 'Bez nagrania, '}${photoLabel}`,
      changes: changes.material,
      issues: stages.issues.material,
    },
    {
      key: 'parameters',
      title: STAGE_TITLES.parameters,
      summary: `${buildPatientParameterLine(parameterValues, mode, core.side, isV33)} · ${formatSessionDuration(evaluation.sessionSeconds, evaluation.sessionIsEstimate)}`,
      changes: changes.parameters,
      issues: stages.issues.parameters,
    },
    {
      key: 'instruction',
      title: STAGE_TITLES.instruction,
      summary: [
        isV33 ? 'Podsumowanie' : 'Opis',
        pluralizePl(countFilledTexts(patient.steps), 'krok', 'kroki', 'kroków'),
        pluralizePl(countFilledTexts(patient.cues), 'wskazówka głosowa', 'wskazówki głosowe', 'wskazówek głosowych'),
        pluralizePl(countFilledMistakes(patient.mistakes), 'typowy błąd', 'typowe błędy', 'typowych błędów'),
      ].join(', '),
      changes: changes.instruction,
      issues: stages.issues.instruction,
    },
    {
      key: 'safety',
      title: STAGE_TITLES.safety,
      summary: [
        pluralizePl(stopIfCount, 'objaw przerwania', 'objawy przerwania', 'objawów przerwania'),
        pluralizePl(
          isV33
            ? readContraindicationTextsV33(enrichment).length
            : countFilledTexts(enrichment.therapist?.contraindications),
          'przeciwwskazanie',
          'przeciwwskazania',
          'przeciwwskazań'
        ),
        enrichment.safety?.requires_supervision ? 'tylko pod nadzorem' : '',
      ]
        .filter(Boolean)
        .join(' · '),
      changes: changes.safety,
      issues: stages.issues.safety,
    },
  ];

  const reportStage = latestReport ? reportStageFor(latestReport.reportReasonCategory) : null;
  const previousNotes = isOrganization ? exercise.orgReviewNotes : exercise.adminReviewNotes;
  const isBusy = isLeaving || approving || rejecting || Boolean(organizationDecision?.isBusy);

  let primaryLabel = PRIMARY_LABELS[stage];
  if (stage === 'decision' && !canDecide) primaryLabel = 'Gotowe, dalej';
  else if (stage === 'decision' && isOrganization) primaryLabel = 'Zatwierdź w gabinecie';

  const reviewLog = reviewLogData?.exerciseReviewNotes ?? [];
  const hasAuthorNotes =
    unsentAuthorNotes(reviewLog).length > 0 || Boolean(reviewLogAccessData?.exerciseReviewLogAccess.canSendToAuthor);
  // Weryfikator puli demo pisze uwagi przy swoich ćwiczeniach; pól zespołu (pochodzenie, audyt) nie widzi.
  const showNotesPanel = canVerifyCatalog || isOrganization;
  /** Docked notes panel takes ~370 px on the right, so material stacks above the stage instead of beside it. */
  const isNotesPanelDocked = showNotesPanel && isNotesPanelOpen;
  const secondary: FloatingBarAction[] = [];
  const canSendBack = isOrganization ? canRequestChanges : canDecide;
  // Backend odsyła do autora tylko ćwiczenie katalogu w PENDING_REVIEW; tor organizacji pilnuje tego w canRequestChanges.
  const sendBackBlockedHint =
    !isOrganization && exercise.status !== 'PENDING_REVIEW'
      ? 'Do autora wraca tylko ćwiczenie czekające na weryfikację'
      : hasAuthorNotes
        ? undefined
        : 'Dodaj uwagę dla autora w panelu uwag';
  if (canSendBack) {
    secondary.push({
      label: 'Odeślij do autora',
      // Tor organizacji zostawia stary lokator: ta sama akcja, teraz bez modala.
      testId: isOrganization ? 'org-verification-bar-request-changes-btn' : 'verification-bar-send-author-btn',
      onClick: () => void handleSendNotes('AUTHOR'),
      disabledHint: sendBackBlockedHint,
    });
  }
  if (!isOrganization && canVerifyCatalog) {
    secondary.push({
      label: 'Do poprawek wewnętrznych',
      testId: 'verification-bar-internal-fixes-btn',
      onClick: () => void handleSendNotes('INTERNAL_FIXES'),
      disabledHint: unsentReviewNotes(reviewLog).length > 0 ? undefined : 'Dodaj uwagę w panelu uwag',
    });
  }
  if (!isOrganization && canDecide) {
    secondary.push({
      label: 'To duplikat',
      testId: 'verification-bar-duplicate-btn',
      onClick: () => setIsDuplicateOpen(true),
    });
  }

  return (
    <PageSheet
      contentClassName="gap-5"
      className={isNotesPanelDocked ? 'lg:pr-[372px] xl:pr-[372px]' : undefined}
      data-testid={rootTestId}
    >
      <div ref={rootRef} className="scroll-mt-6" />

      <header className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="-ml-2"
          aria-label="Lista ćwiczeń"
          title="Lista ćwiczeń"
          onClick={handleBack}
          data-testid={backTestId}
        >
          <ArrowLeft />
        </Button>
        <VerificationExerciseName name={core.name} onChange={(value) => setCoreField('name', value)} />
        <Badge variant="secondary" className="shrink-0" data-testid="verification-destination-badge">
          {isOrganization ? 'Ćwiczenia gabinetu' : 'Katalog FiziYo'}
        </Badge>
        {queuePosition != null && queueTotal > 0 && (
          <span className="shrink-0 text-[13px] tabular-nums text-label-secondary">
            {queuePosition} z {queueTotal}
          </span>
        )}
        <span className="flex-1" />
        <SaveStatus status={form.saveStatus} />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setIsPatientPreviewOpen(true)}
          data-testid="verification-patient-preview-btn"
        >
          <Smartphone />
          Jak u pacjenta
        </Button>
        {canArchive && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => void handleArchive()}
            disabled={isBusy}
            data-testid="org-verification-archive-btn"
          >
            <Archive />
            Archiwizuj
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleSkip}
          disabled={isLeaving}
          data-testid="verification-skip-btn"
        >
          Odłóż na później
        </Button>
      </header>

      {form.hasSaveConflict && (
        <ExerciseSaveConflictNotice collisions={form.saveCollisions} onLoadCurrent={form.loadCurrentVersion} />
      )}

      {latestReport && reportStage && (
        <div
          className="flex flex-wrap items-start gap-3 rounded-2xl bg-status-warning-muted px-4 py-3"
          data-testid="verification-report-banner"
        >
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-status-warning font-bold text-card">
            !
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold text-foreground">
              Zgłoszenie od {latestReport.authorName || 'fizjoterapeuty'}: „{latestReport.body}”
            </p>
            <p className="text-[13px] text-label-secondary">
              {openReports.length > 1 ? `Otwarte zgłoszenia: ${openReports.length}. ` : ''}
              Poprawka zmieni to ćwiczenie we wszystkich planach pacjentów po publikacji.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => goToStage(reportStage)}
            data-testid="verification-report-go-btn"
          >
            Pokaż w etapie {STAGE_TITLES[reportStage]}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleResolveReports}
            disabled={resolvingReports || isLeaving}
            data-testid="verification-report-resolve-btn"
          >
            {openReports.length > 1 ? 'Poprawione, zamknij zgłoszenia' : 'Poprawione, zamknij zgłoszenie'}
          </Button>
        </div>
      )}

      {previousNotes && (
        <div
          className="flex items-start gap-2 rounded-2xl bg-status-warning-muted px-4 py-3"
          data-testid="verification-previous-notes"
        >
          <FileText className="mt-0.5 h-4 w-4 shrink-0 text-status-warning" />
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-status-warning">Poprzednie uwagi</p>
            <p className="text-[15px] text-foreground">{previousNotes}</p>
          </div>
        </div>
      )}

      <VerificationStageNav items={navItems} onSelect={goToStage} />

      <div
        className={cn(
          'grid grid-cols-1 gap-6',
          isNotesPanelDocked
            ? 'min-[1760px]:grid-cols-[minmax(260px,360px)_minmax(0,1fr)]'
            : 'lg:grid-cols-[minmax(260px,360px)_minmax(0,1fr)]'
        )}
      >
        <aside
          className={
            isNotesPanelDocked
              ? 'w-full max-w-[480px] min-[1760px]:sticky min-[1760px]:top-[104px] min-[1760px]:self-start'
              : 'lg:sticky lg:top-[104px] lg:self-start'
          }
          aria-label="Materiał ćwiczenia"
        >
          <MediaGallery
            items={galleryItems}
            title={core.name}
            layout="stage"
            aspectRatio={isNotesPanelDocked ? 'video' : 'portrait'}
            rootTestId="verification-media-panel"
            testIdPrefix="verification-media"
            selectedIndex={galleryIndex}
            onSelectedIndexChange={handleGalleryIndexChange}
            onSetVideoStart={(videoUrl, seconds) =>
              setCoreField('videos', setVideoStartInList(core.videos, videoUrl, seconds))
            }
          />
          {stage === 'instruction' && (
            <div
              aria-live="polite"
              className="mt-2.5 flex flex-col gap-1 rounded-[16px] bg-grouped-tertiary p-3"
              data-testid="verification-reading-focus"
            >
              <p className="text-[12px] font-semibold leading-4 text-tint">{readingFocus.label}</p>
              <p className="text-[15px] leading-[21px] text-foreground">{readingFocus.text}</p>
              {canEditPhotos && readingFocus.photoIndex !== null && (
                <Button
                  type="button"
                  variant="plain"
                  size="sm"
                  className="-ml-3 mt-1 self-start"
                  onClick={() => {
                    const photoIndex = readingFocus.photoIndex;
                    goToStage('material');
                    setPhotoDialogIndex(photoIndex);
                  }}
                  data-testid="verification-reading-focus-flag-btn"
                >
                  Zdjęcie nie pasuje do opisu
                </Button>
              )}
            </div>
          )}
        </aside>

        <div className="flex min-w-0 flex-col gap-4">
          {stage === 'material' && (
            <MaterialStage
              videos={core.videos}
              hasVideo={hasVideo}
              photos={photos}
              canEditPhotos={canEditPhotos}
              stepImages={patient.step_images}
              maxPhotos={MAX_PHOTOS}
              pendingPhoto={canEditPhotos ? pendingPhoto : null}
              generatingIndex={generatingIndex}
              isGenerating={imageGeneration.isGenerating}
              isSavingPhoto={isSavingPhoto}
              onVideosChange={(value) => setCoreField('videos', value)}
              onPreviewPhoto={handlePreviewPhoto}
              onReplacePhoto={setPhotoDialogIndex}
              onDeletePhoto={(url) => void handleDeletePhoto(url)}
              onAddPhotos={(files) => void handleAddPhotos(files)}
              onGeneratePhoto={() => setPhotoDialogIndex(photos.length)}
              onAcceptPending={() => {
                if (!pendingPhoto) return;
                if (pendingPhoto.index >= photos.length) void appendPhoto(pendingPhoto.previewUrl);
                else void replacePhotoAt(pendingPhoto.index, pendingPhoto.previewUrl);
              }}
              onRetryPending={handleRetryPhoto}
              onDiscardPending={() => setPendingPhoto(null)}
              contractFacts={contractFacts?.material}
            />
          )}

          {stage === 'parameters' && (
            <ParametersStage
              core={core}
              mode={mode}
              values={parameterValues}
              evaluation={evaluation}
              descriptionNumbers={descriptionNumbers}
              onValueChange={handleParameterChange}
              onAcknowledge={handleAcknowledge}
              onAcknowledgeAll={handleAcknowledgeAll}
              onFixDescription={() => {
                if (!isV33) setCoreField('patientDescription', replaceHardcodedNumbers(core.patientDescription));
              }}
              onAcknowledgeDescription={() => setDescriptionAcknowledged(true)}
              onCoreFieldChange={handleParameterCoreFieldChange}
              savedLoadLabel={form.savedLoadLabel}
              v33={
                isV33
                  ? {
                      sideDiffersFromDocument: sideColumnDiffersFromMode(core.side, enrichment.side?.mode ?? null),
                      enrichment,
                      onEnrichmentPathChange: setEnrichmentPath,
                      onSyncSide: () => setEnrichmentPath('side', sideForColumn(enrichment.side, core.side)),
                    }
                  : undefined
              }
            />
          )}

          {stage === 'instruction' && (
            <InstructionStage
              name={core.name}
              patientDescription={core.patientDescription}
              patient={patient}
              proposal={proposal}
              isGeneratingProposal={isGeneratingProposal}
              onCoreFieldChange={setCoreField}
              onPatientChange={setPatient}
              onRequestProposal={() => void handleRequestProposal()}
              onInsertProposal={() => {
                if (!proposal) return;
                setPatient(applyInstructionProposal(patient, proposal));
                setProposal(null);
              }}
              onDismissProposal={() => setProposal(null)}
              focusedStep={focusedStep}
              onFocusStep={handleFocusStep}
              v33={
                contractFacts
                  ? { enrichment, onEnrichmentPathChange: setEnrichmentPath, facts: contractFacts.instruction }
                  : undefined
              }
            />
          )}

          {stage === 'safety' && (
            <SafetyStage
              enrichment={enrichment}
              therapistDescription={core.clinicalDescription}
              onTherapistDescriptionChange={(value) => setCoreField('clinicalDescription', value)}
              onEnrichmentPathChange={setEnrichmentPath}
              v33={
                contractFacts
                  ? { safetyFacts: contractFacts.safety, therapistFacts: contractFacts.therapist }
                  : undefined
              }
            />
          )}

          {stage === 'decision' && (
            <>
              <DecisionStage rows={decisionRows} onGoToStage={goToStage} onAcceptSuggestions={handleAcknowledgeAll} />
              {(!isV33 || showTeamFields) && (
                <ExtraContentSection
                  enrichment={enrichment}
                  core={{ audioCue: core.audioCue, notes: core.notes }}
                  onEnrichmentPathChange={setEnrichmentPath}
                  onCoreFieldChange={setCoreField}
                  groups={isV33 ? EXTRA_CONTENT_GROUPS_V33 : undefined}
                />
              )}
              {contractFacts && (
                <ContractFacts
                  title="Pochodzenie i klasyfikacja"
                  facts={[...contractFacts.classification, ...(showTeamFields ? contractFacts.team : [])]}
                  hint="Tylko do odczytu. Kody ze słownika; przychodzą z importu paczki treści i nie zmienisz ich tutaj ani w formularzu ćwiczenia."
                  collapsible
                  data-testid="verification-contract-facts"
                />
              )}
              {organizationId && (
                <RelatedExercisesSection
                  organizationId={organizationId}
                  exerciseId={exercise.id}
                  testIdPrefix="verification-related"
                />
              )}
            </>
          )}
        </div>
      </div>

      {showNotesPanel && (
        <ReviewNotesPanel
          key={exercise.id}
          exerciseId={exercise.id}
          context={{ key: stage, label: STAGE_TITLES[stage] }}
          track={reviewLogTrack}
          onOpenChange={setIsNotesPanelOpen}
        />
      )}

      <VerificationFloatingBar
        hint={hints[stage]}
        isBlocked={isPrimaryBlocked}
        acceptSuggestions={
          isPrimaryBlocked && stageHasOnlySuggestions(stage) ? { onClick: handleAcknowledgeAll } : undefined
        }
        primaryLabel={primaryLabel}
        onPrimary={handlePrimary}
        isBusy={isBusy}
        secondary={secondary}
        isNarrow={isNotesPanelDocked}
      />

      <PhotoReplaceDialog
        open={isPhotoDialogOpen}
        photoLabel={photoDialogIndex !== null ? `zdjęcie ${photoDialogIndex + 1}` : ''}
        isNew={photoDialogIndex !== null && photoDialogIndex >= photos.length}
        isGenerating={imageGeneration.isGenerating}
        imageStyle={imageGeneration.imageStyle}
        onImageStyleChange={imageGeneration.setImageStyle}
        onOpenChange={(open) => {
          if (!open) setPhotoDialogIndex(null);
        }}
        onGenerate={(problems, note) => {
          if (photoDialogIndex !== null) void generatePhoto(photoDialogIndex, problems, note);
        }}
        onUploadOwn={(file) => void handleUploadOwnPhoto(file)}
      />

      <DuplicateDialog
        open={isDuplicateOpen}
        exerciseId={exercise.id}
        exerciseName={core.name}
        isSubmitting={rejecting || isLeaving}
        onOpenChange={setIsDuplicateOpen}
        onConfirm={(target) => void handleMarkDuplicate(target)}
      />
      <PatientPreviewDialog
        open={isPatientPreviewOpen}
        onOpenChange={setIsPatientPreviewOpen}
        exercise={patientPreviewExercise}
        testIdPrefix="verification-patient-preview"
      />
    </PageSheet>
  );
}
