'use client';

import { use, useCallback, useMemo } from 'react';
import { useApolloClient, useMutation, useQuery } from '@apollo/client/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Archive, ShieldCheck } from 'lucide-react';
import {
  appendQueueOrderingParams,
  parseQueueOrdering,
  queueOrderingVariables,
} from '@/features/verification/utils/queueOrdering';

import { EmptyState } from '@/components/shared/EmptyState';
import { useOrganization } from '@/contexts/OrganizationContext';
import { VerificationWorkspace, type OrganizationDecision } from '@/features/verification/VerificationWorkspace';
import { VerificationWorkspaceSkeleton } from '@/features/verification/VerificationWorkspaceSkeleton';
import { useRoleAccess } from '@/hooks/useRoleAccess';
import { useSystemRole } from '@/hooks/useSystemRole';

import {
  GET_CROSS_ORG_VERIFICATION_QUEUE_NAVIGATOR_QUERY,
  GET_EXERCISE_BY_ID_FOR_CROSS_ORG_VERIFICATION_QUERY,
} from '@/graphql/queries/crossOrgVerification.queries';
import {
  APPROVE_ORGANIZATION_EXERCISE_AS_ADMIN_MUTATION,
  ARCHIVE_ORGANIZATION_EXERCISE_AS_ADMIN_MUTATION,
} from '@/graphql/mutations/crossOrgVerification.mutations';
import type {
  AdminExercise,
  GetCrossOrgVerificationQueueNavigatorResponse,
  VerificationQueueNavigator,
} from '@/graphql/types/adminExercise.types';
import {
  CROSS_ORG_ORGANIZATIONS_PARAM,
  appendCrossOrgOrganizationIds,
  parseCrossOrgOrganizationIds,
  parseCrossOrgVerificationFilter,
} from '@/features/verification/utils/orgVerificationPagination';

interface CrossOrgVerificationDetailPageProps {
  params: Promise<{ id: string }>;
}

/**
 * Backoffice moderation of organization queues (SiteSuperAdmin): the five-stage workspace with
 * organization decisions run through the `*AsAdmin` mutations.
 */
