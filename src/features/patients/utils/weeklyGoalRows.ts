export interface WeeklyAdherenceItem {
  assignmentId: string;
  targetSessions: number;
  completedSessions: number;
  weekStartDate: string;
  weekEndDate: string;
}

export interface WeeklyGoalAssignment {
  id: string;
  exerciseSet?: { name?: string | null } | null;
}

export interface WeeklyGoalRow {
  assignmentId: string;
  setName: string;
  completed: number;
  target: number;
  isMet: boolean;
}

export const UNNAMED_SET_LABEL = 'Zestaw bez nazwy';

/**
 * Wiersze „Celu tygodniowego”: nazwa zestawu z przypisania i postęp sesji.
 * Najmniej zaawansowane u góry, żeby fizjoterapeuta od razu widział, gdzie pacjent zalega.
 */
export function buildWeeklyGoalRows(
  adherence: readonly WeeklyAdherenceItem[],
  assignments: readonly WeeklyGoalAssignment[],
): WeeklyGoalRow[] {
  const namesById = new Map(assignments.map((assignment) => [assignment.id, assignment.exerciseSet?.name?.trim()]));

  return adherence
    .map((item) => ({
      assignmentId: item.assignmentId,
      setName: namesById.get(item.assignmentId) || UNNAMED_SET_LABEL,
      completed: item.completedSessions,
      target: item.targetSessions,
      isMet: item.targetSessions > 0 && item.completedSessions >= item.targetSessions,
    }))
    .sort((a, b) => ratio(a) - ratio(b) || a.setName.localeCompare(b.setName, 'pl'));
}

function ratio(row: WeeklyGoalRow): number {
  return row.target > 0 ? Math.min(row.completed / row.target, 1) : 1;
}

/** „30 lis – 6 gru” z dat tygodnia (DateOnly, `YYYY-MM-DD`). */
export function formatWeekRange(weekStartDate?: string, weekEndDate?: string): string | null {
  if (!weekStartDate || !weekEndDate) return null;
  const format = (value: string) => {
    const [year, month, day] = value.split('-').map(Number);
    if (!year || !month || !day) return null;
    return new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short' }).format(new Date(year, month - 1, day));
  };
  const start = format(weekStartDate);
  const end = format(weekEndDate);
  return start && end ? `${start} – ${end}` : null;
}
