'use client';

import { useEffect, useRef, useState } from 'react';
import { Clock, Dumbbell, Users } from 'lucide-react';

import { cn } from '@/lib/utils';
import { formatDateWithTime } from '@/lib/therapyStatus';
import type { ExerciseProgressData } from '@/lib/therapyStatus';

import { formatDifficultyFeedback, formatPainFeedback } from './utils/patientFeedbackScale';
import { isNewSignalExecution, PATIENT_EXECUTIONS_ANCHOR, PATIENT_SIGNALS_SINCE_PARAM } from './utils/patientSignals';

interface SignalFocus {
  since: string | null;
}

/** Wejście z dzwonka (`#ostatnie-wykonania`): co podświetlić. Poza tym wejściem null i nic nie podświetlamy. */
function readSignalFocus(): SignalFocus | null {
  if (typeof window === 'undefined' || window.location.hash !== `#${PATIENT_EXECUTIONS_ANCHOR}`) return null;
  return { since: new URLSearchParams(window.location.search).get(PATIENT_SIGNALS_SINCE_PARAM) };
}

interface ExerciseExecutionLogProps {
  readonly progress: ExerciseProgressData[];
  readonly maxItems?: number;
  readonly className?: string;
  /** SPEC-067: ids of executions saved from another account (the one the patient exercises on). */
  readonly recordedByOthers?: ReadonlySet<string>;
  readonly recordedByLabel?: string;
}

function formatSeconds(value?: number | null): string | null {
  if (!value || value <= 0) return null;
  const minutes = Math.floor(value / 60);
  const seconds = Math.round(value % 60);
  if (minutes === 0) return `${seconds}s`;
  return seconds === 0 ? `${minutes} min` : `${minutes} min ${seconds}s`;
}

function formatMetric(label: string, value?: number | null): string | null {
  if (value === null || value === undefined || value <= 0) return null;
  return `${label}: ${value}`;
}

function formatScaleMetric(label: string, formatted: string | null): string | null {
  return formatted ? `${label}: ${formatted}` : null;
}

export function ExerciseExecutionLog({
  progress,
  maxItems = 8,
  className,
  recordedByOthers,
  recordedByLabel = 'Zapisane z konta bliskiej osoby',
}: ExerciseExecutionLogProps) {
  const executions = progress
    .filter((item) => item.status === 'completed' && item.completedAt)
    .sort((a, b) => new Date(b.completedAt!).getTime() - new Date(a.completedAt!).getTime())
    .slice(0, maxItems);

  const rootRef = useRef<HTMLDivElement>(null);
  const [focus, setFocus] = useState<SignalFocus | null>(null);
  const scrolledRef = useRef(false);
  useEffect(() => {
    const sync = () => {
      scrolledRef.current = false;
      setFocus(readSignalFocus());
    };
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  const hasExecutions = executions.length > 0;
  // Dane przychodzą po wejściu na stronę, więc przeglądarka nie trafi w kotwicę sama: przewijamy po wczytaniu.
  useEffect(() => {
    if (!focus || !hasExecutions || scrolledRef.current) return;
    scrolledRef.current = true;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    rootRef.current?.scrollIntoView?.({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
  }, [focus, hasExecutions]);

  return (
    <div
      id={PATIENT_EXECUTIONS_ANCHOR}
      ref={rootRef}
      data-testid="patient-execution-log"
      className={cn(
        'scroll-mt-24',
        'rounded-xl md:rounded-2xl border border-border/60 bg-background/40 dark:bg-background/20 p-5 md:p-6',
        className
      )}
    >
      <div className="flex items-center gap-2.5 mb-5">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10">
          <Dumbbell className="h-3.5 w-3.5 text-primary" />
        </div>
        <h3 className="text-sm font-semibold text-foreground">Ostatnie wykonania</h3>
      </div>

      {executions.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Brak zarejestrowanych wykonań.</p>
      ) : (
        <div className="space-y-3">
          {executions.map((execution) => {
            const duration = formatSeconds(execution.realDuration ?? execution.completedTime);
            const metrics = [
              formatMetric('Serie', execution.completedSets),
              formatMetric('Powt.', execution.completedReps),
              duration ? `Czas: ${duration}` : null,
              formatScaleMetric('Ból', formatPainFeedback(execution)),
              formatScaleMetric('Trudność', formatDifficultyFeedback(execution)),
            ].filter((metric): metric is string => Boolean(metric));
            const highlighted = focus !== null && isNewSignalExecution(execution, focus.since);

            return (
              <div
                key={execution.id}
                className={cn(
                  'rounded-lg border p-3',
                  highlighted
                    ? 'border-warning/70 bg-warning/10 ring-1 ring-warning/40'
                    : 'border-border/60 bg-surface/70 dark:bg-surface/40'
                )}
                data-testid={highlighted ? 'patient-execution-new-signal' : undefined}
              >
                {highlighted && (
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-warning">
                    Nowe od pacjenta
                  </p>
                )}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {execution.exercise?.name || 'Ćwiczenie'}
                    </p>
                    <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {formatDateWithTime(new Date(execution.completedAt!))}
                    </div>
                    {recordedByOthers?.has(execution.id) && (
                      <div
                        className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"
                        data-testid="patient-execution-recorded-by-owner"
                      >
                        <Users className="h-3 w-3" aria-hidden="true" />
                        {recordedByLabel}
                      </div>
                    )}
                  </div>
                </div>

                {metrics.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {metrics.map((metric) => (
                      <span
                        key={metric}
                        className="rounded-md border border-border bg-surface-elevated px-2 py-0.5 text-[11px] text-muted-foreground"
                      >
                        {metric}
                      </span>
                    ))}
                  </div>
                )}

                {(execution.patientNotes || execution.notes) && (
                  <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                    {execution.patientNotes && <p>Pacjent: &ldquo;{execution.patientNotes}&rdquo;</p>}
                    {execution.notes && <p>Terapeuta: &ldquo;{execution.notes}&rdquo;</p>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
