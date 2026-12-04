import { describe, expect, it } from 'vitest';

import { buildWeeklyGoalRows, formatWeekRange, UNNAMED_SET_LABEL } from './weeklyGoalRows';

const week = { weekStartDate: '2026-11-30', weekEndDate: '2026-12-06' };

describe('buildWeeklyGoalRows', () => {
  it('pokazuje nazwę zestawu z przypisania zamiast samego licznika', () => {
    const rows = buildWeeklyGoalRows(
      [{ assignmentId: 'a1', targetSessions: 3, completedSessions: 1, ...week }],
      [{ id: 'a1', exerciseSet: { name: ' Zdrowe plecy ' } }],
    );

    expect(rows).toEqual([{ assignmentId: 'a1', setName: 'Zdrowe plecy', completed: 1, target: 3, isMet: false }]);
  });

  it('bez przypisania lub nazwy daje etykietę zastępczą', () => {
    const rows = buildWeeklyGoalRows(
      [
        { assignmentId: 'missing', targetSessions: 1, completedSessions: 0, ...week },
        { assignmentId: 'a2', targetSessions: 1, completedSessions: 0, ...week },
      ],
      [{ id: 'a2', exerciseSet: { name: '' } }],
    );

    expect(rows.map((row) => row.setName)).toEqual([UNNAMED_SET_LABEL, UNNAMED_SET_LABEL]);
  });

  it('układa od najmniej zaawansowanych, osiągnięty cel na dole', () => {
    const rows = buildWeeklyGoalRows(
      [
        { assignmentId: 'done', targetSessions: 1, completedSessions: 1, ...week },
        { assignmentId: 'half', targetSessions: 2, completedSessions: 1, ...week },
        { assignmentId: 'zero-b', targetSessions: 3, completedSessions: 0, ...week },
        { assignmentId: 'zero-a', targetSessions: 3, completedSessions: 0, ...week },
      ],
      [
        { id: 'done', exerciseSet: { name: 'Kolano' } },
        { id: 'half', exerciseSet: { name: 'Bark' } },
        { id: 'zero-b', exerciseSet: { name: 'Szyja' } },
        { id: 'zero-a', exerciseSet: { name: 'Biodro' } },
      ],
    );

    expect(rows.map((row) => row.setName)).toEqual(['Biodro', 'Szyja', 'Bark', 'Kolano']);
    expect(rows.at(-1)?.isMet).toBe(true);
  });
});

describe('formatWeekRange', () => {
  it('formatuje zakres tygodnia po polsku', () => {
    expect(formatWeekRange('2026-11-30', '2026-12-06')).toBe('30 lis – 6 gru');
  });

  it('zwraca null przy brakujących lub złych datach', () => {
    expect(formatWeekRange(undefined, '2026-12-06')).toBeNull();
    expect(formatWeekRange('x', '2026-12-06')).toBeNull();
  });
});
