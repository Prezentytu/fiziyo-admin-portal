'use client';

import { useCallback, useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

const HOLD_DELAY_MS = 400;
const HOLD_INTERVAL_MS = 90;

function decimalsOf(step: number): number {
  const text = String(step);
  const dot = text.indexOf('.');
  return dot === -1 ? 0 : text.length - dot - 1;
}

/**
 * Następna wartość po „+” albo „−”: przyciąga do wielokrotności kroku (32 s z krokiem 5 → 35 / 30),
 * pilnuje min/max. Puste pole: „+” daje pierwszy krok od minimum, „−” nic nie robi.
 */
export function nextStepValue(
  current: number | null | undefined,
  direction: 1 | -1,
  { min = 0, max = Number.MAX_SAFE_INTEGER, step = 1 }: { min?: number; max?: number; step?: number }
): number | null {
  if (current == null || !Number.isFinite(current)) {
    if (direction < 0) return null;
    return Math.min(max, Math.max(min, step));
  }
  const ratio = current / step;
  const snapped = direction > 0 ? Math.floor(ratio + 1e-9) + 1 : Math.ceil(ratio - 1e-9) - 1;
  const next = Number((snapped * step).toFixed(decimalsOf(step)));
  return Math.min(max, Math.max(min, next));
}

/** Klasy pola, w którym siedzą przyciski: miejsce z prawej i bez strzałek przeglądarki. */
export function numberStepInputClass(hasSuffix: boolean): string {
  return cn(
    '[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
    'max-sm:h-12',
    hasSuffix ? 'pr-[108px] max-sm:pr-[132px]' : 'pr-[84px] max-sm:pr-[108px]'
  );
}

export interface NumberStepControlsProps {
  /** Bieżąca liczba w polu (także niezatwierdzony wpis); `null` = puste. */
  readonly value: number | null | undefined;
  readonly onStep: (next: number) => void;
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  readonly disabled?: boolean;
  /** Nazwa pola do etykiet przycisków („Zmniejsz: Czas powtórzenia”). */
  readonly label: string;
  /** Jednostka pokazywana przed przyciskami (s, kg). */
  readonly suffix?: string;
  /** Prefiks testid: `${testIdPrefix}-decrement` / `-increment`. */
  readonly testIdPrefix: string;
  readonly className?: string;
}

/**
 * Szybkie „−” i „+” po prawej stronie pola liczbowego. Rodzic: `relative`, pole z `numberStepInputClass`.
 * Przytrzymanie przycisku powtarza krok. Na telefonie przyciski mają 44 px.
 */
export function NumberStepControls({
  value,
  onStep,
  min,
  max,
  step = 1,
  disabled,
  label,
  suffix,
  testIdPrefix,
  className,
}: NumberStepControlsProps) {
  const latest = useRef(value);
  latest.current = value;
  // Przytrzymanie: interwał woła zawsze najnowszy onStep, nie ten z pierwszego renderu.
  const onStepRef = useRef(onStep);
  onStepRef.current = onStep;
  const timers = useRef<{ delay?: ReturnType<typeof setTimeout>; repeat?: ReturnType<typeof setInterval> }>({});

  const stop = useCallback(() => {
    clearTimeout(timers.current.delay);
    clearInterval(timers.current.repeat);
    timers.current = {};
  }, []);

  useEffect(() => stop, [stop]);

  const apply = useCallback(
    (direction: 1 | -1) => {
      const next = nextStepValue(latest.current, direction, { min, max, step });
      if (next == null || next === latest.current) {
        stop();
        return;
      }
      latest.current = next;
      onStepRef.current(next);
    },
    [max, min, step, stop]
  );

  const canDecrement = value != null && Number.isFinite(value) && value > (min ?? 0);
  const canIncrement = max == null || value == null || value < max;

  const buttonProps = (direction: 1 | -1, enabled: boolean) => ({
    type: 'button' as const,
    tabIndex: -1,
    disabled: disabled || !enabled,
    onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (event.button !== 0) return;
      event.preventDefault();
      apply(direction);
      stop();
      timers.current.delay = setTimeout(() => {
        timers.current.repeat = setInterval(() => apply(direction), HOLD_INTERVAL_MS);
      }, HOLD_DELAY_MS);
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onContextMenu: (event: React.MouseEvent) => event.preventDefault(),
    className: cn(
      'flex h-8 w-8 shrink-0 touch-manipulation select-none items-center justify-center rounded-md transition-colors max-sm:h-11 max-sm:w-11',
      'text-muted-foreground hover:bg-background/70 hover:text-foreground active:scale-95',
      'disabled:pointer-events-none disabled:opacity-30'
    ),
  });

  return (
    <div
      className={cn('absolute inset-y-0 right-1.5 flex items-center', className)}
      data-testid={`${testIdPrefix}-stepper`}
    >
      {suffix ? (
        <span className="pointer-events-none mr-3 text-xs text-muted-foreground" aria-hidden="true">
          {suffix}
        </span>
      ) : null}
      {/* Własne tło grupy: przyciski nie zlewają się z jednostką ani z wpisaną liczbą. */}
      <div className="flex items-center rounded-lg bg-surface-light/70 p-0.5">
        <button
          {...buttonProps(-1, canDecrement)}
          aria-label={`Zmniejsz: ${label}`}
          data-testid={`${testIdPrefix}-decrement`}
        >
          <Minus className="h-4 w-4" strokeWidth={2.5} />
        </button>
        <span className="h-5 w-px bg-border/60" aria-hidden="true" />
        <button
          {...buttonProps(1, canIncrement)}
          aria-label={`Zwiększ: ${label}`}
          data-testid={`${testIdPrefix}-increment`}
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
        </button>
      </div>
    </div>
  );
}
