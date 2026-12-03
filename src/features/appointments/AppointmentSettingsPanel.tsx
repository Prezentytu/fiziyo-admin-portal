'use client';

import { useState } from 'react';
import { useMutation, useQuery } from '@apollo/client/react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { UPDATE_APPOINTMENT_SETTINGS_MUTATION } from '@/graphql/mutations/appointments.mutations';
import { GET_APPOINTMENT_SETTINGS_PHONE_QUERY } from '@/graphql/queries/appointments.queries';
import type { AppointmentMode, AppointmentRecipient, AppointmentSettings } from '@/graphql/types';
import {
  RECIPIENT_LABELS,
  REMINDER_HOURS_OPTIONS,
  contactPhoneHint,
  isValidBookingUrl,
  isValidContactPhone,
} from './utils/appointments';

const MODES: { value: AppointmentMode; title: string; description: string }[] = [
  {
    value: 'IN_APP',
    title: 'Prośba w aplikacji',
    description: 'Pacjent wysyła prośbę. Odpowiadasz jednym kliknięciem.',
  },
  {
    value: 'LINK',
    title: 'Rezerwacja online',
    description: 'Pacjent otwiera Twój system rezerwacji, np. ZnanyLekarz albo Booksy.',
  },
  { value: 'PHONE', title: 'Telefon', description: 'Pacjent dzwoni pod numer do umawiania wizyt.' },
];

const RECIPIENTS: AppointmentRecipient[] = ['LEAD_THERAPIST', 'STAFF', 'OWNERS_AND_ADMINS'];
const LABEL_SUGGESTIONS = ['ZnanyLekarz', 'Booksy', 'Strona gabinetu'];

const reminderLabel = (hours: number) => (hours === 0 ? 'Bez przypomnienia' : `${hours} godzin przed wizytą`);

