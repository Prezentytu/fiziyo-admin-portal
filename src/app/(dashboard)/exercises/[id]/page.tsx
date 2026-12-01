'use client';

import { Fragment, use, useState, useCallback, useMemo, useRef } from 'react';
import { useQuery, useMutation, useApolloClient } from '@apollo/client/react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Trash2,
  Clock,
  Dumbbell,
  FolderPlus,
  MoreHorizontal,
  Sparkles,
  Plus,
  ExternalLink,
  Rocket,
  AlertCircle,
  Globe,
  RefreshCw,
  Copy,
  Flag,
  Loader2,
  Pencil,
  Check,
  Smartphone,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { useTrashToast } from '@/features/trash/useTrashToast';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { LoadingState } from '@/components/shared/LoadingState';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { ExerciseParametersPanel } from '@/features/exercises/ExerciseParametersPanel';
import { ExerciseEditor } from '@/features/exercises/ExerciseEditor';
import { ExerciseExecutionSteps } from '@/features/exercises/ExerciseExecutionSteps';
import { ExerciseAudioCues } from '@/features/exercises/ExerciseAudioCues';
import { RelatedExercisesSection } from '@/features/exercises/RelatedExercisesSection';
import {
  PatientLeadSection,
  PatientExtrasSection,
  SafetySection,
  TherapistSection,
  MetadataSection,
  readViewDocument,
} from '@/features/exercises/ExerciseDetailSections';
import { ExerciseVideosField } from '@/features/exercises/ExerciseVideosField';
import { setVideoStartInList } from '@/utils/exerciseVideos';
import { CreateSetWizard } from '@/features/exercise-sets';
import { SubmitToGlobalDialog } from '@/features/exercises/SubmitToGlobalDialog';
import { SubmitToOrganizationDialog } from '@/features/exercises/SubmitToOrganizationDialog';
import { FeedbackBanner } from '@/features/exercises/FeedbackBanner';
import { resolveExerciseReviewFeedback } from '@/features/exercises/utils/resolveExerciseReviewFeedback';
import { duplicateReviewReason } from '@/features/exercises/utils/duplicateReviewReason';
import { ExerciseReviewLogSection } from '@/features/exercises/ExerciseReviewLogSection';
import { ReportExerciseDialog } from '@/features/exercises/ReportExerciseDialog';
import { ContentGapsNotice, listExerciseContentGaps } from '@/features/exercises/ContentGapsNotice';
import { canReportExerciseIssue } from '@/features/exercises/utils/exerciseReportRouting';
import { MediaGallery, buildMediaItems } from '@/components/shared';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { fromBuilderExercise, normalizeExerciseFieldValues } from '@/components/shared/exercise';
import { PatientPreviewDialog } from '@/components/shared/exercise/patient-preview/PatientPreviewDialog';

import {
  GET_EXERCISE_BY_ID_QUERY,
  GET_GLOBAL_SUBMISSION_REVIEW_QUERY,
  GET_ORGANIZATION_EXERCISES_QUERY,
  GET_ORGANIZATION_EXERCISE_NAMES_QUERY,
} from '@/graphql/queries/exercises.queries';
import type { GlobalSubmissionReviewResponse } from '@/graphql/types/exercise.types';
import { GET_EXERCISE_TAGS_BY_ORGANIZATION_QUERY } from '@/graphql/queries/exerciseTags.queries';
import { GET_TAG_CATEGORIES_BY_ORGANIZATION_QUERY } from '@/graphql/queries/tagCategories.queries';
import {
  DELETE_EXERCISE_MUTATION,
  UPDATE_EXERCISE_MUTATION,
  UPLOAD_EXERCISE_IMAGE_MUTATION,
  DELETE_EXERCISE_IMAGE_MUTATION,
  SUBMIT_FOR_ORGANIZATION_REVIEW_MUTATION,
  SUBMIT_TO_GLOBAL_REVIEW_MUTATION,
  RESUBMIT_FROM_ORIGINAL_MUTATION,
  CREATE_EXERCISE_MUTATION,
} from '@/graphql/mutations/exercises.mutations';
import { useExerciseEditorForm } from '@/features/exercises/useExerciseEditorForm';
import {
  MEDIA_PERSISTED_SAVE_HINT,
  resolveExerciseDetailSaveBarKind,
} from '@/features/exercises/utils/exerciseDetailSaveBar';
import type { ExerciseEnrichmentData } from '@/graphql/types/exerciseEnrichment.types';
import { createTagsMap, mapExerciseTagsToObjects } from '@/utils/tagUtils';
import { useExerciseImageGeneration } from '@/features/exercises/useExerciseImageGeneration';
import { MAX_EXERCISE_IMAGES } from '@/features/exercises/utils/exerciseMedia';
import { ExerciseDetailMediaEditor } from '@/features/exercises/ExerciseDetailMediaEditor';
import { useOrganization } from '@/contexts/OrganizationContext';
import type { ExerciseByIdResponse, ExerciseTagsResponse, TagCategoriesResponse } from '@/types/apollo';
import {
  buildEnrichmentUpdateVariables,
  fetchCurrentEnrichmentData,
  isExerciseSaveAuthError,
} from '@/features/exercises/utils/buildEnrichmentUpdateVariables';
import { getNextExerciseCopyName } from '@/features/exercises/utils/getNextExerciseCopyName';
import { buildDuplicateExerciseVariables } from '@/features/exercises/utils/buildDuplicateExerciseVariables';
import { isDuplicateAllowed, useExerciseAvailability } from '@/hooks/useExerciseAvailability';
import { DemoReleaseButton } from '@/features/exercises/DemoReleaseButton';
import { canReleaseFromDemoPool } from '@/features/exercises/utils/demoRelease';
import {
  canShowExerciseDelete,
  resolveExerciseDetailMenuGroups,
  type ExerciseDetailMenuItem,
} from '@/features/exercises/utils/exerciseDetailMenu';
import { normalizeExerciseType } from '@/utils/exerciseEnums';
import { canOpenVideoOutsidePortal } from '@/utils/videoEmbed';
import { calculateExerciseTotalSeconds, formatExerciseDuration } from '@/utils/exerciseTime';
import { verificationCopy } from '@/features/verification/verificationCopy';
import { hasPatientVideo } from '@/features/verification/utils/verificationStages';
import { useSystemRole } from '@/hooks/useSystemRole';
import { useStickyColumnTop } from '@/hooks/useStickyColumnTop';
import { ORG_VERIFICATION_REFETCH_QUERIES } from '@/hooks/useOrganizationVerificationRealtime';
import { PageSheet } from '@/components/shared/page';

