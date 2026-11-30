'use client';

import { useMemo } from 'react';

import { useRewardAccess } from '@/components/rewards/useRewardAccess';
import { useAppointmentAccess, useAppointmentRequestsOpenCount } from '@/features/appointments/useAppointments';
import { useRoleAccess } from '@/hooks/useRoleAccess';
import { useVerificationPendingCounts, useVerificationScopes } from '@/features/verification/useVerificationScopes';
import { buildAccountNavigationItems, buildNavigationItems, type NavigationItem } from './navigationConfig';

/** Role-filtered sidebar items shared by the desktop and mobile sidebars. */
export function useNavigationItems(): { items: NavigationItem[]; matchHrefs: string[] } {
  const verificationScopes = useVerificationScopes();
  const { total: pendingCount } = useVerificationPendingCounts();
  const appointmentsEnabled = Boolean(useAppointmentAccess().settings);
  const appointmentsCount = useAppointmentRequestsOpenCount(appointmentsEnabled);

  return useMemo(() => {
    const items = buildNavigationItems({
      verificationScopes,
      verificationPendingCount: pendingCount,
      appointmentRequestsCount: appointmentsEnabled ? appointmentsCount : null,
    });
    return { items, matchHrefs: items.flatMap((item) => item.matchHrefs) };
  }, [verificationScopes, pendingCount, appointmentsEnabled, appointmentsCount]);
}

/** Organization admin links for the account menu (desktop footer and mobile sheet). */
export function useAccountNavigationItems(): NavigationItem[] {
  const { canManageOrganization } = useRoleAccess();

  const showRewards = Boolean(useRewardAccess().settings);
  return useMemo(
    () => buildAccountNavigationItems(canManageOrganization, showRewards),
    [canManageOrganization, showRewards]
  );
}
