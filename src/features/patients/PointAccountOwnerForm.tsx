'use client';

import { useState } from 'react';
import { useMutation } from '@apollo/client/react';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SET_PATIENT_ACCOUNT_OWNER_MUTATION } from '@/graphql/mutations/closeOnes.mutations';
import type { SetPatientAccountOwnerData, SetPatientAccountOwnerVariables } from '@/graphql/types/user.types';

import { ACCOUNT_OWNER_REQUESTED_MESSAGE, CARE_INVALID_INPUT_MESSAGE, closeOnesErrorMessage } from './utils/closeOnes';
import { getGraphQLErrorMessage } from './utils/patientConsent';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface PointAccountOwnerFormProps {
  readonly patientId: string;
  readonly organizationId: string;
  readonly onRequested: () => void;
  readonly onCancel: () => void;
}

/**
 * „Wskaż inne konto”: e-mail konta bliskiej osoby (`setPatientAccountOwner`). Po zapisie zawsze ten sam
 * komunikat, bo odpowiedź nie mówi, czy pod adresem jest konto.
 */
export function PointAccountOwnerForm({ patientId, organizationId, onRequested, onCancel }: PointAccountOwnerFormProps) {
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [setOwner, { loading }] = useMutation<SetPatientAccountOwnerData, SetPatientAccountOwnerVariables>(
    SET_PATIENT_ACCOUNT_OWNER_MUTATION
  );

  const handleSave = async () => {
    const accountOwnerEmail = email.trim();
    if (!EMAIL.test(accountOwnerEmail)) {
      setFieldError(CARE_INVALID_INPUT_MESSAGE);
      return;
    }
    try {
      await setOwner({ variables: { patientId, organizationId, accountOwnerEmail } });
      toast.success(ACCOUNT_OWNER_REQUESTED_MESSAGE);
      onRequested();
    } catch (error) {
      const message = closeOnesErrorMessage(error);
      if (message) {
        setFieldError(message);
        return;
      }
      toast.error(getGraphQLErrorMessage(error, 'Nie udało się wskazać konta'));
    }
  };

  return (
    <form
      className="flex w-full flex-col gap-2"
      data-testid="patient-close-ones-owner-form"
      onSubmit={(event) => {
        event.preventDefault();
        void handleSave();
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          onCancel();
        }
      }}
      noValidate
    >
      <label htmlFor="patient-close-ones-owner-email" className="text-[13px] text-label-secondary">
        E-mail konta, na którym będzie ćwiczył
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          data-testid="patient-close-ones-owner-email-input"
          id="patient-close-ones-owner-email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setFieldError(null);
          }}
          autoFocus
          type="email"
          inputMode="email"
          autoComplete="off"
          placeholder="ania.nowak@example.pl"
          aria-invalid={fieldError ? true : undefined}
          className="h-10 min-w-0 flex-[1_1_220px]"
        />
        <Button type="submit" size="sm" disabled={loading} data-testid="patient-close-ones-owner-save-btn">
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Wyślij prośbę o zgodę
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={onCancel}
          disabled={loading}
          data-testid="patient-close-ones-owner-cancel-btn"
        >
          Anuluj
        </Button>
      </div>
      {fieldError ? (
        <p className="text-[13px] text-status-danger" role="alert" data-testid="patient-close-ones-owner-error">
          {fieldError}
        </p>
      ) : (
        <p className="text-[13px] text-label-secondary">Właściciel konta dostanie w aplikacji pytanie o zgodę.</p>
      )}
    </form>
  );
}
