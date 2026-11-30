'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery } from '@apollo/client/react';
import { toast } from 'sonner';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  CANCEL_APPOINTMENT_MUTATION,
  RESCHEDULE_APPOINTMENT_MUTATION,
} from '@/graphql/mutations/appointments.mutations';
import { GET_APPOINTMENTS_QUERY } from '@/graphql/queries/appointments.queries';
import type { AppointmentAgendaItem } from '@/graphql/types';
import { AppointmentSlotsDialog } from './AppointmentSlotsDialog';
import {
  appointmentStatusLabel,
  formatDateTime,
  formatTime,
  groupAgendaByDay,
  sourceLabel,
} from './utils/appointments';

const AGENDA_DAYS = 28;
const REFETCH = ['GetAppointments', 'GetAppointmentRequests'];

/** P4: lekki kalendarz – najbliższe 4 tygodnie dzień po dniu, bez siatki tygodnia (D-WZ6). */
export function AppointmentAgenda({ organizationId }: { organizationId: string }) {
  const range = useMemo(() => {
    const from = new Date();
    from.setHours(0, 0, 0, 0);
    const to = new Date(from);
    to.setDate(to.getDate() + AGENDA_DAYS);
    return { from: from.toISOString(), to: to.toISOString() };
  }, []);
  const { data, loading, error, refetch } = useQuery(GET_APPOINTMENTS_QUERY, {
    variables: range,
    fetchPolicy: 'cache-and-network',
  });
  const [editing, setEditing] = useState<AppointmentAgendaItem | null>(null);
  const [cancelling, setCancelling] = useState<AppointmentAgendaItem | null>(null);
  const [reschedule, rescheduleState] = useMutation(RESCHEDULE_APPOINTMENT_MUTATION, {
    refetchQueries: REFETCH,
    awaitRefetchQueries: true,
    onError: (mutationError) => toast.error(mutationError.message),
    onCompleted: () => {
      setEditing(null);
      toast.success('Nowy termin zapisany. Pacjent dostał powiadomienie.');
    },
  });
  const [cancel, cancelState] = useMutation(CANCEL_APPOINTMENT_MUTATION, {
    refetchQueries: REFETCH,
    awaitRefetchQueries: true,
    onError: (mutationError) => toast.error(mutationError.message),
    onCompleted: () => {
      setCancelling(null);
      toast.success('Wizyta odwołana. Pacjent dostał powiadomienie.');
    },
  });

  if (error)
    return (
      <p role="alert">
        Nie udało się pobrać wizyt.{' '}
        <Button variant="plain" onClick={() => void refetch()} data-testid="appointments-agenda-retry">
          Ponów
        </Button>
      </p>
    );
  if (loading && !data) return <p role="status">Wczytywanie wizyt…</p>;
  const groups = groupAgendaByDay(data?.appointments ?? []);
  if (groups.length === 0)
    return (
      <p className="text-[15px] text-label-secondary" data-testid="appointments-agenda-empty">
        Brak wizyt w najbliższych 4 tygodniach.
      </p>
    );

  return (
    <section className="grid gap-5" data-testid="appointments-agenda">
      {groups.map((group) => (
        <div key={group.day} className="grid gap-2">
          <h3 className="text-[13px] font-semibold uppercase tracking-wide text-label-secondary">{group.label}</h3>
          {group.items.map((item) => {
            const { appointment } = item;
            const active = appointment.status === 'CONFIRMED';
            return (
              <article
                key={appointment.id}
                className="flex flex-wrap items-center gap-4 rounded-card border border-separator px-4 py-3"
                data-testid={`appointments-agenda-item-${appointment.id}`}
              >
                <span
                  className={`w-14 text-[20px] font-bold ${active ? 'text-foreground' : 'text-label-secondary line-through'}`}
                >
                  {formatTime(appointment.startsAt)}
                </span>
                <span className="flex min-w-48 flex-1 flex-col gap-0.5">
                  <Link
                    href={`/patients/${encodeURIComponent(item.patientId)}`}
                    className="text-[16px] font-bold text-foreground hover:underline"
                    data-testid={`appointments-agenda-patient-${appointment.id}`}
                  >
                    {item.patientName}
                  </Link>
                  <span className="text-[14px] text-label-secondary">
                    {[
                      appointment.therapistName,
                      `${appointment.durationMin} min`,
                      appointment.clinicAddress || appointment.clinicName,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
                <Badge variant={appointment.source === 'PATIENT_REPORTED' ? 'info' : 'secondary'}>
                  {sourceLabel(appointment.source)}
                </Badge>
                {active ? (
                  <span className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditing(item)}
                      data-testid={`appointments-agenda-reschedule-${appointment.id}`}
                    >
                      Zmień termin
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setCancelling(item)}
                      data-testid={`appointments-agenda-cancel-${appointment.id}`}
                    >
                      Odwołaj
                    </Button>
                  </span>
                ) : (
                  <Badge variant="outline">{appointmentStatusLabel(appointment.status)}</Badge>
                )}
              </article>
            );
          })}
        </div>
      ))}

      {editing && (
        <AppointmentSlotsDialog
          open
          onOpenChange={(next) => !next && setEditing(null)}
          mode="reschedule"
          organizationId={organizationId}
          patientName={`${editing.patientName} · teraz ${formatDateTime(editing.appointment.startsAt)}`}
          leadTherapistName={editing.appointment.therapistName}
          busy={rescheduleState.loading}
          onSubmit={(slots) =>
            void reschedule({ variables: { appointmentId: editing.appointment.id, slot: slots[0] } })
          }
        />
      )}

      <AlertDialog open={cancelling !== null} onOpenChange={(next) => !next && setCancelling(null)}>
        <AlertDialogContent data-testid="appointments-cancel-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>Odwołać wizytę?</AlertDialogTitle>
            <AlertDialogDescription>
              {cancelling ? `${cancelling.patientName}, ${formatDateTime(cancelling.appointment.startsAt)}. ` : ''}
              Pacjent dostanie powiadomienie w aplikacji.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="appointments-cancel-dismiss">Nie odwołuj</AlertDialogCancel>
            <AlertDialogAction
              disabled={cancelState.loading}
              onClick={() => cancelling && void cancel({ variables: { appointmentId: cancelling.appointment.id } })}
              data-testid="appointments-cancel-confirm"
            >
              Odwołaj wizytę
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
