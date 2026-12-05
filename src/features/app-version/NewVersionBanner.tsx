'use client';

import { useState } from 'react';
import { RefreshCw, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { useNewDeploymentAvailable } from './useNewDeploymentAvailable';

/** Bar above dashboard content when the portal was deployed after this tab was opened. */
export function NewVersionBanner() {
  const available = useNewDeploymentAvailable();
  const [dismissed, setDismissed] = useState(false);

  if (!available || dismissed) return null;

  return (
    <div
      role="status"
      className="mb-4 flex shrink-0 flex-wrap items-center gap-3 rounded-card border border-tint/30 bg-tint-muted px-4 py-3 sm:flex-nowrap"
      data-testid="app-version-banner"
    >
      <RefreshCw className="h-5 w-5 shrink-0 text-tint" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold text-foreground">Jest nowa wersja portalu</p>
        <p className="text-[13px] text-label-secondary">Odśwież stronę, żeby mieć najnowsze zmiany.</p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Button size="sm" onClick={() => window.location.reload()} data-testid="app-version-banner-reload">
          Odśwież
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Zamknij"
          onClick={() => setDismissed(true)}
          data-testid="app-version-banner-close"
        >
          <X aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
