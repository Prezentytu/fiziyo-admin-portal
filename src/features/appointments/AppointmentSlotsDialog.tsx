'use client';

import { useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Plus, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { GET_ORGANIZATION_CLINICS_QUERY } from '@/graphql/queries/clinics.queries';
import { GET_ORGANIZATION_MEMBERS_QUERY } from '@/graphql/queries/organizations.queries';
import type { AppointmentSlotInput, AppointmentWindow } from '@/graphql/types';
import {
  DEFAULT_DURATION_MIN,
  MAX_SLOTS,
  NOTE_MAX_LENGTH,
  resolveTherapistChoice,
  suggestedDate,
  validateSlots,
  type SlotDraft,
} from './utils/appointments';

interface ClinicOption {
  id: string;
  name: string;
  address: string;
  isActive: boolean;
}

interface MemberOption {
  userId: string;
  role: string;
  status: string;
  user: { id: string; fullname: string | null } | null;
}

export type SlotsDialogMode = 'propose' | 'confirm' | 'reschedule';

const TITLES: Record<SlotsDialogMode, string> = {
  propose: 'Zaproponuj terminy',
  confirm: 'Potwierdź termin',
  reschedule: 'Zmień termin wizyty',
};

const SUBMIT: Record<SlotsDialogMode, string> = {
  propose: 'Wyślij propozycje',
  confirm: 'Potwierdź wizytę',
  reschedule: 'Zapisz nowy termin',
};

/**
 * Jeden formularz terminów dla trzech działań (P2): do trzech propozycji, jeden termin potwierdzony albo nowy termin
 * wizyty. Data i godzina w czasie lokalnym przeglądarki; fizjoterapeuta domyślnie prowadzący pacjenta.
 */
export function AppointmentSlotsDialog({
  open,
  onOpenChange,
  mode,
  organizationId,
  patientName,
  preference,
  window,
  leadTherapistName,
  busy,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: SlotsDialogMode;
  organizationId: string;
  patientName: string;
  preference?: string;
  window?: AppointmentWindow;
  leadTherapistName?: string | null;
  busy: boolean;
  onSubmit: (slots: AppointmentSlotInput[], note: string | null) => void;
}) {
  const clinics = useQuery<{ organizationClinics: ClinicOption[] }>(GET_ORGANIZATION_CLINICS_QUERY, {
    variables: { organizationId },
    skip: !open,
  });
  const members = useQuery<{ organizationMembers: MemberOption[] }>(GET_ORGANIZATION_MEMBERS_QUERY, {
    variables: { organizationId },
    skip: !open,
  });
  const clinicOptions = (clinics.data?.organizationClinics ?? []).filter((clinic) => clinic.isActive);
  const therapistOptions = (members.data?.organizationMembers ?? []).filter(
    (member) => member.status?.toLowerCase() === 'active' && member.role?.toLowerCase() !== 'patient' && member.user
  );
  const defaultTherapist = therapistOptions.find((member) => member.user?.fullname === leadTherapistName)?.userId ?? '';
  const max = mode === 'propose' ? MAX_SLOTS : 1;

  const [rows, setRows] = useState<SlotDraft[]>(() => [
    {
      date: suggestedDate(window ?? 'THIS_WEEK'),
      time: '',
      durationMin: DEFAULT_DURATION_MIN,
      clinicId: '',
      therapistId: '',
    },
  ]);
  const [therapistChoice, setTherapistChoice] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const update = (index: number, patch: Partial<SlotDraft>) =>
    setRows((current) => current.map((row, position) => (position === index ? { ...row, ...patch } : row)));
  const shared = {
    clinicId: rows[0].clinicId || clinicOptions[0]?.id || '',
    therapistId: resolveTherapistChoice(therapistChoice, defaultTherapist),
  };

  const submit = () => {
    const withShared = rows.map((row) => ({
      ...row,
      clinicId: shared.clinicId,
      therapistId: shared.therapistId,
      durationMin: rows[0].durationMin,
    }));
    const result = validateSlots(withShared, new Date(), max);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    onSubmit(result.slots, note.trim() || null);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl" data-testid="appointments-slots-dialog">
        <DialogHeader>
          <DialogTitle>{TITLES[mode]}</DialogTitle>
          <DialogDescription>
            {patientName}
            {preference ? ` · woli ${preference}` : ''}
          </DialogDescription>
        </DialogHeader>

        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <fieldset className="grid gap-2">
            <legend className="sr-only">Terminy</legend>
            {rows.map((row, index) => (
              <div key={index} className="flex flex-wrap items-end gap-2">
                <label className="flex min-w-40 flex-[2] flex-col gap-1 text-[13px] font-semibold">
                  {max > 1 ? `Termin ${index + 1}` : 'Data'}
                  <Input
                    type="date"
                    required
                    value={row.date}
                    onChange={(event) => update(index, { date: event.target.value })}
                    data-testid={`appointments-slot-date-${index}`}
                  />
                </label>
                <label className="flex min-w-28 flex-1 flex-col gap-1 text-[13px] font-semibold">
                  Godzina
                  <Input
                    type="time"
                    required
                    step={300}
                    value={row.time}
                    onChange={(event) => update(index, { time: event.target.value })}
                    data-testid={`appointments-slot-time-${index}`}
                  />
                </label>
                {rows.length > 1 && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon"
                    aria-label={`Usuń termin ${index + 1}`}
                    onClick={() => setRows((current) => current.filter((_, position) => position !== index))}
                    data-testid={`appointments-slot-remove-${index}`}
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </Button>
                )}
              </div>
            ))}
            {rows.length < max && (
              <Button
                type="button"
                variant="plain"
                size="sm"
                className="justify-self-start"
                onClick={() => setRows((current) => [...current, { ...current[current.length - 1], time: '' }])}
                data-testid="appointments-slot-add"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Dodaj termin
              </Button>
            )}
          </fieldset>

          <div className="flex flex-wrap gap-2">
            <label className="flex min-w-44 flex-[2] flex-col gap-1 text-[13px] font-semibold">
              Fizjoterapeuta
              <select
                className="h-11 rounded-md border border-input bg-background px-2 text-[15px] font-normal"
                value={shared.therapistId}
                onChange={(event) => setTherapistChoice(event.target.value)}
                data-testid="appointments-slot-therapist"
              >
                <option value="">Bez przypisania</option>
                {therapistOptions.map((member) => (
                  <option key={member.userId} value={member.userId}>
                    {member.user?.fullname || 'Bez nazwy'}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex min-w-28 flex-1 flex-col gap-1 text-[13px] font-semibold">
              Czas trwania
              <select
                className="h-11 rounded-md border border-input bg-background px-2 text-[15px] font-normal"
                value={rows[0].durationMin}
                onChange={(event) => update(0, { durationMin: Number(event.target.value) })}
                data-testid="appointments-slot-duration"
              >
                {[30, 45, 60, 90].map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {minutes} min
                  </option>
                ))}
              </select>
            </label>
            {clinicOptions.length > 0 && (
              <label className="flex min-w-44 flex-[2] flex-col gap-1 text-[13px] font-semibold">
                Placówka
                <select
                  className="h-11 rounded-md border border-input bg-background px-2 text-[15px] font-normal"
                  value={shared.clinicId}
                  onChange={(event) => update(0, { clinicId: event.target.value })}
                  data-testid="appointments-slot-clinic"
                >
                  {clinicOptions.map((clinic) => (
                    <option key={clinic.id} value={clinic.id}>
                      {clinic.address || clinic.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {mode !== 'reschedule' && (
            <label className="flex flex-col gap-1 text-[13px] font-semibold">
              Dopisek dla pacjenta (opcjonalnie)
              <Textarea
                rows={2}
                maxLength={NOTE_MAX_LENGTH}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                data-testid="appointments-slot-note"
              />
              <span className="font-normal text-label-secondary">
                {note.length} z {NOTE_MAX_LENGTH} znaków. Pacjent nie może na niego odpisać.
              </span>
            </label>
          )}

          {mode === 'propose' && (
            <p className="text-[13px] text-label-secondary">
              Pacjent wybiera jednym dotknięciem. Propozycje są ważne 24 godziny.
            </p>
          )}
          {error && (
            <p role="alert" className="text-[13px] text-status-danger" data-testid="appointments-slot-error">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              data-testid="appointments-slot-cancel"
            >
              Anuluj
            </Button>
            <Button type="submit" disabled={busy} data-testid="appointments-slot-submit">
              {SUBMIT[mode]}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
