'use client';

import { useCallback, useMemo, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import {
  Search,
  Loader2,
  Dumbbell,
  Plus,
  GripVertical,
  Eye,
  TrendingUp,
  Sparkles,
  Timer,
  Pencil,
  Flame,
} from 'lucide-react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { ExerciseDemoBadge } from '@/features/exercises/demoPool';
import { ScrollArea } from '@/components/ui/scroll-area';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { ShowMoreTrigger } from '@/components/shared/ShowMoreTrigger';
import { getExerciseCardPreview } from '@/features/exercises/utils/exerciseCardPreview';
import {
  ExerciseExecutionCard,
  ExerciseThumbnail,
  calculateCardTotalSeconds,
  fromBuilderExercise,
  HIDE_EXERCISE_TAGS,
} from '@/components/shared/exercise';
import type { ExerciseExecutionCardData } from '@/components/shared/exercise';
import { ColorBadge } from '@/components/shared/ColorBadge';
import { formatExerciseDuration } from '@/utils/exerciseTime';
import { buildExerciseLoadParamFields } from '@/utils/exerciseLoadMutation';
import { cn } from '@/lib/utils';
import { orderWarmupFirst } from '@/features/exercise-sets/utils/exerciseDependencies';
import { exerciseNameFromSearch } from '@/features/exercise-sets/utils/appendCreatedExercise';
import { EMPTY_EXERCISE_PARAMS, getExerciseDefaultParams } from '@/features/exercise-sets/utils/exerciseDefaults';
import type { ExercisePickerLibraryView } from '@/hooks/useExercisePickerLibrary';
import type { ExerciseEnrichmentData } from '@/graphql/types/exerciseEnrichment.types';
import { applyEnrichmentOverride, type EnrichmentOverride } from '@/components/shared/exercise/enrichmentOverride';

// ============================================================
// TYPES
// ============================================================

export interface ExerciseInstance {
  instanceId: string;
  exerciseId: string;
}

export interface ExerciseTag {
  id: string;
  name: string;
  color?: string;
}

export interface BuilderExercise {
  id: string;
  name: string;
  type?: string;
  clinicalDescription?: string;
  audioCue?: string;
  rangeOfMotion?: string;
  resistance?: string | null;
  equipment?: string | null;
  patientDescription?: string;
  notes?: string;
  tempo?: string;
  preparationTime?: number;
  difficultyLevel?: string;
  side?: string;
  thumbnailUrl?: string;
  defaultSets?: number;
  defaultReps?: number;
  defaultDuration?: number;
  defaultRestBetweenSets?: number;
  defaultRestBetweenReps?: number;
  defaultExecutionTime?: number;
  description?: string;
  imageUrl?: string;
  images?: string[];
  videoUrl?: string;
  sets?: number;
  reps?: number;
  duration?: number;
  restSets?: number;
  restReps?: number;
  exerciseSide?: string;
  mainTags?: ExerciseTag[];
  additionalTags?: ExerciseTag[];
  /** GLOBAL | ORGANIZATION | PERSONAL - for source filter (Moje / Wszystkie / FiziYo) */
  scope?: string;
  /** Template enrichment v3 baseline (SPEC-024). */
  enrichmentData?: ExerciseEnrichmentData | null;
}

export interface ExerciseParams {
  sets?: number;
  reps?: number;
  duration?: number;
  restSets?: number;
  restReps?: number;
  preparationTime?: number;
  executionTime?: number;
  notes?: string;
  exerciseSide?: string;
  customName?: string;
  customDescription?: string;
  tempo?: string;
  loadType?: string;
  loadValue?: number;
  loadUnit?: string;
  loadText?: string;
  loadWeightKg?: number;
  loadSource?: string;
  rangeOfMotion?: string;
  resistance?: string;
  equipment?: string;
  difficultyLevel?: string;
  patientDescription?: string;
  clinicalDescription?: string;
  audioCue?: string;
  /**
   * Odpoczynek po ćwiczeniu (s), zapisywany w overridesJson pozycji. `null` = wyczyszczone (auto, bez klucza),
   * `undefined` = nie ruszone, `0` = bez odpoczynku.
   */
  restAfterExercise?: number | null;
  /** SPEC-061: pozycja rozgrzewki; zapisywana po utworzeniu zestawu przez `updateExerciseSetDependencies`. */
  isWarmup?: boolean;
  customImages?: string[];
  /**
   * Effective enrichment draft for personalization (SPEC-024).
   * Write-path diffs this against exercise.enrichmentData.
   */
  enrichment?: ExerciseEnrichmentData;
  /**
   * Content override inherited from the source mapping while the exercise's own content is not loaded
   * (enrichment undefined). Saved as-is; once the content loads it is applied on top of it.
   */
  enrichmentOverride?: EnrichmentOverride;
  // Structured load (alternative to individual load fields)
  load?: {
    loadWeightKg?: number | null;
    loadSource?: string | null;
    type: 'weight' | 'band' | 'bodyweight' | 'other';
    value?: number;
    unit?: 'kg' | 'lbs' | 'level';
    text: string;
  };
}

export interface ExerciseSetBuilderProps {
  // Set name
  name: string;
  onNameChange: (name: string) => void;
  namePlaceholder?: string;
  nameLabel?: string;

  /** Optional set description; when provided with onDescriptionChange, shows description field under name. */
  description?: string;
  onDescriptionChange?: (description: string) => void;
  descriptionPlaceholder?: string;

  // Exercises state (instances + params)
  selectedInstances: ExerciseInstance[];
  onSelectedInstancesChange: (instances: ExerciseInstance[]) => void;
  exerciseParams: Map<string, ExerciseParams>;
  onExerciseParamsChange: (params: Map<string, ExerciseParams>) => void;

  /** Every exercise record the picker knows (listed, popular and chosen); chosen instances resolve here. */
  availableExercises: BuilderExercise[];
  /** Library list from server pages (search, source tab, popular, show more); see useExercisePickerLibrary. */
  library: ExercisePickerLibraryView;

  // Tags for filtering
  tags?: ExerciseTag[];

  // AI integration
  showAI?: boolean;
  onAIClick?: () => void;
  aiButtonLabel?: string;
  isAIGenerating?: boolean;

  // When true, name is rendered by parent (e.g. in wizard toolbar); no Name Section block.
  hideNameSection?: boolean;

  // Preview exercise callback
  onPreviewExercise?: (exercise: BuilderExercise, params?: ExerciseParams) => void;

  // Test IDs prefix
  testIdPrefix?: string;

  /** When set, instances with these IDs are shown read-only (e.g. already in set). */
  readonlyInstanceIds?: Set<string>;
  /**
   * Card persistence surface. Use `patientPlan` in assignment wizard for full personalization.
   * Default `mapping` keeps inherited section for TEMPLATE set builders.
   */
  cardSurface?: 'mapping' | 'patientPlan';
  /** Optional quick action rendered in exercise library list; receives the current search phrase. */
  onCreateExercise?: (searchQuery: string) => void;
  isCreatingExercise?: boolean;
  createExerciseLabel?: string;
  createExerciseDescription?: string;
  createExerciseTestId?: string;
  /**
   * SPEC-061: przełącznik „Rozgrzewka” przy ćwiczeniach; oznaczone idą na początek listy. Tylko tam, gdzie zapis
   * po utworzeniu zestawu wysyła flagę (kreator zestawu, kreator przypisania).
   */
  showWarmupToggle?: boolean;
}

// ============================================================
// EXERCISE PICKER ITEM
// ============================================================

function ExercisePickerItem({
  exercise,
  testIdPrefix,
  instanceCount,
  onAdd,
  onPreview,
  getExerciseTags,
}: {
  exercise: BuilderExercise;
  testIdPrefix: string;
  instanceCount: number;
  onAdd: () => void;
  onPreview: () => void;
  getExerciseTags: (ex: BuilderExercise) => ExerciseTag[];
}) {
  // Bez zdjęcia klatka z filmu YouTube (ćwiczenia z samym filmem).
  const imageUrl = getExerciseCardPreview(exercise).imageUrl ?? null;
  const handleCardKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onAdd();
    }
  };

  // Warm up cache HTTP wariantu next/image, którego za chwilę użyje karta
  // (`<ExerciseThumbnail sizes="48px">`). Strzelamy na pierwszej możliwej
  // interakcji - hover lub mousedown - żeby request startował zanim React
  // zdąży zamontować nową kartę po `onAdd`.
  const prefetchThumb = useCallback(() => {
    if (!imageUrl || globalThis.window === undefined) return;
    const img = new globalThis.Image();
    img.src = imageUrl;
  }, [imageUrl]);

  return (
    <div
      data-testid={`${testIdPrefix}-picker-${exercise.id}`}
      role="button"
      tabIndex={0}
      onClick={onAdd}
      onKeyDown={handleCardKeyDown}
      onPointerEnter={prefetchThumb}
      onMouseDown={prefetchThumb}
      aria-label={`Dodaj ćwiczenie: ${exercise.name}`}
      className={cn(
        'w-full flex items-center gap-3 p-2.5 rounded-xl text-left transition-all duration-200 border overflow-hidden min-w-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
        instanceCount > 0
          ? 'bg-surface-light border-border/80 opacity-80'
          : 'bg-surface/50 hover:bg-surface-light border-border/50 hover:border-border'
      )}
    >
      <button
        data-testid={`${testIdPrefix}-preview-${exercise.id}`}
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onPreview();
        }}
        className="group cursor-pointer"
        aria-label={`Podgląd ćwiczenia: ${exercise.name}`}
      >
        <ExerciseThumbnail
          src={imageUrl}
          sizeClass="h-9 w-9"
          loading="lazy"
          overlay={
            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
              <Eye className="h-3 w-3 text-white" />
            </div>
          }
        />
      </button>

      <div className="flex-1 min-w-0">
        <p className="font-medium text-sm truncate">{exercise.name}</p>
        {!HIDE_EXERCISE_TAGS && (
          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
            {getExerciseTags(exercise)
              .slice(0, 1)
              .map((tag) => (
                <ColorBadge key={tag.id} color={tag.color} size="sm">
                  {tag.name}
                </ColorBadge>
              ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2">
        <ExerciseDemoBadge exerciseId={exercise.id} testId={`${testIdPrefix}-demo-${exercise.id}`} />
        {instanceCount > 0 && (
          <span className="text-[10px] font-bold text-primary px-1.5 py-0.5 rounded-md bg-primary/10 border border-primary/20">
            {instanceCount}x
          </span>
        )}
        <Button
          data-testid={`${testIdPrefix}-add-${exercise.id}`}
          size="icon"
          variant="secondary"
          onClick={(event) => {
            event.stopPropagation();
            onAdd();
          }}
          className="h-8 w-8 rounded-lg bg-surface-light hover:bg-primary hover:text-primary-foreground border-border transition-all"
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function ExerciseLibraryActionItem({
  label,
  description,
  onClick,
  isLoading = false,
  testId,
}: {
  label: string;
  description: string;
  onClick: () => void;
  isLoading?: boolean;
  testId?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isLoading}
      className="w-full flex items-center gap-3 p-2.5 rounded-xl text-left transition-all duration-200 border bg-surface/50 hover:bg-surface-light border-border/50 hover:border-border disabled:opacity-50 disabled:pointer-events-none"
      data-testid={testId}
    >
      <div className="h-9 w-9 rounded-lg shrink-0 relative bg-surface-light border border-border/60 flex items-center justify-center">
        {isLoading ? (
          <Loader2 className="h-4 w-4 text-primary animate-spin" />
        ) : (
          <Plus className="h-4 w-4 text-muted-foreground" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-sm truncate">{label}</p>
        <p className="text-xs text-muted-foreground truncate">{description}</p>
      </div>
      <div className="h-8 w-8 rounded-lg bg-surface-light border border-border flex items-center justify-center transition-all">
        {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
      </div>
    </button>
  );
}

// ============================================================
// SORTABLE EXERCISE CARD - uses shared ExerciseExecutionCard
// ============================================================

type ExerciseParamValue = ExerciseParams[keyof ExerciseParams];

function applyCardPatchToParams(
  patch: Partial<ExerciseExecutionCardData>,
  onUpdateParams: (field: keyof ExerciseParams, value: ExerciseParamValue) => void
): void {
  if ('sets' in patch) onUpdateParams('sets', patch.sets);
  if ('reps' in patch) onUpdateParams('reps', patch.reps);
  if ('duration' in patch) onUpdateParams('duration', patch.duration);
  if ('executionTime' in patch) onUpdateParams('executionTime', patch.executionTime);
  if ('restSets' in patch) onUpdateParams('restSets', patch.restSets);
  if ('restReps' in patch) onUpdateParams('restReps', patch.restReps);
  if ('preparationTime' in patch) onUpdateParams('preparationTime', patch.preparationTime);
  if ('tempo' in patch) onUpdateParams('tempo', patch.tempo);
  if ('notes' in patch) onUpdateParams('notes', patch.notes);
  if ('customName' in patch) onUpdateParams('customName', patch.customName);
  if ('customDescription' in patch) onUpdateParams('customDescription', patch.customDescription);
  if ('side' in patch) onUpdateParams('exerciseSide', patch.side);
  if ('rangeOfMotion' in patch) onUpdateParams('rangeOfMotion', patch.rangeOfMotion);
  if ('resistance' in patch) onUpdateParams('resistance', patch.resistance);
  if ('equipment' in patch) onUpdateParams('equipment', patch.equipment);
  if ('difficultyLevel' in patch) onUpdateParams('difficultyLevel', patch.difficultyLevel);
  if ('patientDescription' in patch) onUpdateParams('patientDescription', patch.patientDescription);
  if ('clinicalDescription' in patch) {
    onUpdateParams('clinicalDescription', patch.clinicalDescription);
  }
  if ('audioCue' in patch) onUpdateParams('audioCue', patch.audioCue);
  if ('restAfterExercise' in patch) onUpdateParams('restAfterExercise', patch.restAfterExercise ?? null);
  if ('enrichment' in patch) onUpdateParams('enrichment', patch.enrichment);
  if ('loadKg' in patch) {
    const loadFields = buildExerciseLoadParamFields(patch.loadKg);
    onUpdateParams('loadWeightKg', loadFields.loadWeightKg);
    onUpdateParams('loadSource', loadFields.loadSource);
    onUpdateParams('loadType', loadFields.loadType);
    onUpdateParams('loadValue', loadFields.loadValue);
    onUpdateParams('loadUnit', loadFields.loadUnit);
    onUpdateParams('loadText', loadFields.loadText);
  }
}

function SortableExerciseCard({
  instanceId,
  exercise,
  index,
  params,
  onUpdateParams,
  onRemove,
  onPreview,
  testIdPrefix,
  isReadonly,
  isContentLoading = false,
  cardSurface = 'mapping',
  onToggleWarmup,
}: {
  instanceId: string;
  exercise: BuilderExercise;
  index: number;
  params: ExerciseParams;
  onUpdateParams: (field: keyof ExerciseParams, value: ExerciseParamValue) => void;
  onRemove: () => void;
  onPreview: () => void;
  testIdPrefix?: string;
  isReadonly?: boolean;
  /** Patient content (enrichment) of this exercise is still loading; editing it now would start from blank. */
  isContentLoading?: boolean;
  cardSurface?: 'mapping' | 'patientPlan';
  /** Set = przełącznik „Rozgrzewka” nad kartą (SPEC-061). */
  onToggleWarmup?: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: instanceId,
    disabled: isReadonly,
  });

  const cardData = useMemo(() => fromBuilderExercise(exercise, params), [exercise, params]);

  const handleChange = useCallback(
    (patch: Partial<ExerciseExecutionCardData>) => {
      applyCardPatchToParams(patch, onUpdateParams);
    },
    [onUpdateParams]
  );

  const dragHandle = isReadonly ? (
    <div className="p-1 shrink-0 cursor-default opacity-50" aria-hidden>
      <GripVertical className="h-4 w-4 text-muted-foreground/50" />
    </div>
  ) : (
    <button
      data-testid={`${testIdPrefix ?? 'set-builder'}-drag-${instanceId}`}
      type="button"
      {...attributes}
      {...listeners}
      className="p-1 rounded hover:bg-surface-light cursor-grab active:cursor-grabbing touch-none shrink-0"
    >
      <GripVertical className="h-4 w-4 text-muted-foreground/50" />
    </button>
  );

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      className={cn('min-w-0 transition-all', isDragging && 'shadow-lg opacity-70 z-50', isReadonly && 'opacity-90')}
      data-testid={testIdPrefix ? `${testIdPrefix}-exercise-${exercise.id}` : undefined}
    >
      {onToggleWarmup && !isReadonly && (
        <div className="mb-1.5 flex justify-end">
          <Button
            type="button"
            size="sm"
            variant={params.isWarmup ? 'tinted' : 'ghost'}
            aria-pressed={params.isWarmup === true}
            onClick={onToggleWarmup}
            data-testid={`${testIdPrefix ?? 'set-builder'}-warmup-toggle-${exercise.id}`}
          >
            <Flame className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Rozgrzewka
          </Button>
        </div>
      )}
      <ExerciseExecutionCard
        mode={isReadonly || isContentLoading ? 'view' : 'edit'}
        surface={cardSurface}
        exercise={cardData}
        onChange={handleChange}
        onRemove={isReadonly ? undefined : onRemove}
        onPreview={onPreview}
        onOpenDetails={onPreview}
        dragHandle={dragHandle}
        index={index + 1}
        testIdPrefix={testIdPrefix ?? 'set-builder'}
        readOnlyReason={
          isReadonly ? 'W zestawie wcześniej' : isContentLoading ? 'Wczytywanie treści ćwiczenia…' : undefined
        }
        className={
          isReadonly ? 'border-status-warning/20 bg-status-warning-muted ring-1 ring-status-warning/15' : undefined
        }
      />
    </div>
  );
}

// ============================================================
// MAIN COMPONENT - EXERCISE SET BUILDER
// ============================================================

export function ExerciseSetBuilder({
  name,
  onNameChange,
  namePlaceholder = 'np. Rehabilitacja kolana - tydzień 1',
  selectedInstances,
  onSelectedInstancesChange,
  exerciseParams,
  onExerciseParamsChange,
  availableExercises,
  library,
  showAI = false,
  onAIClick,
  aiButtonLabel = 'Wygeneruj nazwę AI',
  isAIGenerating = false,
  description,
  onDescriptionChange,
  descriptionPlaceholder = 'Opis zestawu (opcjonalnie)',
  hideNameSection = false,
  onPreviewExercise,
  testIdPrefix = 'set-builder',
  readonlyInstanceIds,
  cardSurface = 'mapping',
  onCreateExercise,
  isCreatingExercise = false,
  createExerciseLabel = 'Utwórz nowe ćwiczenie',
  createExerciseDescription = 'Dodaj ćwiczenie i od razu wstaw je do planu',
  createExerciseTestId = 'assignment-create-exercise-tile-btn',
  showWarmupToggle = false,
}: Readonly<ExerciseSetBuilderProps>) {
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [instanceToRemove, setInstanceToRemove] = useState<string | null>(null);

  // DnD sensors
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // Tag helpers
  const getExerciseTags = useCallback((ex: BuilderExercise): ExerciseTag[] => {
    return [...(ex.mainTags || []), ...(ex.additionalTags || [])].filter((tag) => tag && tag.name);
  }, []);

  const exerciseById = useMemo(
    () => new Map(availableExercises.map((exercise) => [exercise.id, exercise])),
    [availableExercises]
  );
  const resolveExercises = useCallback(
    (exerciseIds: readonly string[]) =>
      exerciseIds
        .map((exerciseId) => exerciseById.get(exerciseId))
        .filter((exercise): exercise is BuilderExercise => exercise !== undefined),
    [exerciseById]
  );

  const { search: searchQuery, sourceFilter, counts } = library;
  const popularExercises = useMemo(() => resolveExercises(library.popularIds), [library.popularIds, resolveExercises]);
  const pageExercises = useMemo(() => resolveExercises(library.itemIds), [library.itemIds, resolveExercises]);

  const createExercisePhrase = exerciseNameFromSearch(searchQuery);

  // Popularne są pokazane osobno nad listą, więc lista „Wszystkie” ich nie powtarza.
  const showPopular = !searchQuery.trim() && sourceFilter === 'all' && popularExercises.length > 0;
  const listedExercises = useMemo(() => {
    if (!showPopular) return pageExercises;
    const popularIds = new Set(popularExercises.map((e) => e.id));
    return pageExercises.filter((e) => !popularIds.has(e.id));
  }, [pageExercises, popularExercises, showPopular]);

  // Params helpers
  const getDefaultParams = useCallback(
    (exercise: BuilderExercise): ExerciseParams => getExerciseDefaultParams(exercise),
    []
  );

  // Picker lists load enrichment only for chosen exercises, so params seeded before it arrived get it here.
  const resolveInstanceParams = useCallback(
    (instanceId: string, exercise: BuilderExercise): ExerciseParams => {
      const stored = exerciseParams.get(instanceId) || getDefaultParams(exercise);
      if (stored.enrichment !== undefined || exercise.enrichmentData === undefined) return stored;
      return { ...stored, enrichment: applyEnrichmentOverride(exercise.enrichmentData, stored.enrichmentOverride) };
    },
    [exerciseParams, getDefaultParams]
  );

  const updateExerciseParams = useCallback(
    (instanceId: string, field: keyof ExerciseParams, value: ExerciseParamValue) => {
      const next = new Map(exerciseParams);
      const instance = selectedInstances.find((i) => i.instanceId === instanceId);
      const exercise = instance ? exerciseById.get(instance.exerciseId) : undefined;

      const current = exercise
        ? resolveInstanceParams(instanceId, exercise)
        : next.get(instanceId) || EMPTY_EXERCISE_PARAMS;
      const normalizedValue = typeof value === 'number' ? Math.max(0, value) : value;
      next.set(instanceId, { ...current, [field]: normalizedValue });
      onExerciseParamsChange(next);
    },
    [exerciseById, resolveInstanceParams, selectedInstances, exerciseParams, onExerciseParamsChange]
  );

  const toggleWarmup = useCallback(
    (instanceId: string, exercise: BuilderExercise) => {
      const current = resolveInstanceParams(instanceId, exercise);
      const next = new Map(exerciseParams);
      next.set(instanceId, { ...current, isWarmup: !current.isWarmup });
      onExerciseParamsChange(next);
      onSelectedInstancesChange(
        orderWarmupFirst(selectedInstances, (instance) => next.get(instance.instanceId)?.isWarmup === true)
      );
    },
    [exerciseParams, onExerciseParamsChange, onSelectedInstancesChange, resolveInstanceParams, selectedInstances]
  );

  const addExerciseToSet = useCallback(
    (exercise: BuilderExercise) => {
      const instanceId = `${exercise.id}-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;

      onSelectedInstancesChange([...selectedInstances, { instanceId, exerciseId: exercise.id }]);

      const next = new Map(exerciseParams);
      next.set(instanceId, getDefaultParams(exercise));
      onExerciseParamsChange(next);
    },
    [getDefaultParams, selectedInstances, exerciseParams, onSelectedInstancesChange, onExerciseParamsChange]
  );

  const removeInstance = useCallback(
    (instanceId: string) => {
      onSelectedInstancesChange(selectedInstances.filter((i) => i.instanceId !== instanceId));
      const next = new Map(exerciseParams);
      next.delete(instanceId);
      onExerciseParamsChange(next);
    },
    [selectedInstances, exerciseParams, onSelectedInstancesChange, onExerciseParamsChange]
  );

  const handleConfirmClear = useCallback(() => {
    onSelectedInstancesChange([]);
    onExerciseParamsChange(new Map());
    setShowClearConfirm(false);
  }, [onSelectedInstancesChange, onExerciseParamsChange]);

  const handleConfirmRemoveInstance = useCallback(() => {
    if (!instanceToRemove) return;
    removeInstance(instanceToRemove);
    setInstanceToRemove(null);
  }, [instanceToRemove, removeInstance]);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (over && active.id !== over.id) {
        const oldIndex = selectedInstances.findIndex((i) => i.instanceId === active.id);
        const newIndex = selectedInstances.findIndex((i) => i.instanceId === over.id);
        onSelectedInstancesChange(arrayMove(selectedInstances, oldIndex, newIndex));
      }
    },
    [selectedInstances, onSelectedInstancesChange]
  );

  // Resolved instances with exercise data
  const selectedInstancesData = useMemo(() => {
    return selectedInstances
      .map((si) => {
        const exercise = exerciseById.get(si.exerciseId);
        return exercise ? { ...si, exercise } : null;
      })
      .filter((item): item is { instanceId: string; exerciseId: string; exercise: BuilderExercise } => item !== null);
  }, [exerciseById, selectedInstances]);

  // Sum of the cards' own durations, so the header never disagrees with a card.
  const totalSetDuration = useMemo(() => {
    let totalSeconds = 0;
    let isEstimate = false;

    for (const { instanceId, exercise } of selectedInstancesData) {
      const params = exerciseParams.get(instanceId) || getDefaultParams(exercise);
      const duration = calculateCardTotalSeconds(fromBuilderExercise(exercise, params));

      totalSeconds += duration.seconds;
      isEstimate = isEstimate || duration.isEstimate;
    }

    return { seconds: totalSeconds, isEstimate };
  }, [selectedInstancesData, exerciseParams, getDefaultParams]);

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {!hideNameSection && (
        <div className="px-4 py-2 border-b border-border space-y-2 min-h-0">
          <div className="group flex-1 flex items-center gap-2 rounded-md border border-transparent px-2 py-1.5 min-h-[36px] hover:bg-surface-light/80 hover:border-border focus-within:bg-surface focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 transition-colors cursor-text">
            <input
              data-testid={`${testIdPrefix}-name-input`}
              type="text"
              value={name}
              onChange={(e) => onNameChange(e.target.value)}
              placeholder={namePlaceholder}
              autoComplete="off"
              className="flex-1 min-w-0 bg-transparent text-base font-semibold text-foreground placeholder-muted-foreground/50 focus:outline-none border-none p-0 cursor-text"
            />
            <Pencil className="h-3.5 w-3.5 text-muted-foreground shrink-0" aria-hidden />
            {showAI && onAIClick && (
              <button
                data-testid={`${testIdPrefix}-ai-btn`}
                type="button"
                onPointerDown={(event) => {
                  event.stopPropagation();
                }}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onAIClick();
                }}
                title={aiButtonLabel}
                aria-label={aiButtonLabel}
                disabled={isAIGenerating}
                className={cn(
                  'p-1 rounded shrink-0',
                  isAIGenerating
                    ? 'text-muted-foreground cursor-not-allowed opacity-50'
                    : 'text-muted-foreground hover:text-secondary hover:bg-secondary/10'
                )}
              >
                {isAIGenerating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
              </button>
            )}
          </div>
          {onDescriptionChange != null && (
            <Textarea
              data-testid={`${testIdPrefix}-description-input`}
              value={description ?? ''}
              onChange={(e) => onDescriptionChange(e.target.value)}
              placeholder={descriptionPlaceholder}
              className="min-h-[60px] resize-none text-sm bg-transparent border-border/50 focus:border-primary"
            />
          )}
        </div>
      )}

      {/* Main Content - Split View */}
      <div className="flex-1 flex overflow-hidden">
        {/* LEFT COLUMN - Library (40%) */}
        <div className="w-full lg:w-[40%] flex flex-col border-r border-border min-w-0">
          {/* Search header */}
          <div className="h-[72px] px-6 py-4 border-b border-border flex items-center shrink-0">
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                data-testid={`${testIdPrefix}-search-input`}
                value={searchQuery}
                onChange={(e) => library.onSearchChange(e.target.value)}
                placeholder="Szukaj ćwiczeń..."
                className="h-10 pl-10 bg-surface border-border placeholder:text-muted-foreground/50"
              />
            </div>
          </div>

          {/* Source filters */}
          <div className="px-6 py-3 border-b border-border bg-surface/30 shrink-0">
            <div className="flex flex-wrap gap-1.5">
              <button
                data-testid={`${testIdPrefix}-filter-all`}
                type="button"
                onClick={() => library.onSourceFilterChange('all')}
                className={cn(
                  'px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all border flex items-center gap-1.5',
                  sourceFilter === 'all'
                    ? 'border-primary/40 bg-primary/10 ring-1 ring-primary/20 text-primary'
                    : 'border-border/40 bg-surface/50 text-muted-foreground hover:bg-surface-light hover:text-foreground hover:border-border'
                )}
              >
                <Dumbbell className="h-3.5 w-3.5 shrink-0" />
                <span>Wszystkie</span>
                <span className="font-semibold">{counts?.all}</span>
              </button>
              <button
                data-testid={`${testIdPrefix}-filter-organization`}
                type="button"
                onClick={() => library.onSourceFilterChange('organization')}
                className={cn(
                  'px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all border flex items-center gap-1.5',
                  sourceFilter === 'organization'
                    ? 'border-info/40 bg-info/10 ring-1 ring-info/20 text-info'
                    : 'border-border/40 bg-surface/50 text-muted-foreground hover:bg-surface-light hover:text-foreground hover:border-border'
                )}
              >
                <Dumbbell className="h-3.5 w-3.5 shrink-0" />
                <span>Moje ćwiczenia</span>
                <span className="font-semibold">{counts?.organization}</span>
              </button>
              <button
                data-testid={`${testIdPrefix}-filter-fiziyo`}
                type="button"
                onClick={() => library.onSourceFilterChange('fiziyo')}
                className={cn(
                  'px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all border flex items-center gap-1.5',
                  sourceFilter === 'fiziyo'
                    ? 'border-violet/40 bg-violet/10 ring-1 ring-violet/20 text-violet'
                    : 'border-border/40 bg-surface/50 text-muted-foreground hover:bg-surface-light hover:text-foreground hover:border-border'
                )}
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>FiziYo</span>
                <span className="font-semibold">{counts?.fiziyo}</span>
              </button>
            </div>
          </div>

          {/* Exercise list */}
          <ScrollArea className="flex-1">
            <div className="p-4">
              {onCreateExercise && (
                <div className="mb-3">
                  <ExerciseLibraryActionItem
                    label={createExercisePhrase ? `Utwórz „${createExercisePhrase}”` : createExerciseLabel}
                    description={createExerciseDescription}
                    onClick={() => onCreateExercise(searchQuery)}
                    isLoading={isCreatingExercise}
                    testId={createExerciseTestId}
                  />
                </div>
              )}
              {library.loading ? (
                <div className="flex items-center justify-center py-16">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : listedExercises.length === 0 && !showPopular ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <Dumbbell className="h-12 w-12 text-muted-foreground/50 mb-4" />
                  <p className="text-sm font-medium text-muted-foreground">
                    {searchQuery ? 'Brak wyników wyszukiwania' : 'Brak ćwiczeń w tej kategorii'}
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Popular - show at top when no search/filter active */}
                  {showPopular && (
                    <div>
                      <div className="flex items-center gap-2 mb-3">
                        <TrendingUp className="h-4 w-4 text-primary" />
                        <h4 className="text-sm font-semibold">Popularne</h4>
                        <span className="text-xs text-muted-foreground">najczęściej używane</span>
                      </div>
                      <div className="grid gap-2">
                        {popularExercises.map((exercise) => (
                          <ExercisePickerItem
                            key={`popular-${exercise.id}`}
                            testIdPrefix={testIdPrefix}
                            exercise={exercise}
                            instanceCount={selectedInstances.filter((si) => si.exerciseId === exercise.id).length}
                            onAdd={() => addExerciseToSet(exercise)}
                            onPreview={() => onPreviewExercise?.(exercise)}
                            getExerciseTags={getExerciseTags}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {/* All exercises */}
                  <div>
                    {showPopular && (
                      <div className="flex items-center gap-2 mb-3">
                        <Dumbbell className="h-4 w-4 text-muted-foreground" />
                        <h4 className="text-sm font-semibold">Wszystkie ćwiczenia</h4>
                      </div>
                    )}
                    <div className="grid gap-2">
                      {listedExercises.map((exercise) => (
                        <ExercisePickerItem
                          key={exercise.id}
                          testIdPrefix={testIdPrefix}
                          exercise={exercise}
                          instanceCount={selectedInstances.filter((si) => si.exerciseId === exercise.id).length}
                          onAdd={() => addExerciseToSet(exercise)}
                          onPreview={() => onPreviewExercise?.(exercise)}
                          getExerciseTags={getExerciseTags}
                        />
                      ))}
                    </div>
                    {library.loadingMore && (
                      <div className="flex justify-center py-2">
                        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                      </div>
                    )}
                    <ShowMoreTrigger
                      remaining={library.loadingMore ? 0 : library.remaining}
                      onShowMore={library.loadMore}
                      dataTestId={`${testIdPrefix}-show-more-btn`}
                    />
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>
        </div>

        {/* RIGHT COLUMN - Canvas/Set (60%) */}
        <div className="hidden lg:flex lg:flex-1 flex-col bg-surface/30 overflow-hidden min-w-0">
          {/* Header with Hero Duration */}
          <div className="h-[72px] px-6 py-4 border-b border-border flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <h3 className="font-semibold text-sm text-foreground">W zestawie</h3>
              <Badge
                variant="secondary"
                className="h-5 px-1.5 text-[10px] bg-surface-light text-muted-foreground border-border shrink-0"
              >
                {selectedInstances.length}
              </Badge>

              {/* Hero Duration Badge */}
              {totalSetDuration.seconds > 0 && (
                <div
                  data-testid={`${testIdPrefix}-total-duration`}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary/10 border border-primary/20 shrink-0"
                >
                  <Timer className="h-3.5 w-3.5 text-primary" />
                  <span className="text-sm font-bold text-primary">
                    {formatExerciseDuration(totalSetDuration.seconds, totalSetDuration.isEstimate)}
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Button
                data-testid={`${testIdPrefix}-clear-btn`}
                variant="ghost"
                size="sm"
                className="h-7 text-[10px] text-muted-foreground hover:text-destructive"
                onClick={() => setShowClearConfirm(true)}
                disabled={selectedInstances.length === 0}
              >
                Wyczyść
              </Button>
            </div>
          </div>

          {/* Exercise list with inline editing */}
          <div className="flex-1 overflow-y-auto overflow-x-hidden bg-surface/20 min-h-0">
            {selectedInstancesData.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center px-6">
                <div className="h-16 w-16 rounded-full bg-surface-light flex items-center justify-center mb-4 border border-border">
                  <Plus className="h-6 w-6 text-muted-foreground" />
                </div>
                <p className="text-sm font-medium text-muted-foreground">Twój zestaw jest pusty</p>
                <p className="text-xs text-muted-foreground/80 mt-2 max-w-[200px]">
                  Wybierz ćwiczenia z biblioteki po lewej, aby dodać je do treningu.
                </p>
              </div>
            ) : (
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                <SortableContext
                  items={selectedInstances.map((i) => i.instanceId)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="p-4 space-y-3">
                    {selectedInstancesData.map((data, index) => (
                      <SortableExerciseCard
                        key={data.instanceId}
                        instanceId={data.instanceId}
                        exercise={data.exercise}
                        index={index}
                        params={resolveInstanceParams(data.instanceId, data.exercise)}
                        onUpdateParams={(field, value) => updateExerciseParams(data.instanceId, field, value)}
                        onRemove={() => setInstanceToRemove(data.instanceId)}
                        onPreview={() =>
                          onPreviewExercise?.(data.exercise, resolveInstanceParams(data.instanceId, data.exercise))
                        }
                        testIdPrefix={testIdPrefix}
                        isReadonly={readonlyInstanceIds?.has(data.instanceId) ?? false}
                        isContentLoading={data.exercise.enrichmentData === undefined}
                        cardSurface={cardSurface}
                        onToggleWarmup={
                          showWarmupToggle ? () => toggleWarmup(data.instanceId, data.exercise) : undefined
                        }
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={showClearConfirm}
        onOpenChange={setShowClearConfirm}
        title="Wyczyścić zestaw?"
        description="Ta akcja usunie wszystkie ćwiczenia z listy. Czy chcesz kontynuować?"
        confirmText="Tak, wyczyść"
        cancelText="Anuluj"
        variant="destructive"
        onConfirm={handleConfirmClear}
      />

      <ConfirmDialog
        open={instanceToRemove !== null}
        onOpenChange={(open) => {
          if (!open) setInstanceToRemove(null);
        }}
        title="Usunąć ćwiczenie?"
        description="To ćwiczenie zostanie usunięte z zestawu. Czy chcesz kontynuować?"
        confirmText="Tak, usuń"
        cancelText="Anuluj"
        variant="destructive"
        onConfirm={handleConfirmRemoveInstance}
      />
    </div>
  );
}
