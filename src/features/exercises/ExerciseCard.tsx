'use client';

import { useState, useCallback } from 'react';
import Image from 'next/image';
import {
  Clock,
  Repeat,
  MoreVertical,
  Pencil,
  Trash2,
  FolderPlus,
  Eye,
  ZoomIn,
  Plus,
  Check,
  Rocket,
  Globe,
  AlertCircle,
  Sparkles,
  Flag,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { ImagePlaceholder } from '@/components/shared/ImagePlaceholder';
import { ImageLightbox } from '@/components/shared/ImageLightbox';
import { getMediaUrl } from '@/utils/mediaUrl';
import { getExerciseCardPreview } from './utils/exerciseCardPreview';
import { useVimeoPosterUrl } from '@/hooks/useVimeoPosterUrl';
import { EXERCISE_FIELD_METADATA, HIDE_EXERCISE_TAGS } from '@/components/shared/exercise';
import { verificationCopy } from '@/features/verification/verificationCopy';
import { exerciseStatusBadgeVariant } from './utils/exerciseStatusBadgeVariant';
import { canReportExerciseIssue } from './utils/exerciseReportRouting';
import type { ContentStatus } from '@/graphql/types/exercise.types';

export interface ExerciseTag {
  id: string;
  name: string;
  color: string;
}

export interface Exercise {
  id: string;
  name: string;
  // Nowe pola
  patientDescription?: string;
  clinicalDescription?: string;
  side?: string;
  defaultSets?: number;
  defaultReps?: number;
  defaultDuration?: number;
  defaultExecutionTime?: number;
  defaultRestBetweenSets?: number;
  defaultRestBetweenReps?: number;
  preparationTime?: number;
  thumbnailUrl?: string;
  videoUrl?: string;
  gifUrl?: string;
  createdAt?: string;
  // Status and scope for verification workflow
  status?:
    | 'DRAFT'
    | 'PENDING_REVIEW'
    | 'CHANGES_REQUESTED'
    | 'APPROVED'
    | 'PUBLISHED'
    | 'REJECTED'
    | 'ARCHIVED_GLOBAL'
    | 'UPDATE_PENDING';
  organizationVerificationStatus?:
    'NOT_SUBMITTED' | 'PENDING_ORG_REVIEW' | 'ORG_VERIFIED' | 'ORG_CHANGES_REQUESTED' | 'ORG_ARCHIVED';
  scope?: 'PERSONAL' | 'ORGANIZATION' | 'GLOBAL';
  /** Pula demo (W-4); znaczek „Demo” na karcie. */
  availability?: 'STANDARD' | 'DEMO';
  adminReviewNotes?: string;
  // Global submission tracking (nowy model weryfikacji)
  globalSubmissionId?: string;
  globalSubmissionStatus?: ContentStatus | null;
  sourceOrganizationExerciseId?: string;
  submittedToGlobalAt?: string;
  // Legacy aliasy
  description?: string;
  type?: string;
  sets?: number;
  reps?: number;
  duration?: number;
  executionTime?: number;
  restSets?: number;
  restReps?: number;
  exerciseSide?: string;
  notes?: string;
  tempo?: string;
  audioCue?: string;
  rangeOfMotion?: string;
  imageUrl?: string;
  images?: string[];
  mainTags?: string[] | ExerciseTag[];
  additionalTags?: string[] | ExerciseTag[];
  isActive?: boolean;
  creationTime?: string;
}

interface ExerciseCardProps {
  exercise: Exercise;
  onView?: (exercise: Exercise) => void;
  onEdit?: (exercise: Exercise) => void;
  onDelete?: (exercise: Exercise) => void;
  onAddToSet?: (exercise: Exercise) => void;
  /** Callback to submit exercise to global database for verification */
  onSubmitToGlobal?: (exercise: Exercise) => void;
  /** Callback to submit exercise to organization verification */
  onSubmitToOrganizationReview?: (exercise: Exercise) => void;
  /** Zgłoszenie błędu w ćwiczeniu z bazy FiziYo; widoczność rozstrzyga `canReportExerciseIssue`. */
  onReportIssue?: (exercise: Exercise) => void;
  /** Whether this exercise is currently in the builder */
  isInBuilder?: boolean;
  /** Toggle exercise in/out of builder */
  onToggleBuilder?: (exercise: Exercise) => void;
  className?: string;
  compact?: boolean;
}

export function ExerciseCard({
  exercise,
  onView,
  onEdit,
  onDelete,
  onAddToSet,
  onSubmitToGlobal,
  onSubmitToOrganizationReview,
  onReportIssue,
  isInBuilder = false,
  onToggleBuilder,
  className,
  compact = false,
}: Readonly<ExerciseCardProps>) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [isBouncing, setIsBouncing] = useState(false);

  // Check if exercise is from global FiziYo database (read-only)
  const isGlobalExercise = exercise.scope === 'GLOBAL';
  const isDemo = exercise.availability === 'DEMO';
  const canReportIssue = !!onReportIssue && canReportExerciseIssue({ scope: exercise.scope });

  // Determine if "Submit to Global" should be shown
  // Only for ORGANIZATION scope exercises that don't have an active global submission
  const canSubmitToGlobal = onSubmitToGlobal && exercise.scope === 'ORGANIZATION' && !exercise.globalSubmissionId; // Nie ma jeszcze zgłoszenia

  // Check if exercise has been submitted to global (new model)
  const hasGlobalSubmission = !!exercise.globalSubmissionId;
  const organizationVerificationStatus = exercise.organizationVerificationStatus;
  const isPendingOrganizationReview = organizationVerificationStatus === 'PENDING_ORG_REVIEW';
  const isOrganizationChangesRequested = organizationVerificationStatus === 'ORG_CHANGES_REQUESTED';
  const isOrganizationVerified = organizationVerificationStatus === 'ORG_VERIFIED';

  // Check if exercise is pending review (locked) - for legacy support
  const isPendingReview = exercise.status === 'PENDING_REVIEW';
  const isChangesRequested = exercise.status === 'CHANGES_REQUESTED';

  // For organization exercises with global submission, show as "submitted"
  const isGlobalSubmissionArchived =
    exercise.scope === 'ORGANIZATION' && exercise.globalSubmissionStatus === 'ARCHIVED_GLOBAL';
  const isSubmittedToGlobal = hasGlobalSubmission && exercise.scope === 'ORGANIZATION' && !isGlobalSubmissionArchived;
  const canSubmitToOrganization =
    onSubmitToOrganizationReview &&
    exercise.scope === 'ORGANIZATION' &&
    (organizationVerificationStatus === 'NOT_SUBMITTED' || organizationVerificationStatus === 'ORG_CHANGES_REQUESTED');

  const statusBadgeVariant =
    exerciseStatusBadgeVariant({
      isSubmittedToGlobal: isSubmittedToGlobal && !isGlobalExercise,
      isPendingReview,
      isChangesRequested,
      isPendingOrganizationReview,
      isOrganizationChangesRequested,
      isOrganizationVerified,
    }) ?? 'outline';

  // Global exercises and pending review exercises are read-only (no edit/delete)
  const isReadOnly = isGlobalExercise || isPendingReview || isPendingOrganizationReview;

  const handleToggleBuilder = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (onToggleBuilder) {
        setIsBouncing(true);
        setTimeout(() => setIsBouncing(false), 300);
        onToggleBuilder(exercise);
      }
    },
    [exercise, onToggleBuilder]
  );

  const runMenuAction = useCallback((event: Event | React.SyntheticEvent, action: () => void) => {
    event.preventDefault();
    event.stopPropagation();
    action();
  }, []);

  const cardPreview = getExerciseCardPreview(exercise);
  const vimeoPosterUrl = useVimeoPosterUrl(exercise.videoUrl, cardPreview.hasVideoWithoutFrame);
  const imageUrl = cardPreview.imageUrl ?? vimeoPosterUrl;
  const hasVideoWithoutFrame = cardPreview.hasVideoWithoutFrame && !vimeoPosterUrl;
  const placeholderType = hasVideoWithoutFrame ? 'video' : 'exercise';

  // Collect all images for gallery
  const allImages = [exercise.imageUrl, ...(exercise.images || [])]
    .filter((img): img is string => !!img)
    .map((img) => getMediaUrl(img))
    .filter((img): img is string => !!img);

  // Lightweight card params for list view only (GraphQL Exercise ma tylko pola default*)
  const setsValue = exercise.defaultSets;
  const repsValue = exercise.defaultReps;
  const executionTimeValue = exercise.defaultExecutionTime;

  const handleOpen = () => {
    // For CHANGES_REQUESTED, open edit directly to show feedback
    if (isChangesRequested && onEdit) {
      onEdit(exercise);
    } else {
      onView?.(exercise);
    }
  };

  // Compact list view
  if (compact) {
    return (
      <TooltipProvider delayDuration={200}>
        <div
          data-testid={`exercise-card-${exercise.id}`}
          className={cn(
            'group relative flex items-center gap-4 rounded-card bg-grouped-tertiary p-3',
            'transition-colors duration-150 ease-out cursor-pointer hover:bg-fill-tertiary',
            'focus-within:ring-2 focus-within:ring-ring',
            isInBuilder && 'border-primary bg-primary/5 ring-1 ring-primary/20',
            isPendingReview && 'border-status-warning/30 bg-status-warning-muted opacity-70',
            isChangesRequested && 'border-status-danger/30 bg-status-danger-muted',
            className
          )}
          onClick={handleOpen}
        >
          {/* Notification dot for CHANGES_REQUESTED in compact mode */}
          {isChangesRequested && (
            <div className="absolute -top-1 -right-1 z-10">
              <span className="flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-status-danger-fill opacity-75" />
                <span className="relative inline-flex rounded-full h-3 w-3 bg-status-danger-fill" />
              </span>
            </div>
          )}
          {/* Thumbnail */}
          <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-surface-light">
            {imageUrl ? (
              <Image src={imageUrl} alt={exercise.name} fill className="object-cover" sizes="56px" />
            ) : (
              <ImagePlaceholder type={placeholderType} iconClassName="h-5 w-5" />
            )}
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <p className="font-semibold truncate">
                <button
                  type="button"
                  className="rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={(event) => {
                    event.stopPropagation();
                    handleOpen();
                  }}
                  data-testid={`exercise-card-${exercise.id}-open-btn`}
                >
                  {exercise.name}
                </button>
              </p>
              {/* Status badges in compact view */}
              {isDemo && <DemoBadge size="compact" exerciseId={exercise.id} />}
              {isGlobalExercise && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Badge variant="outline" className="text-[9px] bg-violet/10 text-violet border-violet/20 shrink-0">
                      <Sparkles className="h-2.5 w-2.5 mr-0.5" />
                      FiziYo
                    </Badge>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="text-xs">
                    Ćwiczenie dostępne w globalnej bazie FiziYo
                  </TooltipContent>
                </Tooltip>
              )}
              {isSubmittedToGlobal && !isPendingReview && !isChangesRequested && !isGlobalExercise && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Badge
                      variant="outline"
                      className="text-[9px] bg-status-info-muted text-status-info border-status-info/20 shrink-0"
                    >
                      <Globe className="h-2.5 w-2.5 mr-0.5" />W FiziYo
                    </Badge>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="text-xs">
                    Zgłoszono do bazy globalnej FiziYo
                  </TooltipContent>
                </Tooltip>
              )}
              {isGlobalSubmissionArchived && <Badge variant="secondary">Wycofane z FiziYo</Badge>}
              {isPendingReview && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Badge
                      variant="outline"
                      className="text-[9px] bg-status-warning-muted text-status-warning border-status-warning/20 shrink-0"
                    >
                      <Clock className="h-2.5 w-2.5 mr-0.5" />
                      Weryfikacja
                    </Badge>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="text-xs max-w-[200px]">
                    Nasi eksperci sprawdzają to ćwiczenie. Średni czas: 24h.
                  </TooltipContent>
                </Tooltip>
              )}
              {isChangesRequested && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Badge
                      variant="outline"
                      className="text-[9px] bg-status-danger-muted text-status-danger border-status-danger/20 shrink-0"
                    >
                      <AlertCircle className="h-2.5 w-2.5 mr-0.5" />
                      Do poprawy
                    </Badge>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="text-xs">
                    Admin dodał uwagi. Kliknij aby zobaczyć.
                  </TooltipContent>
                </Tooltip>
              )}
            </div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              {setsValue && setsValue > 0 && (
                <span className="flex items-center gap-1" title={EXERCISE_FIELD_METADATA.sets.tooltip}>
                  <Repeat className="h-3 w-3" aria-hidden />
                  {setsValue} serii
                </span>
              )}
              {repsValue && repsValue > 0 && <span title={EXERCISE_FIELD_METADATA.reps.tooltip}>{repsValue} powt.</span>}
              {executionTimeValue && executionTimeValue > 0 && (
                <span className="flex items-center gap-1" title={EXERCISE_FIELD_METADATA.executionTime.tooltip}>
                  <Clock className="h-3 w-3" aria-hidden />
                  {executionTimeValue}s
                </span>
              )}
            </div>
          </div>

          {/* Tags are intentionally hidden in current UX iteration */}
          {!HIDE_EXERCISE_TAGS && <div className="hidden sm:block" />}

          {/* Add to builder button */}
          {onToggleBuilder && (
            <Button
              variant={isInBuilder ? 'default' : 'outline'}
              size="icon"
              className={cn(
                'h-8 w-8 shrink-0 transition-all duration-200',
                isInBuilder
                  ? 'bg-tint-fill text-on-tint hover:bg-tint-fill-hover'
                  : 'border-primary/50 text-primary hover:bg-primary/10 hover:border-primary',
                isBouncing && 'animate-bounce-once'
              )}
              onClick={handleToggleBuilder}
              data-testid={`exercise-card-${exercise.id}-toggle-builder-btn`}
              title={isInBuilder ? 'Usuń z zestawu' : 'Dodaj do zestawu'}
            >
              {isInBuilder ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            </Button>
          )}

          {/* Actions */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Więcej opcji: ${exercise.name}`}
                data-testid={`exercise-card-${exercise.id}-menu-trigger`}
                className="h-8 w-8 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 group-focus-within:opacity-100 transition-opacity"
              >
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {onView && (
                <DropdownMenuItem onClick={(event) => runMenuAction(event, () => onView(exercise))}>
                  <Eye className="mr-2 h-4 w-4" />
                  Podgląd
                </DropdownMenuItem>
              )}
              {onEdit && !isReadOnly && (
                <DropdownMenuItem onClick={(event) => runMenuAction(event, () => onEdit(exercise))}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Edytuj
                </DropdownMenuItem>
              )}
              {onAddToSet && (
                <DropdownMenuItem onClick={(event) => runMenuAction(event, () => onAddToSet(exercise))}>
                  <FolderPlus className="mr-2 h-4 w-4" />
                  Dodaj do zestawu
                </DropdownMenuItem>
              )}
              {canSubmitToGlobal && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={(event) => runMenuAction(event, () => onSubmitToGlobal(exercise))}
                    className="text-primary focus:text-primary"
                  >
                    <Rocket className="mr-2 h-4 w-4" />
                    {verificationCopy.submitGlobal}
                  </DropdownMenuItem>
                </>
              )}
              {canSubmitToOrganization && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={(event) => runMenuAction(event, () => onSubmitToOrganizationReview?.(exercise))}
                    className="text-status-success focus:text-status-success"
                    data-testid={`exercise-card-${exercise.id}-submit-org-review-btn`}
                  >
                    <Rocket className="mr-2 h-4 w-4" />
                    {verificationCopy.submitOrganization}
                  </DropdownMenuItem>
                </>
              )}
              {canReportIssue && (
                <DropdownMenuItem
                  onClick={(event) => runMenuAction(event, () => onReportIssue?.(exercise))}
                  data-testid={`exercise-card-${exercise.id}-report-btn`}
                  className="text-status-warning focus:text-status-warning focus:bg-status-warning-muted"
                >
                  <Flag className="mr-2 h-4 w-4" />
                  Zgłoś do poprawki
                </DropdownMenuItem>
              )}
              {isGlobalExercise && (
                <div className="px-2 py-1.5 text-xs text-violet flex items-center gap-1">
                  <Sparkles className="h-3 w-3" />
                  Ćwiczenie z bazy FiziYo
                </div>
              )}
              {isSubmittedToGlobal && (
                <div className="px-2 py-1.5 text-xs text-status-info flex items-center gap-1">
                  <Globe className="h-3 w-3" />
                  Zgłoszono do FiziYo
                </div>
              )}
              {isPendingReview && (
                <div className="px-2 py-1.5 text-xs text-status-warning flex items-center gap-1">
                  <Globe className="h-3 w-3" />
                  Oczekuje na weryfikację
                </div>
              )}
              {isPendingOrganizationReview && (
                <div className="px-2 py-1.5 text-xs text-status-warning flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  Oczekuje na weryfikację org
                </div>
              )}
              {onDelete && !isReadOnly && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={(event) => runMenuAction(event, () => onDelete(exercise))}
                    className="text-destructive focus:text-destructive"
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Usuń
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </TooltipProvider>
    );
  }

  // Grid card view - new design with large image
  return (
    <TooltipProvider delayDuration={200}>
      <>
        <div
          data-testid={`exercise-card-${exercise.id}`}
          className={cn(
            'group relative flex flex-col rounded-card bg-grouped-tertiary overflow-hidden',
            'transition-colors duration-150 ease-out cursor-pointer hover:bg-fill-tertiary',
            'focus-within:ring-2 focus-within:ring-ring',
            isInBuilder && 'ring-2 ring-primary border-primary/50 shadow-lg shadow-primary/20',
            className
          )}
          onClick={handleOpen}
        >
          {/* Image section with Atlas pattern (Blurred backdrop + Contain) */}
          <div className="relative aspect-4/3 overflow-hidden bg-muted/60 dark:bg-background">
            {imageUrl ? (
              <>
                {/* Blurred background */}
                <div
                  className="absolute inset-0 bg-cover bg-center blur-2xl opacity-40 scale-110"
                  style={{ backgroundImage: `url(${imageUrl})` }}
                />
                {/* Main image */}
                <Image
                  src={imageUrl}
                  alt={exercise.name}
                  fill
                  className="object-contain transition-transform duration-500 ease-out group-hover:scale-[1.05]"
                  sizes="(max-width: 768px) 100vw, 400px"
                />
                {/* Dark gradient overlay */}
                <div className="absolute inset-0 bg-linear-to-t from-black/50 dark:from-black/60 via-transparent to-transparent opacity-60 group-hover:opacity-40 transition-opacity duration-300" />

                {/* Selection state tint (Subtle) */}
                {isInBuilder && <div className="absolute inset-0 bg-primary/10 pointer-events-none" />}

                {/* Pending review overlay - dimmed state */}
                {isPendingReview && <div className="absolute inset-0 bg-black/30 pointer-events-none" />}

                {/* Zoom button */}
                {!isInBuilder && (
                  <button
                    type="button"
                    data-testid={`exercise-card-${exercise.id}-zoom-btn`}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setLightboxOpen(true);
                    }}
                    className={cn(
                      'absolute bottom-3 right-3 z-10',
                      'flex h-8 w-8 items-center justify-center rounded-full',
                      'bg-background/90 dark:bg-black/50 text-foreground dark:text-white/80 border border-border/70 dark:border-white/10 backdrop-blur-sm',
                      'opacity-0 group-hover:opacity-100 transition-all duration-200',
                      'hover:bg-background dark:hover:bg-black/70 hover:text-foreground dark:hover:text-white hover:scale-110'
                    )}
                    aria-label="Powiększ zdjęcie"
                  >
                    <ZoomIn className="h-4 w-4" />
                  </button>
                )}
              </>
            ) : (
              <ImagePlaceholder type={placeholderType} className="aspect-4/3 bg-muted/50" iconClassName="h-12 w-12" />
            )}

            {/* Status badges - top left */}
            {isDemo && (
              <div className="absolute bottom-3 left-3 z-10">
                <DemoBadge size="full" exerciseId={exercise.id} />
              </div>
            )}
            {(isGlobalExercise ||
              isSubmittedToGlobal ||
              isPendingReview ||
              isChangesRequested ||
              isPendingOrganizationReview ||
              isOrganizationChangesRequested ||
              isOrganizationVerified) && (
              <div className="absolute top-3 left-3 z-10">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Badge
                      variant={statusBadgeVariant}
                      className={cn(
                        'text-[10px] font-semibold cursor-help',
                        statusBadgeVariant === 'outline' &&
                          'border-violet-dark bg-violet/90 text-white shadow-lg backdrop-blur-md'
                      )}
                    >
                      {isGlobalExercise && (
                        <>
                          <Sparkles className="h-3 w-3 mr-1" />
                          FiziYo
                        </>
                      )}
                      {isSubmittedToGlobal && !isPendingReview && !isChangesRequested && !isGlobalExercise && (
                        <>
                          <Globe className="h-3 w-3 mr-1" />W FiziYo
                        </>
                      )}
                      {isPendingReview && (
                        <>
                          <Clock className="h-3 w-3 mr-1" />
                          Weryfikacja
                        </>
                      )}
                      {isChangesRequested && (
                        <>
                          <AlertCircle className="h-3 w-3 mr-1" />
                          Do poprawy
                        </>
                      )}
                      {isPendingOrganizationReview && (
                        <>
                          <Clock className="h-3 w-3 mr-1" />
                          Weryfikacja org
                        </>
                      )}
                      {isOrganizationChangesRequested && (
                        <>
                          <AlertCircle className="h-3 w-3 mr-1" />
                          Poprawki org
                        </>
                      )}
                      {isOrganizationVerified && (
                        <>
                          <Check className="h-3 w-3 mr-1" />
                          Zweryfikowane org
                        </>
                      )}
                    </Badge>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className="text-xs max-w-[220px]">
                    {isGlobalExercise && 'Ćwiczenie dostępne w globalnej bazie FiziYo'}
                    {isSubmittedToGlobal &&
                      !isPendingReview &&
                      !isChangesRequested &&
                      !isGlobalExercise &&
                      'Zgłoszono do bazy globalnej FiziYo'}
                    {isPendingReview && 'Nasi eksperci sprawdzają to ćwiczenie. Średni czas: 24h.'}
                    {isChangesRequested && 'Admin dodał uwagi. Kliknij aby zobaczyć.'}
                    {isPendingOrganizationReview && 'Ćwiczenie czeka na lokalną decyzję Owner/Admin.'}
                    {isOrganizationChangesRequested && 'Ćwiczenie wymaga poprawek w ramach organizacji.'}
                    {isOrganizationVerified && 'Ćwiczenie jest zweryfikowane lokalnie w organizacji.'}
                  </TooltipContent>
                </Tooltip>
              </div>
            )}

            {/* Notification dot - for CHANGES_REQUESTED */}
            {isChangesRequested && (
              <div className="absolute top-0 right-0 z-20 -translate-y-1 translate-x-1">
                <span className="flex h-4 w-4">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-status-danger-fill opacity-75" />
                  <span className="relative inline-flex rounded-full h-4 w-4 bg-status-danger-fill border-2 border-background" />
                </span>
              </div>
            )}

            {/* Actions buttons */}
            <div className="absolute top-3 right-3 flex items-center gap-2">
              {/* Add to builder button */}
              {onToggleBuilder && (
                <Button
                  variant="ghost"
                  size="icon"
                  className={cn(
                    'h-9 w-9 backdrop-blur-md transition-all duration-300 rounded-xl shadow-lg',
                    isInBuilder
                      ? 'bg-tint-fill text-on-tint border-primary/50'
                      : 'bg-background/90 dark:bg-black/40 hover:bg-background dark:hover:bg-black/60 text-foreground dark:text-white border border-border/70 dark:border-white/10 hover:scale-105',
                    isBouncing && 'animate-bounce-once'
                  )}
                  onClick={handleToggleBuilder}
                  data-testid={`exercise-card-${exercise.id}-toggle-builder-btn`}
                  title={isInBuilder ? 'W zestawie' : 'Dodaj do zestawu'}
                >
                  {isInBuilder ? <Check className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
                </Button>
              )}

              <DropdownMenu>
                <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Więcej opcji: ${exercise.name}`}
                    data-testid={`exercise-card-${exercise.id}-menu-trigger`}
                    className="h-9 w-9 bg-background/90 dark:bg-black/40 hover:bg-background dark:hover:bg-black/60 text-foreground dark:text-white backdrop-blur-sm rounded-full border border-border/70 dark:border-white/10 shadow-floating"
                  >
                    <MoreVertical className="h-5 w-5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {onView && (
                    <DropdownMenuItem onClick={(event) => runMenuAction(event, () => onView(exercise))}>
                      <Eye className="mr-2 h-4 w-4" />
                      Podgląd
                    </DropdownMenuItem>
                  )}
                  {onEdit && !isReadOnly && (
                    <DropdownMenuItem onClick={(event) => runMenuAction(event, () => onEdit(exercise))}>
                      <Pencil className="mr-2 h-4 w-4" />
                      Edytuj
                    </DropdownMenuItem>
                  )}
                  {canSubmitToGlobal && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={(event) => runMenuAction(event, () => onSubmitToGlobal(exercise))}
                        className="text-primary focus:text-primary"
                      >
                        <Rocket className="mr-2 h-4 w-4" />
                        {verificationCopy.submitGlobal}
                      </DropdownMenuItem>
                    </>
                  )}
                  {canSubmitToOrganization && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={(event) => runMenuAction(event, () => onSubmitToOrganizationReview?.(exercise))}
                        className="text-status-success focus:text-status-success"
                        data-testid={`exercise-card-${exercise.id}-submit-org-review-btn`}
                      >
                        <Rocket className="mr-2 h-4 w-4" />
                        {verificationCopy.submitOrganization}
                      </DropdownMenuItem>
                    </>
                  )}
                  {canReportIssue && (
                    <DropdownMenuItem
                      onClick={(event) => runMenuAction(event, () => onReportIssue?.(exercise))}
                      data-testid={`exercise-card-${exercise.id}-report-btn`}
                      className="text-status-warning focus:text-status-warning focus:bg-status-warning-muted"
                    >
                      <Flag className="mr-2 h-4 w-4" />
                      Zgłoś do poprawki
                    </DropdownMenuItem>
                  )}
                  {isGlobalExercise && (
                    <div className="px-2 py-1.5 text-xs text-violet flex items-center gap-1">
                      <Sparkles className="h-3 w-3" />
                      Ćwiczenie z bazy FiziYo
                    </div>
                  )}
                  {isSubmittedToGlobal && !isGlobalExercise && (
                    <div className="px-2 py-1.5 text-xs text-status-info flex items-center gap-1">
                      <Globe className="h-3 w-3" />
                      Zgłoszono do FiziYo
                    </div>
                  )}
                  {isPendingReview && (
                    <div className="px-2 py-1.5 text-xs text-status-warning flex items-center gap-1">
                      <Globe className="h-3 w-3" />
                      Oczekuje na weryfikację
                    </div>
                  )}
                  {onDelete && !isReadOnly && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={(event) => runMenuAction(event, () => onDelete(exercise))}
                        className="text-destructive focus:text-destructive"
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Usuń
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {/* Content section */}
          <div className="flex flex-col p-4 pt-3 space-y-1">
            <h3 className="font-semibold text-[15px] leading-tight line-clamp-1 text-foreground">
              <button
                type="button"
                className="rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={(event) => {
                  event.stopPropagation();
                  handleOpen();
                }}
                data-testid={`exercise-card-${exercise.id}-open-btn`}
              >
                {exercise.name}
              </button>
            </h3>
            {isGlobalSubmissionArchived && <Badge variant="secondary" className="self-start">Wycofane z FiziYo</Badge>}

            {/* List/grid card should stay lightweight; full params are shown in detail views */}
          </div>
        </div>

        {/* Image Lightbox - outside card to prevent click propagation */}
        {imageUrl && (
          <ImageLightbox
            src={imageUrl}
            alt={exercise.name}
            open={lightboxOpen}
            onOpenChange={setLightboxOpen}
            images={allImages.length > 1 ? allImages : undefined}
          />
        )}
      </>
    </TooltipProvider>
  );
}

/** Ćwiczenie z puli demo: widoczne tylko w gabinetach z dostępem do puli demo (W-4). */
function DemoBadge({ size, exerciseId }: { size: 'compact' | 'full'; exerciseId: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge
          variant="outline"
          data-testid={`exercise-card-${exerciseId}-demo-badge`}
          className={cn(
            'shrink-0 cursor-help border-status-warning/30 bg-status-warning-muted text-status-warning',
            size === 'compact' ? 'text-[9px]' : 'text-[10px] font-semibold shadow-lg backdrop-blur-md'
          )}
        >
          Demo
        </Badge>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-[220px] text-xs">
        Ćwiczenie z puli demo. Widzą je tylko gabinety z dostępem do puli demo.
      </TooltipContent>
    </Tooltip>
  );
}
