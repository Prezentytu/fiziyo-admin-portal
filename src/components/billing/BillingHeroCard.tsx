'use client';

import { useMemo } from 'react';
import { useQuery } from '@apollo/client/react';
import { CreditCard, Users, Calendar } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import {
  GET_CURRENT_BILLING_STATUS_QUERY,
  GET_ORGANIZATION_BILLING_PLAN_QUERY,
} from '@/graphql/queries/billing.queries';
import type { GetCurrentBillingStatusResponse, GetOrganizationBillingPlanResponse } from '@/types/apollo';
import { billingPlanView } from './utils/billingPlanView';

// ========================================
// Types
// ========================================

interface BillingHeroCardProps {
  organizationId?: string;
  className?: string;
}

// ========================================
// Helper Functions
// ========================================

export function formatPolishMonthYear(month: number, year: number): string {
  const months = [
    'Styczeń',
    'Luty',
    'Marzec',
    'Kwiecień',
    'Maj',
    'Czerwiec',
    'Lipiec',
    'Sierpień',
    'Wrzesień',
    'Październik',
    'Listopad',
    'Grudzień',
  ];
  return `${months[month - 1]} ${year}`;
}

// ========================================
// Component
// ========================================

export function BillingHeroCard({ organizationId, className }: BillingHeroCardProps) {
  // Fetch billing status
  const { data, loading, error } = useQuery<GetCurrentBillingStatusResponse>(GET_CURRENT_BILLING_STATUS_QUERY, {
    variables: { organizationId: organizationId || '' },
    skip: !organizationId,
    errorPolicy: 'all',
  });

  // Osobne zapytanie: błąd (np. API bez planów) nie psuje karty, zostaje widok okresu bezpłatnego.
  const { data: planData, loading: planLoading } = useQuery<GetOrganizationBillingPlanResponse>(GET_ORGANIZATION_BILLING_PLAN_QUERY, {
    variables: { organizationId: organizationId || '' },
    skip: !organizationId,
    errorPolicy: 'all',
  });

  const billingStatus = data?.currentBillingStatus;
  const plan = planData?.organizationBillingPlan ?? null;

  // Calculate display values
  const displayData = useMemo(() => {
    if (!billingStatus) return null;

    const { activePatientsInMonth, currentlyActivePremium, month, year } = billingStatus;

    return {
      period: formatPolishMonthYear(month, year),
      view: billingPlanView(plan, currentlyActivePremium ?? activePatientsInMonth),
    };
  }, [billingStatus, plan]);

  // Loading state: czekamy też na plan, żeby gabinet z progiem nie zobaczył na chwilę „Korzystasz bezpłatnie”
  if (loading || planLoading) {
    return (
      <div
        className={cn(
          'relative overflow-hidden rounded-2xl bg-gradient-to-br from-surface via-surface to-background border border-border p-6',
          className
        )}
        data-testid="billing-hero-card"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
          <div className="space-y-3">
            <Skeleton className="h-5 w-48 bg-surface-light" />
            <Skeleton className="h-12 w-40 bg-surface-light" />
            <Skeleton className="h-4 w-32 bg-surface-light" />
          </div>
          <div className="flex flex-wrap gap-3">
            <Skeleton className="h-10 w-36 bg-surface-light rounded-xl" />
            <Skeleton className="h-10 w-36 bg-surface-light rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  // Error state
  if (error || !displayData) {
    return (
      <div
        className={cn(
          'relative overflow-hidden rounded-2xl bg-gradient-to-br from-surface via-surface to-background border border-border p-6',
          className
        )}
        data-testid="billing-hero-card"
      >
        <div className="flex flex-col items-center justify-center text-center py-4">
          <div className="h-12 w-12 rounded-xl bg-surface-light flex items-center justify-center mb-3">
            <CreditCard className="h-6 w-6 text-muted-foreground" />
          </div>
          <p className="text-sm font-medium text-muted-foreground">Nie udało się pobrać danych rozliczeniowych</p>
          <p className="text-xs text-text-tertiary mt-1">{error?.message || 'Spróbuj ponownie później'}</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'group relative overflow-hidden rounded-2xl bg-gradient-to-br from-surface via-surface to-background border border-border p-6 transition-all duration-300 hover:shadow-xl hover:shadow-primary/10',
        className
      )}
      data-testid="billing-hero-card"
    >
      {/* Subtle glow effect */}
      <div className="absolute -top-32 -right-32 w-64 h-64 bg-primary/5 rounded-full blur-3xl" />
      <div className="absolute -bottom-32 -left-32 w-64 h-64 bg-status-success-muted rounded-full blur-3xl" />

      {/* Top accent line */}
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-primary via-primary to-violet" />

      <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        {/* Left side - Status */}
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/20 backdrop-blur-sm">
              <CreditCard className="h-5 w-5 text-primary" />
            </div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-medium text-muted-foreground">Bieżące Rozliczenie</h2>
              <Badge variant="secondary" className="gap-1.5 bg-surface-light text-foreground border-0">
                <Calendar className="h-3 w-3" />
                {displayData.period}
              </Badge>
            </div>
          </div>

          <p
            className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight"
            data-testid={plan ? 'billing-hero-plan' : 'billing-hero-free-period'}
          >
            {displayData.view.headline}
          </p>
          <p className="text-sm text-text-tertiary">{displayData.view.detail}</p>
          {displayData.view.overLimitMessage ? (
            <p className="text-sm text-foreground" data-testid="billing-hero-over-limit">
              {displayData.view.overLimitMessage}{' '}
              <Link
                href="/wsparcie"
                className="font-medium text-primary underline-offset-4 hover:underline"
                data-testid="billing-hero-over-limit-link"
              >
                Napisz do nas
              </Link>
            </p>
          ) : null}
        </div>

        {/* Right side - Stats pills */}
        <div className="flex flex-wrap gap-3">
          {/* Active patients pill */}
          <div className="flex items-center gap-3 rounded-xl bg-surface-light/50 backdrop-blur-sm border border-border px-4 py-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-info/20">
              <Users className="h-4 w-4 text-info" />
            </div>
            <div>
              <p className="text-xl font-bold text-foreground tabular-nums" data-testid="billing-hero-patients">
                {displayData.view.patients}
              </p>
              <p className="text-xs text-muted-foreground">
                {plan && plan.patientLimit !== null ? 'Pacjenci w planie / limit progu' : 'Aktywnych pacjentów'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
