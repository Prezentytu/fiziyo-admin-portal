'use client';

import { useState } from 'react';
import { useMutation } from '@apollo/client/react';
import { toast } from 'sonner';
import { Clock, Loader2, Pencil, Users } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SectionHeader } from '@/components/shared/page';
import { SET_PATIENT_BIRTH_YEAR_MONTH_MUTATION } from '@/graphql/mutations/closeOnes.mutations';
import type { SetPatientBirthYearMonthData, SetPatientBirthYearMonthVariables } from '@/graphql/types/user.types';

import {
  ageFromBirthYearMonth,
  closeOnesErrorMessage,
  parseBirthYearMonth,
  type AccountOwnerState,
} from './utils/closeOnes';
import { getGraphQLErrorMessage } from './utils/patientConsent';
import { polishPlural } from '@/utils/polishPlural';

interface PatientCloseOnesSectionProps {
  readonly patientId: string;
  readonly organizationId: string;
  readonly state: AccountOwnerState;
  readonly birthYearMonth: string | null;
  readonly onSaved: () => void;
}

function formatAcceptedAt(value: string): string {
  return new Date(value).toLocaleDateString('pl-PL', { day: 'numeric', month: 'numeric', year: 'numeric' });
}

function formatAge(birthYearMonth: string | null): string {
  if (!birthYearMonth) return 'Nie podano';
  const age = ageFromBirthYearMonth(birthYearMonth);
  return age === null ? birthYearMonth : `${birthYearMonth} · ${age} ${polishPlural(age, 'rok', 'lata', 'lat')}`;
}

/** SPEC-067 on the patient card: the account the patient exercises on and the birth date the clinic corrects. */
export function PatientCloseOnesSection({
  patientId,
  organizationId,
  state,
  birthYearMonth,
  onSaved,
}: PatientCloseOnesSectionProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [saveBirth, { loading }] = useMutation<SetPatientBirthYearMonthData, SetPatientBirthYearMonthVariables>(
    SET_PATIENT_BIRTH_YEAR_MONTH_MUTATION
  );

  const startEditing = () => {
    setDraft(birthYearMonth ?? '');
    setFieldError(null);
    setIsEditing(true);
  };

  const handleSave = async () => {
    const parsed = parseBirthYearMonth(draft);
    if (!parsed.ok) {
      setFieldError(parsed.message);
      return;
    }
    try {
      await saveBirth({ variables: { patientId, organizationId, birthYearMonth: parsed.value } });
      toast.success('Zapisano rok i miesiąc urodzenia');
      setIsEditing(false);
      onSaved();
    } catch (error) {
      const message = closeOnesErrorMessage(error);
      if (message) {
        setFieldError(message);
        return;
      }
      toast.error(getGraphQLErrorMessage(error, 'Nie udało się zapisać daty urodzenia'));
    }
  };

  return (
    <section
      aria-labelledby="patient-close-ones-heading"
      className="flex flex-col gap-3 border-t-[0.5px] border-separator pt-7"
      data-testid="patient-close-ones-section"
    >
      <SectionHeader
        id="patient-close-ones-heading"
        title={state.kind === 'none' ? 'Wiek pacjenta' : 'Konto, na którym ćwiczy'}
        className="[&>h2]:text-[20px] [&>h2]:leading-[25px]"
      />

      <div className="flex flex-col divide-y-[0.5px] divide-separator rounded-card bg-grouped-tertiary">
        {state.kind === 'awaiting' && (
          <div className="flex items-start gap-3 p-4" data-testid="patient-close-ones-awaiting">
            <Clock className="mt-0.5 h-5 w-5 shrink-0 text-status-warning" aria-hidden="true" />
            <div className="flex flex-col gap-0.5">
              <span className="text-[15px] font-semibold text-foreground">Czeka na zgodę właściciela konta</span>
              <span className="text-[13px] text-label-secondary">
                Pacjent ćwiczy na koncie bliskiej osoby. Po zgodzie zobaczysz tu, czyje to konto.
              </span>
            </div>
          </div>
        )}

        {state.kind === 'active' && (
          <div className="flex items-start gap-3 p-4" data-testid="patient-close-ones-owner">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-fill-tertiary text-[14px] font-semibold text-label-secondary"
              aria-hidden="true"
            >
              {state.owner.initials || <Users className="h-4 w-4" />}
            </span>
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate text-[15px] font-semibold text-foreground" data-testid="patient-close-ones-owner-name">
                {state.owner.displayName}
              </span>
              <span className="text-[13px] text-label-secondary">
                Właściciel konta zgodził się {formatAcceptedAt(state.acceptedAt)}. Przypomnienia trafiają na to konto.
              </span>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 p-4">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-[13px] text-label-secondary">Rok i miesiąc urodzenia</span>
            {!isEditing && (
              <span className="text-[15px] font-semibold tabular-nums text-foreground" data-testid="patient-close-ones-birth-value">
                {formatAge(birthYearMonth)}
              </span>
            )}
          </div>

          {isEditing ? (
            <form
              className="flex w-full flex-col gap-2 sm:w-auto"
              onSubmit={(event) => {
                event.preventDefault();
                void handleSave();
              }}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.preventDefault();
                  setIsEditing(false);
                }
              }}
              noValidate
            >
              <div className="flex items-center gap-2">
                <Input
                  data-testid="patient-close-ones-birth-input"
                  value={draft}
                  onChange={(event) => {
                    setDraft(event.target.value);
                    setFieldError(null);
                  }}
                  autoFocus
                  inputMode="numeric"
                  placeholder="RRRR-MM"
                  maxLength={7}
                  aria-label="Rok i miesiąc urodzenia"
                  aria-invalid={fieldError ? true : undefined}
                  className="h-10 w-[130px]"
                />
                <Button type="submit" size="sm" disabled={loading} data-testid="patient-close-ones-birth-save-btn">
                  {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Zapisz
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setIsEditing(false)}
                  disabled={loading}
                  data-testid="patient-close-ones-birth-cancel-btn"
                >
                  Anuluj
                </Button>
              </div>
              {fieldError && (
                <p className="text-[13px] text-status-danger" role="alert" data-testid="patient-close-ones-birth-error">
                  {fieldError}
                </p>
              )}
            </form>
          ) : (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={startEditing}
              data-testid="patient-close-ones-birth-edit-btn"
            >
              <Pencil className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              {birthYearMonth ? 'Popraw' : 'Uzupełnij'}
            </Button>
          )}
        </div>
      </div>

      <p className="text-[13px] text-label-secondary">
        Gdy z daty wynika mniej niż 18 lat, pacjent nie wyłączy sam wglądu opiekuna. Pustą datę traktujemy jak dorosłego.
      </p>
    </section>
  );
}
