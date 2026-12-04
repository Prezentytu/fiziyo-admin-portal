'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Activity, BarChart3, CheckCircle2, Flame, FolderKanban, RefreshCw } from 'lucide-react';

import { LoadingState } from '@/components/shared/LoadingState';
import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';

import { TherapyStatusCard } from './TherapyStatusCard';
import { FeelingsHeatmap } from './FeelingsHeatmap';
import { EventJournal } from './EventJournal';
import { NextStepCard } from './NextStepCard';
import { ExerciseExecutionLog } from './ExerciseExecutionLog';
import { SetProgressCard } from './SetProgressCard';

import {
  GET_ALL_EXERCISE_SETS_PROGRESS_QUERY,
  GET_EXERCISE_PROGRESS_BY_USER_QUERY,
} from '@/graphql/queries/exerciseProgress.queries';
import { GET_PATIENT_ACTIVITY_REPORT_QUERY } from '@/graphql/queries/therapists.queries';
import { GET_PATIENT_ASSIGNMENTS_BY_USER_QUERY } from '@/graphql/queries/patientAssignments.queries';
import {
  GET_PATIENT_WEEKLY_ADHERENCE_QUERY,
  GET_PATIENT_WORKOUT_SESSIONS_QUERY,
} from '@/graphql/queries/workoutSessions.queries';
import {
  calculateTherapyStatus,
  generateHeatmapData,
  formatRelativeDate,
  type ExerciseProgressData,
  type PatientAssignmentData,
} from '@/lib/therapyStatus';
import { summarizeCompletionQuality } from './utils/completionQualitySummary';
import { buildWeeklyGoalRows, formatWeekRange } from './utils/weeklyGoalRows';

interface ActivityReportProps {
  readonly patientId: string;
  readonly heatmapDays?: number;
  readonly journalDays?: number;
  readonly onSendMessage?: () => void;
  readonly onSendPraise?: () => void;
  readonly onEditPlan?: () => void;
  readonly onCall?: () => void;
  /** SPEC-067: executions saved from the account owner's login, marked in the log. */
  readonly recordedByOthers?: ReadonlySet<string>;
  readonly recordedByLabel?: string;
  /** Extra refetch run with the manual refresh (e.g. the SPEC-067 "recorded from" query). */
  readonly onRefresh?: () => Promise<unknown>;
}

interface PatientAssignmentsQueryItem {
  id: string;
  completionCount?: number | null;
  currentCycleStartedAt?: string | null;
  exerciseSet?: {
    name?: string | null;
  } | null;
  startDate?: string | null;
  endDate?: string | null;
  status?: string | null;
  frequency?: PatientAssignmentData['frequency'];
}

interface ExerciseSetProgressQueryItem {
  assignmentId: string;
  exerciseSetId?: string | null;
  exerciseSetName?: string | null;
  totalExercises: number;
  completedExercises: number;
  lastCompletedAt?: string | null;
}

interface ExerciseProgressQueryResponse {
  exerciseProgress?: ExerciseProgressData[];
}

interface PatientAssignmentsQueryResponse {
  patientAssignments?: PatientAssignmentsQueryItem[];
}

interface ExerciseSetProgressQueryResponse {
  allExerciseSetsProgress?: ExerciseSetProgressQueryItem[];
}

interface PatientActivityReportQueryResponse {
  patientActivityReport?: {
    summary?: {
      completedExercises: number;
      totalExercises: number;
      overallCompletionPercentage: number;
      totalCompletedSessions: number;
      totalExerciseSets: number;
    } | null;
  } | null;
}

interface PatientWorkoutSessionsQueryResponse {
  patientWorkoutSessions?: Array<{
    sessionId: string;
    localDate: string;
    state: string;
    events: Array<{
      eventId: string;
      exerciseId: string;
      completionMethod?: string | null;
      completionQuality?: string | null;
      skippedSegments?: number | null;
      occurredAt: string;
    }>;
  }>;
}

interface PatientWeeklyAdherenceQueryResponse {
  patientWeeklyAdherence?: Array<{
    assignmentId: string;
    targetSessions: number;
    completedSessions: number;
    weekStartDate: string;
    weekEndDate: string;
  }>;
}