export default function CrossOrgVerificationDetailPage({ params }: Readonly<CrossOrgVerificationDetailPageProps>) {
  const { id } = use(params);
  const router = useRouter();
  const apolloClient = useApolloClient();
  const searchParams = useSearchParams();
  const { isSiteSuperAdmin, isLoading: roleLoading } = useSystemRole();
  const { currentOrganization } = useOrganization();
  const { role } = useRoleAccess();

  const filter = parseCrossOrgVerificationFilter(searchParams.get('filter'));
  const search = searchParams.get('search') ?? '';
  const page = Number(searchParams.get('page') ?? '1') || 1;
  const pageSize = Number(searchParams.get('pageSize') ?? '20') || 20;

  const ordering = useMemo(() => parseQueueOrdering(searchParams), [searchParams]);
  const organizationIds = useMemo(
    () => parseCrossOrgOrganizationIds(searchParams.get(CROSS_ORG_ORGANIZATIONS_PARAM)),
    [searchParams]
  );
  const queryString = useMemo(() => {
    const urlParams = new URLSearchParams();
    urlParams.set('filter', filter);
    if (search.trim()) {
      urlParams.set('search', search.trim());
    }
    urlParams.set('page', String(page));
    urlParams.set('pageSize', String(pageSize));
    appendQueueOrderingParams(urlParams, ordering);
    return appendCrossOrgOrganizationIds(urlParams, organizationIds).toString();
  }, [filter, search, page, pageSize, ordering, organizationIds]);
  const listHref = `/verification/organizations?${queryString}`;
  const buildDetailUrl = useCallback(
    (exerciseId: string) => `/verification/organizations/${exerciseId}?${queryString}`,
    [queryString]
  );

  const { data, loading, refetch } = useQuery<{ exerciseByIdForCrossOrgVerification: AdminExercise | null }>(
    GET_EXERCISE_BY_ID_FOR_CROSS_ORG_VERIFICATION_QUERY,
    {
      variables: { exerciseId: id },
      skip: !isSiteSuperAdmin,
      // The workspace takes its baseline once, on open; a cached (older) document would raise a false save conflict.
      fetchPolicy: 'network-only',
    }
  );

  const { data: navigatorData } = useQuery<GetCrossOrgVerificationQueueNavigatorResponse>(
    GET_CROSS_ORG_VERIFICATION_QUEUE_NAVIGATOR_QUERY,
    {
      variables: {
        currentExerciseId: id,
        filter,
        search: search || null,
        ...queueOrderingVariables(ordering),
        organizationIds: organizationIds.length > 0 ? organizationIds : null,
      },
      skip: !isSiteSuperAdmin,
      fetchPolicy: 'cache-and-network',
    }
  );

  const [approveOrganizationExercise, { loading: approving }] = useMutation(
    APPROVE_ORGANIZATION_EXERCISE_AS_ADMIN_MUTATION
  );
  const [archiveOrganizationExercise, { loading: archiving }] = useMutation(
    ARCHIVE_ORGANIZATION_EXERCISE_AS_ADMIN_MUTATION
  );

  const exercise = data?.exerciseByIdForCrossOrgVerification ?? null;
  const navigator = navigatorData?.crossOrgVerificationQueueNavigator as VerificationQueueNavigator | undefined;

  const reloadImages = useCallback(async () => {
    const result = await refetch();
    return result.data?.exerciseByIdForCrossOrgVerification?.images ?? [];
  }, [refetch]);

  /**
   * Stored document past the cache: the workspace compares it with the loaded one before a 3.3 save.
   * A one-off read, not `refetch`: a failed read must fail the save only and leave this page's query alone.
   * `no-cache`: the answer must not reach the cache this page renders from. A record that is gone would turn
   * the page into "Nie znaleziono" and unmount the workspace with the unsaved text.
   */
  const fetchCurrentEnrichment = useCallback(async () => {
    const result = await apolloClient.query<{ exerciseByIdForCrossOrgVerification: AdminExercise | null }>({
      query: GET_EXERCISE_BY_ID_FOR_CROSS_ORG_VERIFICATION_QUERY,
      variables: { exerciseId: id },
      fetchPolicy: 'no-cache',
    });
    const current = result.data?.exerciseByIdForCrossOrgVerification;
    if (!current) throw new Error('Nie udało się pobrać aktualnej wersji ćwiczenia.');
    return current.enrichmentData ?? null;
  }, [apolloClient, id]);

  const decision = useMemo<OrganizationDecision>(
    () => ({
      status: exercise?.organizationVerificationStatus,
      isBusy: approving || archiving,
      onApprove: async () => {
        await approveOrganizationExercise({ variables: { exerciseId: id, reviewNotes: null } });
      },
      onArchive: async () => {
        await archiveOrganizationExercise({ variables: { exerciseId: id, reason: null } });
      },
    }),
    [
      approveOrganizationExercise,
      approving,
      archiveOrganizationExercise,
      archiving,
      exercise?.organizationVerificationStatus,
      id,
    ]
  );

  if (!roleLoading && !isSiteSuperAdmin) {
    return (
      <EmptyState
        icon={ShieldCheck}
        title="Brak dostępu"
        description="Tylko SiteSuperAdmin może moderować cross-organizacyjną weryfikację."
      />
    );
  }

  if (loading && !exercise) {
    return <VerificationWorkspaceSkeleton />;
  }

  if (!exercise) {
    return (
      <EmptyState
        icon={Archive}
        title="Nie znaleziono ćwiczenia"
        description="Ćwiczenie nie jest dostępne w tej kolejce."
        actionLabel="Wróć do listy"
        onAction={() => router.push(listHref)}
      />
    );
  }

  const canEditOwnExercise =
    exercise.organizationId === currentOrganization?.organizationId &&
    (role === 'owner' || role === 'admin' || role === 'therapist');
  const canEditPhotos = exercise.organizationVerificationStatus === 'PENDING_ORG_REVIEW' || canEditOwnExercise;

  return (
    <VerificationWorkspace
      key={exercise.id}
      exercise={exercise}
      queuePosition={navigator?.positionInQueue ?? null}
      queueTotal={navigator?.totalInQueue ?? 0}
      nextExerciseId={navigator?.nextExerciseId ?? null}
      listUrl={listHref}
      buildDetailUrl={buildDetailUrl}
      reloadImages={reloadImages}
      canEditPhotos={canEditPhotos}
      fetchCurrentEnrichment={fetchCurrentEnrichment}
      organizationDecision={decision}
      backTestId="cross-org-verification-back-btn"
      data-testid="cross-org-verification-detail-page"
    />
  );
}
