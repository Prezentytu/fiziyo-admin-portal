'use client';

import { useQuery } from '@apollo/client/react';

import { useOrganization } from '@/contexts/OrganizationContext';
import {
  GET_APPOINTMENT_REQUESTS_OPEN_COUNT_QUERY,
  GET_APPOINTMENT_SETTINGS_QUERY,
} from '@/graphql/queries/appointments.queries';
import { APPOINTMENT_REQUESTS_POLL_MS, appointmentsBadge } from './utils/appointments';

const STAFF_ROLES = new Set(['owner', 'admin', 'therapist', 'staff']);

/**
 * Ustawienia wizyt gabinetu z tokenu. `settings === null` znaczy: flaga `appointmentRequests` wyłączona albo brak
 * dostępu, więc menu, dzwonek i strona nic nie pokazują. Błąd też ukrywa funkcję zamiast psuć nawigację.
 */
export function useAppointmentAccess() {
  const { currentOrganization, isLoading, isSwitching } = useOrganization();
  const organizationId = currentOrganization?.organizationId;
  const role = currentOrganization?.role?.toLowerCase() ?? '';
  const skip = isLoading || isSwitching || !organizationId || !STAFF_ROLES.has(role);
  const query = useQuery(GET_APPOINTMENT_SETTINGS_QUERY, { skip, fetchPolicy: 'cache-first', errorPolicy: 'all' });
  return {
    organizationId,
    role,
    loading: isLoading || isSwitching || (!skip && query.loading),
    settings: skip || query.error ? null : (query.data?.appointmentSettings ?? null),
    error: !skip && Boolean(query.error),
    refetch: query.refetch,
  };
}

/** Licznik próśb czekających na wywołującego (menu, dzwonek). Odpytanie co 2 min jak sygnały pacjentów. */
export function useAppointmentRequestsOpenCount(enabled: boolean): number {
  return useAppointmentRequestsOpenCountState(enabled).count;
}

/** Jak `useAppointmentRequestsOpenCount`; `loaded` jest fałszem, dopóki włączony licznik nie przyszedł z API. */
export function useAppointmentRequestsOpenCountState(enabled: boolean): { count: number; loaded: boolean } {
  const { data } = useQuery(GET_APPOINTMENT_REQUESTS_OPEN_COUNT_QUERY, {
    skip: !enabled,
    fetchPolicy: 'cache-and-network',
    pollInterval: APPOINTMENT_REQUESTS_POLL_MS,
    skipPollAttempt: () => document.hidden,
    errorPolicy: 'all',
  });
  return {
    count: enabled ? appointmentsBadge(data?.appointmentRequestsOpenCount) : 0,
    loaded: !enabled || data !== undefined,
  };
}