export const PROGRESS_POLL_MS = 60_000;
const EMPTY_WORKOUT_SESSIONS: NonNullable<PatientWorkoutSessionsQueryResponse['patientWorkoutSessions']> = [];

export function ActivityReport({
  patientId,
  heatmapDays = 28,
  journalDays = 5,
  onSendMessage,
  onSendPraise,
  onEditPlan,
  onCall,
  recordedByOthers,
  onRefresh,
  recordedByLabel,
}: ActivityReportProps) {
  const [lastRefreshedAt, setLastRefreshedAt] = useState<Date>(() => new Date());

  const reportPeriod = useMemo(() => {
    const periodEnd = new Date();
    const periodStart = new Date(periodEnd);
    periodStart.setDate(periodEnd.getDate() - 30);
    return {
      periodStart: periodStart.toISOString(),
      periodEnd: periodEnd.toISOString(),
    };
  }, []);

  const commonQueryOptions = {
    fetchPolicy: 'cache-and-network' as const,
    pollInterval: PROGRESS_POLL_MS,
    // Six queries poll together; pause them while the tab is in the background.
    skipPollAttempt: () => document.hidden,
    notifyOnNetworkStatusChange: true,
  };

  const {
    data: progressData,
    loading: progressLoading,
    error: progressError,
    refetch: refetchProgress,
  } = useQuery(GET_EXERCISE_PROGRESS_BY_USER_QUERY, {
    variables: { userId: patientId },
    ...commonQueryOptions,
  });

  const {
    data: assignmentsData,
    loading: assignmentsLoading,
    error: assignmentsError,
    refetch: refetchAssignments,
  } = useQuery(GET_PATIENT_ASSIGNMENTS_BY_USER_QUERY, {
    variables: { userId: patientId },
    ...commonQueryOptions,
  });

  const {
    data: setProgressData,
    loading: setProgressLoading,
    error: setProgressError,
    refetch: refetchSetProgress,
  } = useQuery(GET_ALL_EXERCISE_SETS_PROGRESS_QUERY, {
    variables: { userId: patientId },
    ...commonQueryOptions,
  });

  const {
    data: activityReportData,
    loading: activityReportLoading,
    error: activityReportError,
    refetch: refetchActivityReport,
  } = useQuery(GET_PATIENT_ACTIVITY_REPORT_QUERY, {
    variables: { patientId, ...reportPeriod },
    ...commonQueryOptions,
  });

  const {
    data: sessionsData,
    error: sessionsError,
    refetch: refetchSessions,
  } = useQuery(GET_PATIENT_WORKOUT_SESSIONS_QUERY, {
    variables: { patientId },
    ...commonQueryOptions,
    errorPolicy: 'all',
  });

  const {
    data: adherenceData,
    error: adherenceError,
    refetch: refetchAdherence,
  } = useQuery(GET_PATIENT_WEEKLY_ADHERENCE_QUERY, {
    variables: { patientId },
    ...commonQueryOptions,
    errorPolicy: 'all',
  });

  const hasCachedProgress = Boolean(
    (progressData as ExerciseProgressQueryResponse | undefined)?.exerciseProgress
  );
  const isInitialLoading =
    (progressLoading || assignmentsLoading || setProgressLoading || activityReportLoading) &&
    !hasCachedProgress;

  const queryError =
    progressError || assignmentsError || setProgressError || activityReportError;

  const handleRefresh = async () => {
    await Promise.all([
      refetchProgress(),
      refetchAssignments(),
      refetchSetProgress(),
      refetchActivityReport(),
      refetchSessions(),
      refetchAdherence(),
      onRefresh?.(),
    ]);
    setLastRefreshedAt(new Date());
  };

  const exerciseProgress =
    (progressData as ExerciseProgressQueryResponse | undefined)?.exerciseProgress || [];

  const rawAssignments = (assignmentsData as PatientAssignmentsQueryResponse | undefined)?.patientAssignments || [];
  const setProgress =
    (setProgressData as ExerciseSetProgressQueryResponse | undefined)?.allExerciseSetsProgress || [];
  const activityReportSummary = (activityReportData as PatientActivityReportQueryResponse | undefined)
    ?.patientActivityReport?.summary;
  const workoutSessions =
    (sessionsData as PatientWorkoutSessionsQueryResponse | undefined)?.patientWorkoutSessions || EMPTY_WORKOUT_SESSIONS;
  const weeklyAdherence =
    (adherenceData as PatientWeeklyAdherenceQueryResponse | undefined)?.patientWeeklyAdherence || [];

  const weeklyGoalRows = buildWeeklyGoalRows(weeklyAdherence, rawAssignments);
  const weeklyGoalRange = formatWeekRange(weeklyAdherence[0]?.weekStartDate, weeklyAdherence[0]?.weekEndDate);

  const qualitySummary = useMemo(() => {
    return summarizeCompletionQuality(workoutSessions.flatMap((session) => session.events || []));
  }, [workoutSessions]);

  const assignmentsForStatus: PatientAssignmentData[] = rawAssignments.map((assignment) => ({
    id: assignment.id,
    startDate: assignment.startDate,
    endDate: assignment.endDate,
    status: assignment.status,
    frequency: assignment.frequency,
  }));

  const therapyStatus = calculateTherapyStatus(exerciseProgress, assignmentsForStatus);
  const heatmapData = generateHeatmapData(exerciseProgress, assignmentsForStatus, heatmapDays);

  const lastActivity = exerciseProgress
    .filter((p) => p.completedAt && p.status === 'completed')
    .sort((a, b) => new Date(b.completedAt!).getTime() - new Date(a.completedAt!).getTime())[0];

  const lastActivityLabel = lastActivity?.completedAt ? formatRelativeDate(lastActivity.completedAt) : undefined;

  if (isInitialLoading) {
    return <LoadingState type="text" count={3} />;
  }

  if (queryError && exerciseProgress.length === 0 && rawAssignments.length === 0) {
    return (
      <div className="rounded-xl md:rounded-2xl border border-border/60 bg-background/40 dark:bg-background/20 py-12">
        <EmptyState
          icon={Activity}
          title="Nie udało się pobrać aktywności"
          description="Sprawdź połączenie i spróbuj ponownie."
        />
        <div className="mt-4 flex justify-center">
          <Button data-testid="patient-activity-retry-btn" type="button" variant="outline" onClick={() => void handleRefresh()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Odśwież
          </Button>
        </div>
      </div>
    );
  }

  if (exerciseProgress.length === 0 && rawAssignments.length === 0) {
    return (
      <div className="rounded-xl md:rounded-2xl border border-border/60 bg-background/40 dark:bg-background/20 py-12">
        <EmptyState
          icon={Activity}
          title="Brak danych aktywności"
          description="Ten pacjent nie ma jeszcze żadnych zarejestrowanych ćwiczeń"
        />
      </div>
    );
  }

  return (
    <div className="space-y-5 md:space-y-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          Ostatnia aktualizacja:{' '}
          {lastRefreshedAt.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })}
          {(sessionsError || adherenceError) && ' · część danych sesji niedostępna'}
        </p>
        <Button data-testid="patient-activity-refresh-btn" type="button" size="sm" variant="outline" onClick={() => void handleRefresh()}>
          <RefreshCw className="mr-2 h-3.5 w-3.5" />
          Odśwież
        </Button>
      </div>

      {activityReportSummary && (
        <div
          className="rounded-xl md:rounded-2xl border border-border/60 bg-background/40 dark:bg-background/20 p-5 md:p-6"
          data-testid="patient-activity-kpi-scorecard"
        >
          <p className="mb-4 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Raport okresowy · ostatnie 30 dni
          </p>
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-6 md:gap-8">
            <div className="flex items-center gap-4 sm:border-r sm:border-border/60 sm:pr-6 md:pr-8">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                <BarChart3 className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-[11px] font-medium text-muted-foreground">Realizacja planu</p>
                <p className="text-3xl font-bold leading-tight text-foreground">
                  {activityReportSummary.overallCompletionPercentage}%
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {activityReportSummary.overallCompletionPercentage > 0
                    ? 'w tym okresie'
                    : 'Brak aktywności w tym okresie'}
                </p>
              </div>
            </div>

            <div className="grid flex-1 grid-cols-3 gap-4 sm:gap-6">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                <div className="min-w-0">
                  <p className="text-lg font-semibold leading-tight text-foreground">
                    {activityReportSummary.completedExercises}/{activityReportSummary.totalExercises}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">Wykonania / oczekiwane</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <Flame className="h-4 w-4 shrink-0 text-warning" />
                <div className="min-w-0">
                  <p className="text-lg font-semibold leading-tight text-foreground">
                    {activityReportSummary.totalCompletedSessions}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">Dni z treningiem</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <FolderKanban className="h-4 w-4 shrink-0 text-info" />
                <div className="min-w-0">
                  <p className="text-lg font-semibold leading-tight text-foreground">
                    {activityReportSummary.totalExerciseSets}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">Aktywne zestawy</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {weeklyGoalRows.length > 0 && (
        <div
          className="rounded-xl border border-border/60 bg-background/40 p-4 md:p-5"
          data-testid="patient-weekly-goal-card"
        >
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Cel tygodniowy (zalecenia elastyczne)
            </p>
            {weeklyGoalRange && <p className="text-[11px] text-muted-foreground">{weeklyGoalRange}</p>}
          </div>
          <div className="space-y-2.5">
            {weeklyGoalRows.map((row) => (
              <div
                key={row.assignmentId}
                className="grid grid-cols-[minmax(0,1fr)_6rem_auto] items-center gap-3 text-sm"
                data-testid="patient-weekly-goal-row"
              >
                <span className="truncate text-foreground" title={row.setName}>
                  {row.setName}
                </span>
                <Progress
                  value={row.target > 0 ? Math.min(100, (row.completed / row.target) * 100) : 0}
                  className="h-1.5"
                  indicatorClassName={row.isMet ? 'bg-success' : undefined}
                  aria-label={`${row.setName}: ${row.completed} z ${row.target} sesji w tym tygodniu`}
                />
                <span
                  className={`flex min-w-[3.25rem] items-center justify-end gap-1 font-semibold tabular-nums ${
                    row.isMet ? 'text-success' : 'text-foreground'
                  }`}
                >
                  {row.isMet && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />}
                  {row.completed}/{row.target}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[11px] text-muted-foreground">Sesje wykonane w tym tygodniu / cel z zalecenia.</p>
        </div>
      )}

      {qualitySummary && (
        <div className="rounded-xl border border-border/60 bg-background/40 p-4 md:p-5">
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Jakość wykonania (sesje)
          </p>
          <div className="grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
            <div>
              <p className="text-muted-foreground">Zdarzenia</p>
              <p className="font-semibold">{qualitySummary.total}</p>
            </div>
            <div>
              <p className="text-muted-foreground" title="Ćwiczenie w aplikacji bez pominięć, z co najmniej 80% planowanego czasu">
                Pełny zapis
              </p>
              <p className="font-semibold">{qualitySummary.full}</p>
            </div>
            <div>
              <p className="text-muted-foreground" title="Ćwiczenie w aplikacji z pominięciami albo krócej niż 80% planowanego czasu">
                Skrócony zapis
              </p>
              <p className="font-semibold">{qualitySummary.partial}</p>
            </div>
            <div>
              <p className="text-muted-foreground" title="Pacjent oznaczył ćwiczenie jako zrobione bez pomiaru w aplikacji">
                Poza aplikacją
              </p>
              <p className="font-semibold">{qualitySummary.manualOnly}</p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
        <TherapyStatusCard
          statusResult={therapyStatus}
          lastActivityLabel={lastActivityLabel}
          className="md:col-span-2"
        />
        <NextStepCard
          statusResult={therapyStatus}
          onSendMessage={onSendMessage}
          onSendPraise={onSendPraise}
          onEditPlan={onEditPlan}
          onCall={onCall}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6">
        <FeelingsHeatmap data={heatmapData} className="lg:col-span-2" />
        <EventJournal progress={exerciseProgress} maxEvents={journalDays} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6">
        <SetProgressCard progress={setProgress} assignments={rawAssignments} className="lg:col-span-1" />
        <ExerciseExecutionLog
          progress={exerciseProgress}
          recordedByOthers={recordedByOthers}
          recordedByLabel={recordedByLabel}
          className="lg:col-span-2"
        />
      </div>
    </div>
  );
}
