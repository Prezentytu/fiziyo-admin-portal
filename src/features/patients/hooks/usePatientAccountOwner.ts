'use client';

import { useMemo } from 'react';
import { useQuery } from '@apollo/client/react';

import {
  GET_EXERCISE_PROGRESS_RECORDED_BY_QUERY,
  GET_PATIENT_ACCOUNT_OWNER_QUERY,
} from '@/graphql/queries/closeOnes.queries';
import type { ExerciseProgressRecordedByData, PatientAccountOwnerData } from '@/graphql/types/user.types';
import { useMeFeature } from '@/hooks/useMeFeature';

import { PROGRESS_POLL_MS } from '../ActivityReport';
import { CLOSE_ONES_PROFILES_FEATURE_FLAG, progressRecordedByOthers, resolveAccountOwnerState } from '../utils/closeOnes';

/**
 * SPEC-067 fields of the patient card. Both queries are skipped while `closeOnesProfiles` is off, because the
 * deployed API without these fields would reject the whole document.
 */
export function usePatientAccountOwner(patientId: string) {
  const enabled = useMeFeature(CLOSE_ONES_PROFILES_FEATURE_FLAG);
  const { data, refetch } = useQuery<PatientAccountOwnerData>(GET_PATIENT_ACCOUNT_OWNER_QUERY, {
    variables: { id: patientId },
    skip: !enabled,
  });
  // Same cadence as the execution list in ActivityReport, so a new entry gets its "recorded from" label with it.
  const { data: progressData, refetch: refetchRecordedBy } = useQuery<ExerciseProgressRecordedByData>(
    GET_EXERCISE_PROGRESS_RECORDED_BY_QUERY,
    {
      variables: { userId: patientId },
      skip: !enabled,
      fetchPolicy: 'cache-and-network',
      pollInterval: PROGRESS_POLL_MS,
      skipPollAttempt: () => document.hidden,
    }
  );

  const patient = data?.userById ?? null;
  const state = useMemo(() => resolveAccountOwnerState(patient), [patient]);
  const recordedByOthers = useMemo(
    () => progressRecordedByOthers(patientId, progressData?.exerciseProgress ?? []),
    [patientId, progressData]
  );

  return {
    enabled,
    state,
    birthYearMonth: patient?.birthYearMonth ?? null,
    recordedByOthers,
    refetch,
    refetchRecordedBy,
  };
}
