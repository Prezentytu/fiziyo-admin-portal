'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery } from '@apollo/client/react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { InitialsAvatar } from '@/components/shared/page';
import {
  CONFIRM_APPOINTMENT_REQUEST_MUTATION,
  PROPOSE_APPOINTMENT_SLOTS_MUTATION,
  RESPOND_APPOINTMENT_REQUEST_MUTATION,
} from '@/graphql/mutations/appointments.mutations';
import { GET_APPOINTMENT_REQUESTS_QUERY } from '@/graphql/queries/appointments.queries';
import type { AppointmentRequestQueueItem, AppointmentResponseKind, AppointmentSettings } from '@/graphql/types';
import { AppointmentSlotsDialog, type SlotsDialogMode } from './AppointmentSlotsDialog';
import {
  APPOINTMENT_REQUESTS_POLL_MS,
  canConfirm,
  canPropose,
  canRespond,
  contextLine,
  formatDateTime,
  preferenceLabel,
  reasonLabel,
  requestStatusLabel,
} from './utils/appointments';

const REFETCH = ['GetAppointmentRequests', 'GetAppointmentRequestsOpenCount', 'GetAppointments'];

function relativeAge(iso: string): string {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (minutes < 60) return `${minutes} min temu`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} godz. temu`;
  const days = Math.round(hours / 24);
  return days === 1 ? 'wczoraj' : `${days} dni temu`;
}

function RequestRow({
  item,
  selected,
  onSelect,
}: {
  item: AppointmentRequestQueueItem;
  selected: boolean;
  onSelect: () => void;
}) {
  const { request } = item;
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`flex w-full flex-col gap-1 rounded-card border p-3 text-left transition-colors hover:bg-fill-quaternary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        selected ? 'border-tint bg-tint-muted/40' : 'border-separator'
      }`}
      data-testid={`appointments-request-${request.id}`}
    >
      <span className="flex items-center justify-between gap-2">
        <b className="truncate text-[15px] text-foreground">{item.patientName}</b>
        {request.isOverdue ? (
          <Badge variant="warning">czeka ponad 2 dni</Badge>
        ) : request.status === 'OPEN' ? (
          <span className="shrink-0 text-[12px] text-label-secondary">{relativeAge(request.createdAt)}</span>
        ) : (
          <Badge variant="secondary">{requestStatusLabel(request.status)}</Badge>
        )}
      </span>
      <span className="text-[14px] text-foreground">{reasonLabel(request.reason)}</span>
      <span className="text-[13px] text-label-secondary">
        {preferenceLabel(request.dayParts, request.window)}
        {request.round > 1 ? ' · druga runda' : ''}
      </span>
    </button>
  );
}

function RequestDetails({
  item,
  settings,
  organizationId,
}: {
  item: AppointmentRequestQueueItem;
  settings: AppointmentSettings;
  organizationId: string;
}) {
  const { request } = item;
  const [dialog, setDialog] = useState<SlotsDialogMode | null>(null);
  const options = {
    refetchQueries: REFETCH,
    awaitRefetchQueries: true,
    onError: (error: Error) => toast.error(error.message),
  };
  const [confirm, confirmState] = useMutation(CONFIRM_APPOINTMENT_REQUEST_MUTATION, {
    ...options,
    onCompleted: () => {
      setDialog(null);
      toast.success('Wizyta umówiona. Pacjent dostał powiadomienie.');
    },
  });
  const [propose, proposeState] = useMutation(PROPOSE_APPOINTMENT_SLOTS_MUTATION, {
    ...options,
    onCompleted: () => {
      setDialog(null);
      toast.success('Propozycje wysłane. Pacjent wybierze termin w aplikacji.');
    },
  });
  const [respond, respondState] = useMutation(RESPOND_APPOINTMENT_REQUEST_MUTATION, {
    ...options,
    onCompleted: () => toast.success('Odpowiedź wysłana do pacjenta.'),
  });
  const send = (kind: AppointmentResponseKind) => void respond({ variables: { requestId: request.id, kind } });
  const open = canRespond(request.status);
  const afterPhone = !open && canConfirm(request.status);

  return (
    <article
      className="flex flex-col gap-4 rounded-card border border-separator p-5"
      data-testid="appointments-request-details"
    >
      <header className="flex items-center gap-3">
        <InitialsAvatar name={item.patientName} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[18px] font-bold text-foreground">{item.patientName}</h2>
          <p className="text-[13px] text-label-secondary">
            {item.leadTherapistName ? `Pacjent: ${item.leadTherapistName}` : 'Bez prowadzącego'}
            {item.patientPhone ? ` · tel. ${item.patientPhone}` : ''}
          </p>
        </div>
        <Link
          href={`/patients/${encodeURIComponent(item.patientId)}`}
          className="shrink-0 text-[14px] font-semibold text-tint"
          data-testid="appointments-request-patient-link"
        >
          Otwórz profil
        </Link>
      </header>

      <dl className="grid gap-1 text-[14px]">
        <div className="flex gap-2">
          <dt className="text-label-secondary">Sprawa:</dt>
          <dd className="font-semibold text-foreground">{reasonLabel(request.reason)}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-label-secondary">Pora:</dt>
          <dd className="font-semibold text-foreground">{preferenceLabel(request.dayParts, request.window)}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-label-secondary">Stan:</dt>
          <dd className="text-foreground" data-testid="appointments-request-status">
            {requestStatusLabel(request.status)}
            {item.respondedByName ? ` · odpowiedź: ${item.respondedByName}` : ''}
          </dd>
        </div>
      </dl>

      {request.patientNote && (
        <p className="rounded-md bg-fill-tertiary px-3 py-2 text-[14px] text-foreground">„{request.patientNote}”</p>
      )}
      <p className="text-[13px] text-label-secondary" data-testid="appointments-request-context">
        {contextLine(item.context)}
      </p>

      {request.status === 'PROPOSED' && request.proposedSlots.length > 0 && (
        <div className="text-[14px] text-foreground">
          <p className="font-semibold">Zaproponowane terminy</p>
          <ul className="list-disc pl-5">
            {request.proposedSlots.map((slot) => (
              <li key={slot.index}>{formatDateTime(slot.startsAt)}</li>
            ))}
          </ul>
          {request.proposalValidUntil && (
            <p className="text-[13px] text-label-secondary">
              Pacjent wybiera do {formatDateTime(request.proposalValidUntil)}.
            </p>
          )}
        </div>
      )}

      {open && (
        <div className="grid gap-2">
          <div className="grid gap-2 sm:grid-cols-2">
            <Button onClick={() => setDialog('confirm')} data-testid="appointments-answer-confirm">
              Potwierdź termin
            </Button>
            {canPropose(request.status) && (
              <Button variant="outline" onClick={() => setDialog('propose')} data-testid="appointments-answer-propose">
                Zaproponuj terminy
              </Button>
            )}
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            {item.patientPhone && (
              <Button
                variant="secondary"
                disabled={respondState.loading}
                onClick={() => send('CALL_BACK')}
                data-testid="appointments-answer-callback"
              >
                Oddzwonimy
              </Button>
            )}
            {settings.bookingUrl && (
              <Button
                variant="secondary"
                disabled={respondState.loading}
                onClick={() => send('REDIRECT')}
                data-testid="appointments-answer-redirect"
              >
                Odeślij do rezerwacji online
              </Button>
            )}
            <Button
              variant="secondary"
              disabled={respondState.loading}
              onClick={() => send('DECLINE')}
              data-testid="appointments-answer-decline"
            >
              Brak terminów
            </Button>
          </div>
        </div>
      )}

      {afterPhone && (
        <Button
          variant="outline"
          className="justify-self-start"
          onClick={() => setDialog('confirm')}
          data-testid="appointments-answer-booked"
        >
          Umówiono po telefonie: wpisz termin
        </Button>
      )}

      {dialog && (
        <AppointmentSlotsDialog
          open
          onOpenChange={(next) => !next && setDialog(null)}
          mode={dialog}
          organizationId={organizationId}
          patientName={item.patientName}
          preference={preferenceLabel(request.dayParts, request.window)}
          window={request.window}
          leadTherapistName={item.leadTherapistName}
          busy={confirmState.loading || proposeState.loading}
          onSubmit={(slots, note) =>
            dialog === 'propose'
              ? void propose({ variables: { requestId: request.id, slots, note } })
              : void confirm({ variables: { requestId: request.id, slot: slots[0], note } })
          }
        />
      )}
    </article>
  );
}

/** P1: prośby po lewej, odpowiedź po prawej, bez wchodzenia w profil pacjenta. */
export function AppointmentRequestsPanel({
  settings,
  organizationId,
}: {
  settings: AppointmentSettings;
  organizationId: string;
}) {
  const [scope, setScope] = useState<'open' | 'all'>('open');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { data, loading, error, refetch } = useQuery(GET_APPOINTMENT_REQUESTS_QUERY, {
    variables: { openOnly: scope === 'open' },
    fetchPolicy: 'cache-and-network',
    pollInterval: APPOINTMENT_REQUESTS_POLL_MS,
    skipPollAttempt: () => document.hidden,
  });
  const items = data?.appointmentRequests ?? [];
  const selected = items.find((item) => item.request.id === selectedId) ?? items[0] ?? null;

  return (
    <section className="grid gap-4" data-testid="appointments-requests">
      <SegmentedControl
        value={scope}
        onChange={(value) => setScope(value)}
        options={[
          { value: 'open', label: 'Otwarte' },
          { value: 'all', label: 'Ostatnie 30 dni' },
        ]}
        label="Które prośby pokazać"
        testId="appointments-requests-scope"
      />
      {error ? (
        <p role="alert">
          Nie udało się pobrać próśb.{' '}
          <Button variant="plain" onClick={() => void refetch()} data-testid="appointments-requests-retry">
            Ponów
          </Button>
        </p>
      ) : loading && !data ? (
        <p role="status">Wczytywanie próśb…</p>
      ) : items.length === 0 ? (
        <p className="text-[15px] text-label-secondary" data-testid="appointments-requests-empty">
          {scope === 'open' ? 'Brak próśb czekających na odpowiedź.' : 'Brak próśb w ostatnich 30 dniach.'}
        </p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <ul className="flex flex-col gap-2">
            {items.map((item) => (
              <li key={item.request.id}>
                <RequestRow
                  item={item}
                  selected={selected?.request.id === item.request.id}
                  onSelect={() => setSelectedId(item.request.id)}
                />
              </li>
            ))}
          </ul>
          {selected && (
            <RequestDetails
              key={selected.request.id}
              item={selected}
              settings={settings}
              organizationId={organizationId}
            />
          )}
        </div>
      )}
    </section>
  );
}