interface ExerciseDetailPageProps {
  params: Promise<{ id: string }>;
}

export default function ExerciseDetailPage({ params }: ExerciseDetailPageProps) {
  const { id } = use(params);
  const router = useRouter();
  const { canReviewExercises, isSiteAdmin, isSiteSuperAdmin } = useSystemRole();
  const { currentOrganization } = useOrganization();
  const [isEditMode, setIsEditMode] = useState(false);
  // Pasek zapisu w edycji zabiera dół okna; kolumna mediów ma się zmieścić nad nim.
  const mediaColumn = useStickyColumnTop<HTMLDivElement>({ gap: 24, bottomReserve: isEditMode ? 80 : 0 });
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const trashToast = useTrashToast();
  const [uploadingImage, setUploadingImage] = useState(false);
  const {
    generate: generateAiImage,
    isGenerating: isGeneratingAiImage,
    imageStyle,
    setImageStyle,
  } = useExerciseImageGeneration({ showSuccessToast: false });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const apolloClient = useApolloClient();
  const [isCreateSetWizardOpen, setIsCreateSetWizardOpen] = useState(false);
  const [isPatientPreviewOpen, setIsPatientPreviewOpen] = useState(false);
  const [isSubmitToGlobalDialogOpen, setIsSubmitToGlobalDialogOpen] = useState(false);
  const [isSubmitToOrganizationDialogOpen, setIsSubmitToOrganizationDialogOpen] = useState(false);
  const [isReportDialogOpen, setIsReportDialogOpen] = useState(false);
  const [mediaPersistNotice, setMediaPersistNotice] = useState<string | null>(null);

  const organizationId = currentOrganization?.organizationId;

  const { data, loading, error } = useQuery(GET_EXERCISE_BY_ID_QUERY, {
    variables: { id },
    fetchPolicy: 'cache-and-network',
  });
  // Rekord puli demo ma cudze media; kopia do gabinetu jest niedostępna dla demo i dopóki dostępność jest nieznana
  // (ładowanie, błąd sieci). API bez pola (sprzed fizjo-app#388) nie ma rekordów demo: kopia działa jak dotąd.
  const availabilityState = useExerciseAvailability(id);
  const canDuplicate = isDuplicateAllowed(availabilityState);
  const availabilityPending = availabilityState.status === 'loading' || availabilityState.status === 'error';
  const { data: organizationExercisesData } = useQuery(GET_ORGANIZATION_EXERCISE_NAMES_QUERY, {
    variables: { organizationId },
    skip: !organizationId,
  });

  const { data: tagsData } = useQuery(GET_EXERCISE_TAGS_BY_ORGANIZATION_QUERY, {
    variables: { organizationId },
    skip: !organizationId,
  });

  const { data: categoriesData } = useQuery(GET_TAG_CATEGORIES_BY_ORGANIZATION_QUERY, {
    variables: { organizationId },
    skip: !organizationId,
  });

  const [updateExercise] = useMutation(UPDATE_EXERCISE_MUTATION);
  const [uploadExerciseImage] = useMutation(UPLOAD_EXERCISE_IMAGE_MUTATION);
  const [deleteExerciseImage] = useMutation(DELETE_EXERCISE_IMAGE_MUTATION);

  const [deleteExercise, { loading: deleting }] = useMutation(DELETE_EXERCISE_MUTATION, {
    refetchQueries: [GET_ORGANIZATION_EXERCISES_QUERY, GET_ORGANIZATION_EXERCISE_NAMES_QUERY],
  });

  const [submitToGlobalReview, { loading: submittingToGlobal }] = useMutation(SUBMIT_TO_GLOBAL_REVIEW_MUTATION, {
    refetchQueries: [{ query: GET_EXERCISE_BY_ID_QUERY, variables: { id } }],
  });
  const [submitForOrganizationReview, { loading: submittingToOrganization }] = useMutation(
    SUBMIT_FOR_ORGANIZATION_REVIEW_MUTATION,
    {
      refetchQueries: [{ query: GET_EXERCISE_BY_ID_QUERY, variables: { id } }, ...ORG_VERIFICATION_REFETCH_QUERIES],
    }
  );

  const [resubmitFromOriginal, { loading: resubmitting }] = useMutation(RESUBMIT_FROM_ORIGINAL_MUTATION, {
    refetchQueries: [{ query: GET_EXERCISE_BY_ID_QUERY, variables: { id } }],
  });
  const [createExercise, { loading: duplicating }] = useMutation(CREATE_EXERCISE_MUTATION, {
    refetchQueries: [GET_ORGANIZATION_EXERCISES_QUERY, GET_ORGANIZATION_EXERCISE_NAMES_QUERY],
  });

  const rawExercise = (data as ExerciseByIdResponse)?.exerciseById;
  const archivedSubmissionId =
    rawExercise?.scope === 'ORGANIZATION' && rawExercise.globalSubmissionStatus === 'ARCHIVED_GLOBAL'
      ? rawExercise.globalSubmissionId
      : null;
  const { data: submissionReviewData } = useQuery<GlobalSubmissionReviewResponse>(GET_GLOBAL_SUBMISSION_REVIEW_QUERY, {
    variables: { id: archivedSubmissionId },
    skip: !archivedSubmissionId,
  });
  const organizationExerciseNames = (
    (organizationExercisesData as { organizationExercises?: { name?: string | null }[] } | undefined)
      ?.organizationExercises ?? []
  )
    .map((organizationExercise) => organizationExercise.name?.trim())
    .filter((name): name is string => Boolean(name));
  const tags = (tagsData as ExerciseTagsResponse)?.exerciseTags || [];
  const categories = (categoriesData as TagCategoriesResponse)?.tagsByOrganizationId || [];

  const tagsMap = createTagsMap(tags, categories);
  const exercise = rawExercise ? mapExerciseTagsToObjects(rawExercise, tagsMap) : null;
  // Telefon „Jak u pacjenta”: ostatnia zapisana wersja; nowy obiekt tylko po zmianie rekordu z serwera.
  const patientPreviewExercise = useMemo(
    () => (rawExercise ? fromBuilderExercise(mapExerciseTagsToObjects(rawExercise, tagsMap), {}) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- tagsMap powstaje na każdym renderze; dane tagów zmieniają się razem z odpowiedziami zapytań
    [rawExercise, tagsData, categoriesData]
  );

  // ============================================
  // SINGLE FORM MODEL (core + v3) — coordinated save, dirty tracking
  // ============================================

  const updateCore = useCallback(
    async (variables: Record<string, unknown>) => {
      await updateExercise({ variables: { exerciseId: id, ...variables } });
    },
    [id, updateExercise]
  );

  const updateEnrichment = useCallback(
    async (payload: ExerciseEnrichmentData) => {
      await updateExercise({
        variables: buildEnrichmentUpdateVariables(id, payload),
      });
    },
    [id, updateExercise]
  );

  const handleSaved = useCallback(() => {
    toast.success('Zmiany zostały zapisane');
    setIsEditMode(false);
    setMediaPersistNotice(null);
    void apolloClient.refetchQueries({ include: [GET_EXERCISE_BY_ID_QUERY] });
  }, [apolloClient]);

  const handleSaveError = useCallback((error?: unknown) => {
    if (error && isExerciseSaveAuthError(error)) {
      toast.error('Brak uprawnień do zapisu tych zmian');
      return;
    }
    toast.error('Nie udało się zapisać zmian');
  }, []);

  const fetchCurrentEnrichment = useCallback(() => fetchCurrentEnrichmentData(apolloClient, id), [apolloClient, id]);

  const exerciseEditorForm = useExerciseEditorForm({
    source: rawExercise,
    updateCore,
    updateEnrichment,
    fetchCurrentEnrichment,
    onSaved: handleSaved,
    onError: handleSaveError,
  });
  const {
    core,
    enrichment,
    setCoreField,
    setEnrichmentPath,
    isDirty,
    isCoreFieldDirty,
    isPathDirty,
    saveStatus,
    save,
    reset,
  } = exerciseEditorForm;

  const handleDelete = async () => {
    try {
      await deleteExercise({ variables: { exerciseId: id } });
      trashToast.exerciseDeleted({ id, name: exercise?.name ?? '' }, () => router.push(`/exercises/${id}`));
      router.push('/exercises');
    } catch (err) {
      console.error('Błąd podczas usuwania:', err);
      toast.error('Nie udało się usunąć ćwiczenia');
    }
  };

  const handleAddToSet = () => setIsCreateSetWizardOpen(true);

  const handleSubmitToGlobal = async (exerciseId: string) => {
    try {
      await submitToGlobalReview({ variables: { exerciseId } });
      toast.success('Ćwiczenie zostało zgłoszone do weryfikacji');
    } catch (err) {
      console.error('Błąd podczas zgłaszania:', err);
      toast.error('Nie udało się zgłosić ćwiczenia do weryfikacji');
    }
  };

  const handleResubmit = async () => {
    try {
      await resubmitFromOriginal({ variables: { originalExerciseId: id } });
      toast.success('Ćwiczenie zostało ponownie zgłoszone do weryfikacji');
    } catch (err) {
      console.error('Błąd podczas ponownego zgłaszania:', err);
      toast.error('Nie udało się ponownie zgłosić ćwiczenia');
    }
  };

  const handleSubmitToOrganization = async (exerciseId: string) => {
    try {
      await submitForOrganizationReview({ variables: { exerciseId } });
      toast.success('Ćwiczenie zostało zgłoszone do weryfikacji organizacyjnej');
      setIsSubmitToOrganizationDialogOpen(false);
    } catch (err) {
      console.error('Błąd podczas zgłaszania organizacyjnego:', err);
      toast.error('Nie udało się zgłosić ćwiczenia do weryfikacji organizacyjnej');
    }
  };

  const handleDuplicateExercise = async () => {
    if (!organizationId || !exercise || !canDuplicate) return;

    const duplicatedExerciseName = getNextExerciseCopyName(exercise.name, organizationExerciseNames);

    try {
      const result = await createExercise({
        variables: buildDuplicateExerciseVariables({
          organizationId,
          source: exercise,
          name: duplicatedExerciseName,
        }),
      });

      const duplicatedExerciseId = (result.data as { createExercise?: { id?: string } } | undefined)?.createExercise
        ?.id;

      toast.success('Kopia ćwiczenia została utworzona', {
        description: `Nowe ćwiczenie: "${duplicatedExerciseName}"`,
        action: duplicatedExerciseId
          ? {
              label: 'Zobacz kopię',
              onClick: () => router.push(`/exercises/${duplicatedExerciseId}`),
            }
          : undefined,
      });
      if (duplicatedExerciseId) {
        router.push(`/exercises/${duplicatedExerciseId}`);
      }
    } catch (err) {
      console.error('Błąd podczas duplikowania ćwiczenia:', err);
      toast.error('Nie udało się utworzyć kopii ćwiczenia');
    }
  };

  // ============================================
  // MEDIA HANDLERS
  // ============================================

  const fileToBase64 = useCallback((file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const result = reader.result as string;
        resolve(result.split(',')[1] ?? '');
      };
      reader.onerror = reject;
    });
  }, []);

  const handleImageFileChange = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;

      const currentCount = exercise?.images?.length ?? 0;
      if (currentCount >= MAX_EXERCISE_IMAGES) {
        toast.error(`Maksymalna liczba zdjęć to ${MAX_EXERCISE_IMAGES}`);
        return;
      }

      setUploadingImage(true);
      try {
        const base64Image = await fileToBase64(file);
        await uploadExerciseImage({ variables: { exerciseId: id, base64Image, contentType: file.type } });
        await apolloClient.refetchQueries({ include: [GET_EXERCISE_BY_ID_QUERY] });
        toast.success('Zdjęcie zapisane od razu. Przycisk Zapisz dotyczy pozostałych pól.');
        setMediaPersistNotice(MEDIA_PERSISTED_SAVE_HINT);
      } catch (err) {
        console.error('[ExerciseDetail] Image upload failed:', err);
        toast.error('Nie udało się dodać zdjęcia');
      } finally {
        setUploadingImage(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    },
    [exercise, id, uploadExerciseImage, fileToBase64, apolloClient]
  );

  const handleDeleteImage = useCallback(
    async (imageUrl: string) => {
      setUploadingImage(true);
      try {
        await deleteExerciseImage({ variables: { exerciseId: id, imageUrl } });
        await apolloClient.refetchQueries({ include: [GET_EXERCISE_BY_ID_QUERY] });
        toast.success('Zdjęcie zostało usunięte');
        setMediaPersistNotice('Zmiana zdjęć zapisana od razu — nie wymaga przycisku Zapisz');
      } catch (err) {
        console.error('[ExerciseDetail] Image delete failed:', err);
        toast.error('Nie udało się usunąć zdjęcia');
      } finally {
        setUploadingImage(false);
      }
    },
    [id, deleteExerciseImage, apolloClient]
  );

  const handleAIGenerateImage = useCallback(async () => {
    if (!exercise?.name?.trim()) {
      toast.error('Brak nazwy ćwiczenia do generowania obrazu');
      return;
    }

    const currentCount = exercise.images?.length ?? 0;
    if (currentCount >= MAX_EXERCISE_IMAGES) {
      toast.error(`Maksymalna liczba zdjęć to ${MAX_EXERCISE_IMAGES}`);
      return;
    }

    const description = [exercise.patientDescription, exercise.description].filter(Boolean).join(' ');
    const generatedFile = await generateAiImage({
      exerciseName: exercise.name,
      exerciseDescription: description,
      exerciseType: normalizeExerciseType(exercise.type) ?? 'reps',
      style: imageStyle,
    });

    if (!generatedFile) {
      return;
    }

    setUploadingImage(true);
    try {
      const base64Image = await fileToBase64(generatedFile);
      await uploadExerciseImage({
        variables: { exerciseId: id, base64Image, contentType: generatedFile.type || 'image/png' },
      });
      await apolloClient.refetchQueries({ include: [GET_EXERCISE_BY_ID_QUERY] });
      toast.success('Zdjęcie AI zapisane od razu. Przycisk Zapisz dotyczy pozostałych pól.');
      setMediaPersistNotice(MEDIA_PERSISTED_SAVE_HINT);
    } catch (err) {
      console.error('[ExerciseDetail] AI image upload failed:', err);
      toast.error('Nie udało się zapisać wygenerowanego zdjęcia');
    } finally {
      setUploadingImage(false);
    }
  }, [exercise, id, uploadExerciseImage, fileToBase64, apolloClient, generateAiImage, imageStyle]);

  if (loading && !exercise) {
    return (
      <div className="space-y-6">
        <LoadingState type="text" count={3} />
      </div>
    );
  }

  if (error || !exercise) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 py-16">
        <div className="h-16 w-16 rounded-2xl bg-surface-light flex items-center justify-center">
          <Dumbbell className="h-8 w-8 text-muted-foreground" />
        </div>
        <p className="text-destructive">{error ? `Błąd: ${error.message}` : 'Nie znaleziono ćwiczenia'}</p>
        <Button
          variant="outline"
          onClick={() => router.push('/exercises')}
          data-testid="exercise-detail-error-back-btn"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Wróć do listy
        </Button>
      </div>
    );
  }

  const mediaItems = buildMediaItems({
    thumbnailUrl: exercise.thumbnailUrl,
    imageUrl: exercise.imageUrl,
    images: exercise.images,
    videoUrl: exercise.videoUrl,
    // While editing, the gallery plays the draft list so a start marker set under the video shows at once.
    videos: isEditMode ? core.videos : exercise.videos,
    gifUrl: exercise.gifUrl,
    title: exercise.name,
  });
  const imageItemsCount = mediaItems.filter((item) => item.kind === 'image').length;

  const canSubmitToGlobal = exercise.scope === 'ORGANIZATION' && !exercise.globalSubmissionId;
  const canSubmitToOrganization =
    exercise.scope === 'ORGANIZATION' &&
    (exercise.organizationVerificationStatus === 'NOT_SUBMITTED' ||
      exercise.organizationVerificationStatus === 'ORG_CHANGES_REQUESTED');

  const isGlobalExercise = exercise.scope === 'GLOBAL';
  const hasGlobalSubmission = !!exercise.globalSubmissionId;
  const isPendingReview = exercise.status === 'PENDING_REVIEW';
  const isChangesRequested = exercise.status === 'CHANGES_REQUESTED';
  const isGlobalSubmissionArchived =
    exercise.scope === 'ORGANIZATION' && exercise.globalSubmissionStatus === 'ARCHIVED_GLOBAL';
  const isSubmittedToGlobal = hasGlobalSubmission && exercise.scope === 'ORGANIZATION' && !isGlobalSubmissionArchived;
  const canResubmit = isChangesRequested && hasGlobalSubmission && !isGlobalSubmissionArchived;
  const submissionReview = submissionReviewData?.exerciseById;
  const withdrawalReason =
    submissionReview &&
    submissionReview.id === archivedSubmissionId &&
    submissionReview.sourceOrganizationExerciseId === exercise.id &&
    submissionReview.status === 'ARCHIVED_GLOBAL'
      ? duplicateReviewReason(submissionReview.adminReviewNotes)
      : null;
  const reviewFeedback = resolveExerciseReviewFeedback(exercise);

  const normalizedFields = normalizeExerciseFieldValues(exercise);

  const totalExerciseTime = calculateExerciseTotalSeconds({
    sets: normalizedFields.sets ?? 0,
    duration: normalizedFields.duration,
    reps: normalizedFields.reps,
    executionTime: normalizedFields.executionTime,
    restSets: normalizedFields.restSets,
    restReps: normalizedFields.restReps,
    preparationTime: normalizedFields.preparationTime,
    tempo: normalizedFields.tempo ?? undefined,
    side: normalizedFields.side ?? undefined,
    type: exercise.type,
    alternatingPerSide: normalizedFields.alternatingPerSide,
  });

  const exerciseDurationSummary =
    totalExerciseTime.seconds > 0
      ? {
          label: 'Czas trwania ćwiczenia',
          value: formatExerciseDuration(totalExerciseTime.seconds, totalExerciseTime.isEstimate),
          tooltip: 'Szacowany łączny czas całego ćwiczenia (wszystkie serie + przerwy + przygotowanie).',
        }
      : undefined;

  const audioCue = (exercise as { audioCue?: string }).audioCue || '';
  const contentGaps = listExerciseContentGaps({
    exercise,
    enrichment,
    hasVideo: hasPatientVideo(exercise),
    imageCount: imageItemsCount,
  });
  const readEnrichment = readViewDocument(rawExercise?.enrichmentData, enrichment);

  const isPendingOrganizationReview = exercise.organizationVerificationStatus === 'PENDING_ORG_REVIEW';
  const isLocked = isGlobalExercise || isPendingReview || isPendingOrganizationReview;
  const isEditing = isEditMode && !isLocked;
  const canReportIssue = canReportExerciseIssue({ scope: exercise.scope });
  const hasSecondaryHeroAction = canReportIssue || !isLocked;
  const canEditMedia = isEditing;

  const handleToggleEdit = () => {
    if (isEditing) {
      reset();
      setMediaPersistNotice(null);
      setIsEditMode(false);
    } else {
      setIsEditMode(true);
    }
  };

  const handleCancelEdit = () => {
    reset();
    setMediaPersistNotice(null);
    setIsEditMode(false);
  };

  const saveBarKind = resolveExerciseDetailSaveBarKind({
    saveStatus,
    isDirty,
    hasMediaPersistNotice: Boolean(mediaPersistNotice),
  });

  const menuGroups = resolveExerciseDetailMenuGroups({
    showDuplicate: canDuplicate || availabilityPending,
    canOpenVideo: canOpenVideoOutsidePortal(exercise.videoUrl),
    canSubmitToGlobal,
    canSubmitToOrganization,
    canResubmit,
    canDelete: canShowExerciseDelete({ scope: exercise.scope, isSiteAdmin, isSiteSuperAdmin }),
  });
  const menuItems: Record<ExerciseDetailMenuItem, React.ReactNode> = {
    duplicate: (
      <DropdownMenuItem
        key="duplicate"
        onClick={handleDuplicateExercise}
        disabled={duplicating || !canDuplicate}
        title={
          availabilityPending
            ? availabilityState.status === 'loading'
              ? 'Sprawdzam dostępność ćwiczenia...'
              : 'Nie udało się sprawdzić dostępności ćwiczenia. Odśwież stronę.'
            : undefined
        }
        data-testid="exercise-detail-duplicate-btn"
      >
        <Copy className="mr-2 h-4 w-4" />
        {duplicating ? 'Tworzenie kopii...' : 'Duplikuj'}
      </DropdownMenuItem>
    ),
    'open-video': (
      <DropdownMenuItem key="open-video" asChild>
        <a
          href={exercise.videoUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="exercise-detail-open-video-link"
        >
          <ExternalLink className="mr-2 h-4 w-4" />
          Otwórz film
        </a>
      </DropdownMenuItem>
    ),
    'submit-global': (
      <DropdownMenuItem
        key="submit-global"
        onClick={() => setIsSubmitToGlobalDialogOpen(true)}
        className="text-primary focus:text-primary"
        data-testid="exercise-detail-submit-global-btn"
      >
        <Rocket className="mr-2 h-4 w-4" />
        {verificationCopy.submitGlobal}
      </DropdownMenuItem>
    ),
    'submit-organization': (
      <DropdownMenuItem
        key="submit-organization"
        onClick={() => setIsSubmitToOrganizationDialogOpen(true)}
        className="text-status-success focus:text-status-success"
        data-testid="exercise-detail-submit-org-btn"
      >
        <Rocket className="mr-2 h-4 w-4" />
        {verificationCopy.submitOrganization}
      </DropdownMenuItem>
    ),
    resubmit: (
      <DropdownMenuItem
        key="resubmit"
        onClick={handleResubmit}
        disabled={resubmitting}
        className="text-primary focus:text-primary"
        data-testid="exercise-detail-resubmit-btn"
      >
        <RefreshCw className={cn('mr-2 h-4 w-4', resubmitting && 'animate-spin')} />
        Zgłoś ponownie do weryfikacji
      </DropdownMenuItem>
    ),
    delete: (
      <DropdownMenuItem
        key="delete"
        onClick={() => setIsDeleteDialogOpen(true)}
        className="text-destructive focus:text-destructive"
        data-testid="exercise-detail-delete-btn"
      >
        <Trash2 className="mr-2 h-4 w-4" />
        Usuń ćwiczenie
      </DropdownMenuItem>
    ),
  };

  return (
    <PageSheet contentClassName="gap-6">
      {/* Compact Header */}
      <div className="flex items-center justify-between">
        <Button
          data-testid="exercise-detail-back-btn"
          variant="ghost"
          onClick={() => router.push('/exercises')}
          className="gap-2"
        >
          <ArrowLeft className="h-4 w-4" />
          Powrót do ćwiczeń
        </Button>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="gap-2"
            onClick={() => setIsPatientPreviewOpen(true)}
            data-testid="exercise-detail-patient-preview-btn"
          >
            <Smartphone className="h-4 w-4" />
            Jak u pacjenta
          </Button>
          {menuGroups.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2" data-testid="exercise-detail-menu-trigger">
                  Opcje
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {menuGroups.map((group, index) => (
                  <Fragment key={group[0]}>
                    {index > 0 && <DropdownMenuSeparator />}
                    {group.map((item) => menuItems[item])}
                  </Fragment>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {/* Hero Section: Title + Meta */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          {isGlobalExercise && (
            <Badge
              variant="outline"
              className="text-[10px] uppercase font-bold tracking-wider bg-violet/10 text-violet border-violet/20"
            >
              <Sparkles className="mr-1 h-3 w-3" />
              FiziYo
            </Badge>
          )}
          {isSubmittedToGlobal && !isPendingReview && !isChangesRequested && !isGlobalExercise && (
            <Badge
              variant="outline"
              className="text-[10px] uppercase font-bold tracking-wider bg-status-info-muted text-status-info border-status-info/20"
            >
              <Globe className="mr-1 h-3 w-3" />W FiziYo
            </Badge>
          )}
          {isGlobalSubmissionArchived && <Badge variant="secondary">Wycofane z FiziYo</Badge>}
          {isPendingReview && (
            <Badge
              variant="outline"
              className="text-[10px] uppercase font-bold tracking-wider bg-status-warning-muted text-status-warning border-status-warning/20"
            >
              <Clock className="mr-1 h-3 w-3" />
              Weryfikacja
            </Badge>
          )}
          {isChangesRequested && (
            <Badge
              variant="outline"
              className="text-[10px] uppercase font-bold tracking-wider bg-status-warning-muted text-status-warning border-status-warning/20"
            >
              <AlertCircle className="mr-1 h-3 w-3" />
              Do poprawy
            </Badge>
          )}
        </div>
        {isEditing ? (
          <Input
            data-testid="exercise-detail-name-input"
            value={core.name}
            className="h-auto border-0 border-b border-border/60 bg-transparent px-0 text-2xl font-bold text-foreground shadow-none focus-visible:ring-0 focus-visible:border-primary rounded-none"
            onChange={(event) => setCoreField('name', event.target.value)}
          />
        ) : (
          <h1
            className="text-[28px] font-bold leading-[34px] tracking-tight text-foreground"
            data-testid="exercise-detail-name"
          >
            {exercise.name}
          </h1>
        )}
      </div>

      {isGlobalSubmissionArchived && (
        <div className="rounded-lg border bg-muted/40 p-4 text-sm" data-testid="exercise-global-withdrawal-notice">
          <p className="font-semibold text-foreground">Zgłoszenie do katalogu FiziYo zostało wycofane</p>
          {withdrawalReason && <p className="mt-1 text-foreground">{withdrawalReason}</p>}
          <p className="mt-1 text-muted-foreground">Ćwiczenie jest nadal dostępne w Twojej organizacji.</p>
        </div>
      )}

      {reviewFeedback && (
        <FeedbackBanner adminReviewNotes={reviewFeedback.notes} updatedAt={reviewFeedback.updatedAt} />
      )}

      <ExerciseReviewLogSection exerciseId={exercise.id} />

      {/* Hero Actions */}
      <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-12">
        <button
          onClick={handleAddToSet}
          className={cn(
            'group relative overflow-hidden rounded-2xl bg-tint-fill hover:bg-tint-fill-hover p-5 text-left transition-all duration-300 cursor-pointer',
            hasSecondaryHeroAction ? 'sm:col-span-1 lg:col-span-6' : 'sm:col-span-2 lg:col-span-12'
          )}
          data-testid="exercise-detail-add-to-set-btn"
        >
          <div className="absolute inset-0 bg-linear-to-br from-white/20 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          <div className="absolute -top-24 -right-24 w-48 h-48 bg-on-tint/10 rounded-full blur-3xl group-hover:bg-on-tint/20 transition-all duration-500" />

          <div className="relative flex items-center gap-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-on-tint/20 backdrop-blur-sm shrink-0 group-hover:scale-110 transition-transform duration-300">
              <FolderPlus className="h-5 w-5 text-on-tint" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-bold text-on-tint">Dodaj do zestawu</h3>
              <p className="text-sm text-on-tint/70">Użyj w programie</p>
            </div>
            <Plus className="h-5 w-5 text-on-tint/60 group-hover:text-on-tint transition-colors shrink-0" />
          </div>
        </button>

        {canReportIssue && (
          <button
            data-testid="exercise-detail-report-hero-btn"
            onClick={() => setIsReportDialogOpen(true)}
            className="group relative overflow-hidden rounded-2xl border border-status-warning/30 bg-status-warning-muted p-5 text-left transition-all duration-300 hover:shadow-lg hover:shadow-status-warning/20 hover:scale-[1.01] cursor-pointer sm:col-span-1 lg:col-span-6"
          >
            <div className="relative flex items-center gap-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-status-warning-muted text-status-warning shrink-0 group-hover:scale-110 transition-transform duration-300">
                <Flag className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-bold text-foreground">Zgłoś do poprawki</h3>
                <p className="text-sm text-muted-foreground">Przekaż błąd zespołowi FiziYo</p>
              </div>
            </div>
          </button>
        )}

        {!isLocked && (
          <button
            onClick={handleToggleEdit}
            className={cn(
              'group relative overflow-hidden rounded-2xl border p-5 text-left transition-all duration-300 hover:shadow-lg hover:scale-[1.01] cursor-pointer sm:col-span-1 lg:col-span-6',
              isEditing
                ? 'border-status-success/30 bg-status-success-muted hover:shadow-status-success/20'
                : 'border-border/40 bg-surface/50 hover:shadow-primary/10'
            )}
            data-testid="exercise-detail-edit-btn"
          >
            <div className="relative flex items-center gap-4">
              <div
                className={cn(
                  'flex h-11 w-11 items-center justify-center rounded-xl shrink-0 group-hover:scale-110 transition-transform duration-300',
                  isEditing ? 'bg-status-success-muted text-status-success' : 'bg-primary/10 text-primary'
                )}
              >
                {isEditing ? <Check className="h-5 w-5" /> : <Pencil className="h-5 w-5" />}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-bold text-foreground">
                  {isEditing ? 'Zakończ edycję' : 'Edytuj ćwiczenie'}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {isEditing ? 'Wróć do podglądu' : 'Zmień parametry i opisy'}
                </p>
              </div>
            </div>
          </button>
        )}
      </div>

      {!isEditing && <ContentGapsNotice gaps={contentGaps} onFix={isLocked ? undefined : () => setIsEditMode(true)} />}

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        {/* Left column: media */}
        <div ref={mediaColumn.ref} className="space-y-4 lg:sticky" style={{ top: mediaColumn.top }}>
          <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
            <Dumbbell className="h-4 w-4 text-muted-foreground" />
            Zdjęcia i media
          </h2>
          <MediaGallery
            items={mediaItems}
            title={exercise.name}
            layout="fill"
            rootTestId="exercise-detail-media-player"
            testIdPrefix="exercise-detail-media"
            className="h-[320px] lg:h-[520px]"
            onSetVideoStart={
              isEditing
                ? (videoUrl, seconds) => setCoreField('videos', setVideoStartInList(core.videos, videoUrl, seconds))
                : undefined
            }
          />

          {canEditMedia && (
            <ExerciseDetailMediaEditor
              images={exercise.images ?? []}
              uploading={uploadingImage}
              generating={isGeneratingAiImage}
              canGenerate={Boolean(exercise.name)}
              imageStyle={imageStyle}
              onImageStyleChange={setImageStyle}
              fileInputRef={fileInputRef}
              onFileChange={handleImageFileChange}
              onDelete={handleDeleteImage}
              onGenerate={handleAIGenerateImage}
            />
          )}

          {isEditing && (
            <ExerciseVideosField
              value={core.videos}
              dirty={isCoreFieldDirty('videos')}
              disabled={false}
              onChange={(value) => setCoreField('videos', value)}
            />
          )}

          {isLocked && (
            <div className="rounded-2xl border border-border/40 bg-surface/50 px-4 py-3 text-xs text-muted-foreground flex items-center gap-2">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span className="flex-1">
                {!isGlobalExercise
                  ? 'Edycja zablokowana podczas weryfikacji. Uwagi do ćwiczenia przekaż w trwającej weryfikacji.'
                  : canReviewExercises
                    ? 'Ćwiczenie z bazy FiziYo. Poprawiasz je w weryfikacji, zmiana trafi do wszystkich gabinetów.'
                    : canDuplicate || availabilityPending
                      ? 'Ćwiczenie z bazy FiziYo — tylko do odczytu. Użyj "Duplikuj" aby je edytować.'
                      : 'Ćwiczenie z puli demo — tylko do odczytu. Ma media dostępne wyłącznie w puli demo, więc nie można go duplikować.'}
              </span>
              {isGlobalExercise && canReviewExercises && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => router.push(`/verification/${exercise.id}`)}
                  data-testid="exercise-detail-open-verification-btn"
                >
                  Popraw w weryfikacji
                </Button>
              )}
              {isGlobalExercise &&
                canReleaseFromDemoPool({
                  canReviewExercises,
                  availability: availabilityState.status === 'known' ? availabilityState.availability : undefined,
                }) && <DemoReleaseButton exerciseId={exercise.id} />}
            </div>
          )}
        </div>

        {/* Right column: content, ordered by importance */}
        <div className="space-y-4">
          {isEditing ? (
            <ExerciseEditor form={exerciseEditorForm} showVideoUrl={false} />
          ) : (
            <>
              {/* 1. Podstawowe parametry */}
              <div>
                <h2 className="flex items-center gap-2 text-base font-semibold text-foreground mb-3">
                  <RefreshCw className="h-4 w-4 text-muted-foreground" />
                  Parametry wykonania
                </h2>
                <ExerciseParametersPanel source={normalizedFields} summaryStat={exerciseDurationSummary} />
              </div>

              {/* 2. Instrukcje dla pacjenta */}
              <PatientLeadSection
                data={readEnrichment}
                patientDescription={core.patientDescription}
                editable={false}
                patientDescriptionDirty={isCoreFieldDirty('patientDescription')}
                isPathDirty={isPathDirty}
                onPatientDescriptionChange={(value) => setCoreField('patientDescription', value)}
                setPath={setEnrichmentPath}
              />

              <ExerciseExecutionSteps enrichmentData={readEnrichment} editable={false} />

              <ExerciseAudioCues audioCue={audioCue} enrichmentData={readEnrichment} editable={false} />

              <PatientExtrasSection
                data={readEnrichment}
                editable={false}
                isPathDirty={isPathDirty}
                setPath={setEnrichmentPath}
              />

              {/* 3. Bezpieczeństwo */}
              <SafetySection
                data={readEnrichment}
                editable={false}
                isPathDirty={isPathDirty}
                setPath={setEnrichmentPath}
              />

              {/* 4. Dla terapeuty */}
              <TherapistSection
                data={readEnrichment}
                clinicalDescription={core.clinicalDescription}
                editable={false}
                clinicalDescriptionDirty={isCoreFieldDirty('clinicalDescription')}
                onClinicalDescriptionChange={(value) => setCoreField('clinicalDescription', value)}
                setPath={setEnrichmentPath}
                persist={async () => {}}
              />

              <RelatedExercisesSection organizationId={organizationId} exerciseId={exercise.id} />

              {/* 5. Metadane */}
              <MetadataSection
                data={readEnrichment}
                videos={core.videos}
                notes={core.notes}
                editable={false}
                videosDirty={isCoreFieldDirty('videos')}
                notesDirty={isCoreFieldDirty('notes')}
                isPathDirty={isPathDirty}
                onVideosChange={(value) => setCoreField('videos', value)}
                onNotesChange={(value) => setCoreField('notes', value)}
                setPath={setEnrichmentPath}
              />
            </>
          )}
        </div>
      </div>

      {/* Pasek zapisu: szerokość treści; ujemny `bottom` = odstęp `main` w layoucie, żeby pasek dochodził do dołu okna */}
      {isEditing && (
        <div
          className="sticky -bottom-4 z-30 -mb-6 border-t border-border/60 bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80 sm:-mb-8 lg:-bottom-6 xl:-mb-9 2xl:-bottom-8"
          data-testid="exercise-detail-save-bar"
        >
          <div className="flex items-center justify-between gap-3 py-3">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              {saveBarKind === 'error' ? (
                <span className="flex items-center gap-1.5 text-destructive">
                  <AlertCircle className="h-4 w-4" />
                  Nie udało się zapisać — spróbuj ponownie
                </span>
              ) : saveBarKind === 'dirty' ? (
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-status-warning-fill" />
                  Masz niezapisane zmiany
                </span>
              ) : saveBarKind === 'media-persisted' ? (
                <span className="flex items-center gap-1.5" data-testid="exercise-detail-save-media-notice">
                  <Check className="h-4 w-4 text-status-success" />
                  {mediaPersistNotice}
                </span>
              ) : (
                <span className="flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-status-success" />
                  Wszystko zapisane
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button variant="ghost" onClick={handleCancelEdit} data-testid="exercise-detail-cancel-btn">
                <X className="mr-2 h-4 w-4" />
                Anuluj
              </Button>
              <Button
                data-testid="exercise-detail-save-btn"
                onClick={() => void save()}
                disabled={!isDirty || saveStatus === 'saving'}
              >
                {saveStatus === 'saving' ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Check className="mr-2 h-4 w-4" />
                )}
                Zapisz zmiany
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        title="Usuń ćwiczenie"
        description={`Ćwiczenie „${exercise.name}” trafi do kosza i zniknie z biblioteki oraz szablonów zestawów. W planach pacjentów zostaje. Przez 30 dni możesz je przywrócić do biblioteki.`}
        confirmText="Usuń"
        variant="destructive"
        onConfirm={handleDelete}
        isLoading={deleting}
      />

      {organizationId && (
        <CreateSetWizard
          open={isCreateSetWizardOpen}
          onOpenChange={setIsCreateSetWizardOpen}
          organizationId={organizationId}
          initialExerciseIds={[exercise.id]}
          onSuccess={() => setIsCreateSetWizardOpen(false)}
          nextStepsBackLabel="Wróć do ćwiczenia"
        />
      )}

      <SubmitToGlobalDialog
        open={isSubmitToGlobalDialogOpen}
        onOpenChange={setIsSubmitToGlobalDialogOpen}
        exercise={exercise}
        onConfirm={handleSubmitToGlobal}
        isLoading={submittingToGlobal}
      />
      <SubmitToOrganizationDialog
        open={isSubmitToOrganizationDialogOpen}
        onOpenChange={setIsSubmitToOrganizationDialogOpen}
        exercise={exercise}
        onConfirm={handleSubmitToOrganization}
        isLoading={submittingToOrganization}
      />

      <ReportExerciseDialog
        open={canReportIssue && isReportDialogOpen}
        onOpenChange={setIsReportDialogOpen}
        exercise={exercise}
        organizationId={organizationId}
      />

      <PatientPreviewDialog
        open={isPatientPreviewOpen}
        onOpenChange={setIsPatientPreviewOpen}
        exercise={patientPreviewExercise}
        testIdPrefix="exercise-detail-patient-preview"
      />
    </PageSheet>
  );
}
