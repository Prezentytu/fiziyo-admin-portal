'use client';

import { useState } from 'react';

import { PageHeader, PageSheet } from '@/components/shared/page';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AppointmentAgenda } from './AppointmentAgenda';
import { AppointmentRequestsPanel } from './AppointmentRequestsPanel';
import { AppointmentSettingsPanel } from './AppointmentSettingsPanel';
import { AppointmentsComingSoon } from './AppointmentsComingSoon';
import { useAppointmentAccess, useAppointmentRequestsOpenCount } from './useAppointments';

type Tab = 'requests' | 'agenda' | 'settings';

/** SPEC-077: strona „Wizyty” – prośby (P1), najbliższe (P4) i ustawienia (P3). Bez flagi: zapowiedź jak dotąd. */
export function AppointmentsPage() {
  const { organizationId, settings, loading, error, refetch } = useAppointmentAccess();
  const openCount = useAppointmentRequestsOpenCount(Boolean(settings));
  const [tab, setTab] = useState<Tab>('requests');

  if (loading)
    return (
      <PageSheet>
        <p role="status">Wczytywanie…</p>
      </PageSheet>
    );
  if (error)
    return (
      <PageSheet>
        <p role="alert">
          Nie udało się pobrać ustawień wizyt.{' '}
          <Button variant="plain" onClick={() => void refetch()} data-testid="appointments-retry-settings">
            Ponów
          </Button>
        </p>
      </PageSheet>
    );
  if (!settings || !organizationId) return <AppointmentsComingSoon />;

  return (
    <PageSheet contentClassName="gap-6" data-testid="appointments-page">
      <PageHeader
        title="Wizyty"
        subtitle={
          settings.mode === 'IN_APP'
            ? 'Prośby pacjentów i najbliższe wizyty'
            : 'Pacjenci nie wysyłają teraz próśb w aplikacji. Zmienisz to w ustawieniach.'
        }
      />
      <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)} key={organizationId}>
        <TabsList variant="underline">
          <TabsTrigger value="requests" activeVariant="underline" data-testid="appointments-tab-requests">
            Prośby{openCount > 0 ? ` · ${openCount}` : ''}
          </TabsTrigger>
          <TabsTrigger value="agenda" activeVariant="underline" data-testid="appointments-tab-agenda">
            Najbliższe
          </TabsTrigger>
          <TabsTrigger value="settings" activeVariant="underline" data-testid="appointments-tab-settings">
            Ustawienia
          </TabsTrigger>
        </TabsList>
        <TabsContent value="requests" className="pt-4">
          <AppointmentRequestsPanel settings={settings} organizationId={organizationId} />
        </TabsContent>
        <TabsContent value="agenda" className="pt-4">
          <AppointmentAgenda organizationId={organizationId} />
        </TabsContent>
        <TabsContent value="settings" className="pt-4">
          <AppointmentSettingsPanel settings={settings} />
        </TabsContent>
      </Tabs>
    </PageSheet>
  );
}
