import { describe, expect, it } from 'vitest';
import type { OrganizationPatientDto, PatientAttention } from '@/types/apollo';
import {
  canMarkSignalsReviewed,
  isNewSignalExecution,
  patientSignalHref,
  selectPatientSignals,
} from './patientSignals';

const quiet: PatientAttention = { tone: 'success', reasons: [], daysSinceTraining: 0, hasPatientSignal: false };

function patient(id: string, therapistId: string | null, attention: PatientAttention | null): OrganizationPatientDto {
  return {
    patient: { id, fullname: `Pacjent ${id}` } as OrganizationPatientDto['patient'],
    therapist: therapistId ? { id: therapistId } : null,
    assignmentStatus: therapistId ? 'assigned' : 'unassigned',
    lastActivity: '2026-11-15T08:00:00.000Z',
    attention,
  };
}

function signal(reason: string, at: string): PatientAttention {
  return {
    tone: 'danger',
    reasons: [reason],
    maxPainLevel: 5,
    lastSignalAt: at,
    daysSinceTraining: 0,
    hasPatientSignal: true,
  };
}

describe('selectPatientSignals', () => {
  const patients = [
    patient('quiet', 't-1', quiet),
    patient('inactive', 't-1', {
      tone: 'danger',
      reasons: ['INACTIVE'],
      daysSinceTraining: 6,
      hasPatientSignal: false,
    }),
    patient('pain-old', 't-1', signal('PAIN', '2026-11-14T08:00:00.000Z')),
    patient('note-new', 't-1', signal('NOTE', '2026-11-15T09:00:00.000Z')),
    patient('colleague', 't-2', signal('PAIN', '2026-11-15T10:00:00.000Z')),
    patient('old-api', 't-1', null),
  ];

  it('counts only signals from the patient, freshest first, for the therapist own patients', () => {
    expect(selectPatientSignals(patients, 't-1').map((item) => item.patientId)).toEqual(['note-new', 'pain-old']);
  });

  it('shows the whole organization to someone without own patients', () => {
    expect(selectPatientSignals(patients, 'owner').map((item) => item.patientId)).toEqual([
      'colleague',
      'note-new',
      'pain-old',
    ]);
  });

  it('has nothing to ring about when the API has no attention yet', () => {
    expect(selectPatientSignals([patient('old-api', 't-1', null)], 't-1')).toEqual([]);
  });
});

describe('canMarkSignalsReviewed', () => {
  it('follows the backend: owner, admin and therapist may, staff may not', () => {
    expect(['OWNER', 'admin', 'Therapist'].map(canMarkSignalsReviewed)).toEqual([true, true, true]);
    expect([canMarkSignalsReviewed('staff'), canMarkSignalsReviewed(undefined)]).toEqual([false, false]);
  });
});

describe('patientSignalHref', () => {
  it('opens the patient on recent executions, with the last review as the start of what is new', () => {
    expect(patientSignalHref('p-1', '2026-12-03T09:00:00.000Z')).toBe(
      '/patients/p-1?od=2026-12-03T09%3A00%3A00.000Z#ostatnie-wykonania'
    );
    expect(patientSignalHref('p-1', null)).toBe('/patients/p-1#ostatnie-wykonania');
  });

  it('carries the review time from the server rule into the bell item', () => {
    const reviewed = { ...signal('NOTE', '2026-11-15T09:00:00.000Z'), reviewedAt: '2026-11-14T00:00:00.000Z' };
    expect(selectPatientSignals([patient('p-1', 't-1', reviewed)], 't-1')[0]?.reviewedAt).toBe(
      '2026-11-14T00:00:00.000Z'
    );
  });
});

describe('isNewSignalExecution', () => {
  const since = '2026-12-03T09:00:00.000Z';
  const after = '2026-12-03T10:02:00.000Z';

  it('highlights a patient comment, alarm pain or a hard rating after the last review', () => {
    expect(isNewSignalExecution({ completedAt: after, patientNotes: 'Nie było tak źle' }, since)).toBe(true);
    expect(isNewSignalExecution({ completedAt: after, painNrs: 7 }, since)).toBe(true);
    expect(isNewSignalExecution({ completedAt: after, difficultyRating: 4, difficultyLevel: 0 }, since)).toBe(true);
  });

  it('leaves quiet executions and those already reviewed', () => {
    expect(
      isNewSignalExecution({ completedAt: after, painNrs: 3, difficultyRating: 3, patientNotes: ' ' }, since)
    ).toBe(false);
    expect(isNewSignalExecution({ completedAt: '2026-12-03T08:00:00.000Z', patientNotes: 'stare' }, since)).toBe(false);
  });

  it('without a review highlights every signal', () => {
    expect(isNewSignalExecution({ completedAt: after, patientNotes: 'x' }, null)).toBe(true);
  });
});