/** P3: jak pacjenci umawiają wizyty i kto odbiera prośby (D-WZ3, D-WZ4). Zmienia owner albo admin. */
export function AppointmentSettingsPanel({ settings }: { settings: AppointmentSettings }) {
  const [mode, setMode] = useState(settings.mode);
  const [bookingUrl, setBookingUrl] = useState(settings.bookingUrl ?? '');
  const [bookingLabel, setBookingLabel] = useState(settings.bookingLabel ?? '');
  const [reminderHours, setReminderHours] = useState(settings.reminderHours);
  const [recipients, setRecipients] = useState<AppointmentRecipient[]>(settings.recipients);
  // Numer w osobnym zapytaniu: starszy backend bez tych pól zwróci błąd, a wtedy chowamy tylko pole numeru.
  const phoneQuery = useQuery(GET_APPOINTMENT_SETTINGS_PHONE_QUERY, {
    fetchPolicy: 'cache-and-network',
    errorPolicy: 'all',
  });
  const phoneSettings = phoneQuery.error ? null : (phoneQuery.data?.appointmentSettings ?? null);
  const [contactPhone, setContactPhone] = useState<string | null>(null);
  const typedPhone = contactPhone ?? phoneSettings?.contactPhone ?? '';
  const [save, { loading }] = useMutation(UPDATE_APPOINTMENT_SETTINGS_MUTATION, {
    refetchQueries: [
      'GetAppointmentSettings',
      'GetAppointmentSettingsPhone',
      'GetAppointmentRequestsOpenCount',
      'GetAppointmentRequests',
    ],
    onError: (error) => toast.error(error.message),
    onCompleted: () => toast.success('Ustawienia wizyt zapisane'),
  });
  const disabled = !settings.canEdit;
  const urlError = bookingUrl.trim() && !isValidBookingUrl(bookingUrl) ? 'Link musi zaczynać się od https://' : null;
  const missingUrl = mode === 'LINK' && !bookingUrl.trim();
  const phoneError = Boolean(phoneSettings && typedPhone.trim() && !isValidContactPhone(typedPhone));
  const invalid = Boolean(urlError) || missingUrl || recipients.length === 0 || phoneError;
  const phoneHint = phoneSettings
    ? contactPhoneHint({
        mode,
        typedPhone,
        savedPhone: phoneSettings.contactPhone,
        patientPhone: phoneSettings.patientPhone,
      })
    : null;

  const toggle = (recipient: AppointmentRecipient, checked: boolean) =>
    setRecipients((current) =>
      checked ? [...new Set([...current, recipient])] : current.filter((item) => item !== recipient)
    );

  return (
    <form
      className="grid max-w-3xl gap-6"
      data-testid="appointments-settings"
      onSubmit={(event) => {
        event.preventDefault();
        if (invalid || disabled) return;
        void save({
          variables: {
            input: {
              mode,
              bookingUrl: bookingUrl.trim() || null,
              bookingLabel: bookingLabel.trim() || null,
              reminderHours,
              recipients: RECIPIENTS.filter((item) => recipients.includes(item)),
              // Tylko gdy backend zna pole (inaczej odrzuciłby całe wejście); pusty tekst usuwa numer.
              ...(phoneSettings ? { contactPhone: typedPhone.trim() } : {}),
            },
          },
        });
      }}
    >
      {disabled && (
        <p className="text-[14px] text-label-secondary" data-testid="appointments-settings-readonly">
          Ustawienia zmienia właściciel albo administrator gabinetu.
        </p>
      )}

      <fieldset className="grid gap-2" disabled={disabled}>
        <legend className="mb-2 text-[17px] font-semibold text-foreground">Jak pacjenci umawiają wizyty?</legend>
        {MODES.map((option) => (
          <label
            key={option.value}
            className={`flex cursor-pointer items-start gap-3 rounded-card border p-4 ${
              mode === option.value ? 'border-tint bg-tint-muted/40' : 'border-separator'
            }`}
          >
            <input
              type="radio"
              name="appointment-mode"
              className="mt-1 h-4 w-4 accent-[var(--tint)]"
              checked={mode === option.value}
              onChange={() => setMode(option.value)}
              data-testid={`appointments-settings-mode-${option.value.toLowerCase()}`}
            />
            <span className="flex flex-col gap-0.5">
              <b className="text-[15px] text-foreground">{option.title}</b>
              <span className="text-[14px] text-label-secondary">{option.description}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {phoneSettings && phoneHint && (
        <label className="flex max-w-sm flex-col gap-1 text-[13px] font-semibold">
          Telefon do umawiania wizyt{mode === 'PHONE' ? '' : ' (opcjonalnie)'}
          <Input
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="22 123 45 67"
            value={typedPhone}
            disabled={disabled}
            onChange={(event) => setContactPhone(event.target.value)}
            aria-invalid={phoneError}
            data-testid="appointments-settings-contact-phone"
          />
          <span
            className={`font-normal ${phoneHint.tone === 'warning' ? 'text-status-warning' : 'text-label-secondary'}`}
            data-testid="appointments-settings-contact-phone-hint"
          >
            {phoneHint.text}
          </span>
        </label>
      )}

      <fieldset className="grid gap-3 sm:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]" disabled={disabled}>
        <label className="flex flex-col gap-1 text-[13px] font-semibold">
          Link do rezerwacji online{mode === 'LINK' ? '' : ' (opcjonalnie)'}
          <Input
            type="url"
            inputMode="url"
            placeholder="https://"
            value={bookingUrl}
            onChange={(event) => setBookingUrl(event.target.value)}
            aria-invalid={Boolean(urlError) || missingUrl}
            data-testid="appointments-settings-booking-url"
          />
          <span className="font-normal text-label-secondary">
            {urlError ??
              (mode === 'LINK'
                ? 'Wymagany w trybie rezerwacji online.'
                : 'Pozwala też odpowiedzieć „Odeślij do rezerwacji online”.')}
          </span>
        </label>
        <label className="flex flex-col gap-1 text-[13px] font-semibold">
          Nazwa na przycisku
          <Input
            list="appointments-booking-labels"
            maxLength={40}
            value={bookingLabel}
            onChange={(event) => setBookingLabel(event.target.value)}
            data-testid="appointments-settings-booking-label"
          />
          <datalist id="appointments-booking-labels">
            {LABEL_SUGGESTIONS.map((label) => (
              <option key={label} value={label} />
            ))}
          </datalist>
        </label>
      </fieldset>

      <fieldset className="grid gap-2" disabled={disabled}>
        <legend className="mb-2 text-[17px] font-semibold text-foreground">Kto odbiera prośby</legend>
        {RECIPIENTS.map((recipient) => (
          <label key={recipient} className="flex items-center gap-3 text-[15px] text-foreground">
            <Checkbox
              checked={recipients.includes(recipient)}
              onCheckedChange={(checked) => toggle(recipient, checked === true)}
              data-testid={`appointments-settings-recipient-${recipient.toLowerCase()}`}
            />
            {RECIPIENT_LABELS[recipient]}
          </label>
        ))}
        <p className="text-[13px] text-label-secondary">
          {recipients.length === 0
            ? 'Wybierz co najmniej jedną osobę.'
            : 'Wybrane osoby dostają prośbę w dzwonku. Właściciel i administratorzy zawsze widzą wszystkie prośby na tej stronie.'}
        </p>
      </fieldset>

      <label className="flex max-w-xs flex-col gap-1 text-[13px] font-semibold">
        Przypomnienie dla pacjenta
        <select
          className="h-11 rounded-md border border-input bg-background px-2 text-[15px] font-normal"
          value={reminderHours}
          disabled={disabled}
          onChange={(event) => setReminderHours(Number(event.target.value))}
          data-testid="appointments-settings-reminder"
        >
          {REMINDER_HOURS_OPTIONS.map((hours) => (
            <option key={hours} value={hours}>
              {reminderLabel(hours)}
            </option>
          ))}
        </select>
      </label>

      {!disabled && (
        <Button
          type="submit"
          className="justify-self-start"
          disabled={loading || invalid}
          data-testid="appointments-settings-save"
        >
          Zapisz
        </Button>
      )}
    </form>
  );
}
