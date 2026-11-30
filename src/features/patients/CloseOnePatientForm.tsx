'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';

import { parseBirthYearMonth } from './utils/closeOnes';

/** What the clinic enters for a patient who exercises on a close person's account (SPEC-067). */
export interface CloseOnePatientValues {
  firstName: string;
  lastName: string;
  accountOwnerEmail: string;
  /** „RRRR-MM” or null when unknown. */
  birthYearMonth: string | null;
}

/** `birth-invalid`: the backend rejected the date; the form shows it on the field. */
export type CloseOnePatientOutcome = { status: 'created' } | { status: 'birth-invalid'; message: string } | { status: 'failed' };

const closeOnePatientSchema = z.object({
  firstName: z.string().trim().min(2, 'Imię musi mieć min. 2 znaki'),
  lastName: z.string().trim().min(2, 'Nazwisko musi mieć min. 2 znaki'),
  accountOwnerEmail: z.string().trim().email('Podaj poprawny e-mail konta'),
  birthYearMonth: z.string().superRefine((value, ctx) => {
    const parsed = parseBirthYearMonth(value);
    if (!parsed.ok) ctx.addIssue({ code: 'custom', message: parsed.message });
  }),
});

type CloseOnePatientFormFields = z.infer<typeof closeOnePatientSchema>;

interface CloseOnePatientFormProps {
  readonly onSubmit: (values: CloseOnePatientValues) => Promise<CloseOnePatientOutcome>;
  readonly onCancel: () => void;
  readonly onDirtyChange?: (isDirty: boolean) => void;
  readonly isLoading?: boolean;
}

/**
 * Patient without their own phone: no patient contact, only the e-mail of the account they will exercise on.
 * The owner confirms in the app; until then the patient is „czeka na zgodę”. Copy never says whether the e-mail
 * already has an account.
 */
export function CloseOnePatientForm({ onSubmit, onCancel, onDirtyChange, isLoading = false }: CloseOnePatientFormProps) {
  const form = useForm<CloseOnePatientFormFields>({
    resolver: zodResolver(closeOnePatientSchema),
    defaultValues: { firstName: '', lastName: '', accountOwnerEmail: '', birthYearMonth: '' },
    mode: 'onTouched',
  });
  const isDirty = form.formState.isDirty;

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const handleSubmit = async (fields: CloseOnePatientFormFields) => {
    const birth = parseBirthYearMonth(fields.birthYearMonth);
    const outcome = await onSubmit({
      firstName: fields.firstName.trim(),
      lastName: fields.lastName.trim(),
      accountOwnerEmail: fields.accountOwnerEmail.trim(),
      birthYearMonth: birth.ok ? birth.value : null,
    });
    if (outcome.status === 'birth-invalid') {
      form.setError('birthYearMonth', { message: outcome.message }, { shouldFocus: true });
    }
  };

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(handleSubmit)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            event.currentTarget.requestSubmit();
          }
        }}
        className="space-y-6 animate-in fade-in duration-200"
        data-testid="patient-close-one-form"
        noValidate
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="firstName"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-sm">
                  Imię pacjenta <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    autoFocus
                    placeholder="Anita"
                    autoComplete="off"
                    className="h-11 text-base"
                    data-testid="patient-close-one-firstname-input"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="lastName"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-sm">
                  Nazwisko <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    placeholder="Nowak"
                    autoComplete="off"
                    className="h-11 text-base"
                    data-testid="patient-close-one-lastname-input"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="accountOwnerEmail"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-sm">
                E-mail konta, na którym będzie ćwiczył <span className="text-destructive">*</span>
              </FormLabel>
              <FormControl>
                <Input
                  {...field}
                  type="email"
                  inputMode="email"
                  placeholder="ania.nowak@example.pl"
                  autoComplete="off"
                  className="h-11 text-base"
                  data-testid="patient-close-one-owner-email-input"
                />
              </FormControl>
              <FormDescription>
                Właściciel konta dostanie w aplikacji pytanie o zgodę. Do tego czasu pacjent ma stan „czeka na zgodę”.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="birthYearMonth"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-sm">Rok i miesiąc urodzenia</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  inputMode="numeric"
                  placeholder="RRRR-MM"
                  maxLength={7}
                  autoComplete="off"
                  className="h-11 text-base sm:max-w-[160px]"
                  data-testid="patient-close-one-birth-input"
                />
              </FormControl>
              <FormDescription>
                Opcjonalnie. Gdy pacjent ma mniej niż 18 lat, nie wyłączy sam wglądu opiekuna.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-end gap-3 pt-6 border-t border-border">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={isLoading}
            data-testid="patient-close-one-cancel-btn"
          >
            Anuluj
          </Button>
          <Button
            type="submit"
            disabled={isLoading}
            className="min-w-[140px] bg-linear-to-r from-primary to-primary-dark shadow-lg shadow-primary/20"
            data-testid="patient-close-one-submit-btn"
          >
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Dodaj pacjenta
          </Button>
        </div>
      </form>
    </Form>
  );
}
